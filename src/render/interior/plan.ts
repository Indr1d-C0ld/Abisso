import type { Boat, Family } from "@/data/types";
import { BULKHEADS } from "@/sim/bulkheads";
import { compX, stationRadii } from "@/sim/shape";
import { kindOf, type RoomKind } from "@/render/interior/names";
import type { BulkheadShape } from "@/render/interior/shell";

/**
 * Pianta dei locali: quote dei pavimenti, passaggi, corsia. Le posizioni delle paratie sono
 * quelle di `boats.ts`; il resto viene dai piani citati in docs/FONTI-INTERNI.md, ed è
 * ricostruito dove il piano manca (Tipo II, dettagli del XXI).
 */
export type { RoomKind } from "@/render/interior/names";

export type RoomPlan = {
  /** Locale del modello (`compartments`). */
  id: string;
  kind: RoomKind;
  x0: number;
  x1: number;
  floor: number;
  /** Corsia: punti [x, z] da poppa a prua. */
  walk: [number, number][];
};

export type Lobe = { x0: number; x1: number; y: number; r: number };

export type TowerPlan = { x0: number; x1: number; half: number; floor: number; roof: number; hatchX: number };

export type Engines = { y0: number; y1: number; z: number; w: number; cylinders: number };
export type Motors = { y: number; z: number; r: number; length: number };

export type InteriorPlan = {
  family: Family;
  R: (x: number) => number;
  /** Raggio nella direzione θ dal cielo: sul XXI comprende il lobo inferiore. */
  rim: (x: number, th: number) => number;
  half: number;
  /** Passo delle ordinate interne, m; 0 se stanno fuori dal guscio (XXI). */
  frames: number;
  rooms: RoomPlan[];
  bulkheads: BulkheadShape[];
  tower: TowerPlan;
  engines: Engines;
  motors: Motors;
  lobe: Lobe | null;
};

const FLOOR: Record<Family, Partial<Record<RoomKind, number>> & { base: number }> = {
  II: { base: -0.62, motori: -0.7, diesel: -0.7 },
  VII: { base: -0.02, poppa: -0.53, diesel: -0.39, centrale: -0.1, prua: -0.6 },
  IX: { base: -0.15, prua: -0.5 },
  XB: { base: 0, motori: -0.2, diesel: -0.25, poppa: -0.2, mine: -0.75 },
  XXI: { base: -0.5 },
};

const FRAMES: Record<Family, number> = { II: 0.55, VII: 0.6, IX: 0.7, XB: 0.8, XXI: 0 };

const ENGINES: Record<Family, Engines> = {
  II: { y0: -1.15, y1: 0.72, z: 0.74, w: 0.78, cylinders: 6 },
  VII: { y0: -1.1, y1: 1.4, z: 0.95, w: 1.1, cylinders: 6 },
  IX: { y0: -1.25, y1: 1.15, z: 0.95, w: 1.05, cylinders: 9 },
  XB: { y0: -1.25, y1: 1.3, z: 1.0, w: 1.12, cylinders: 9 },
  XXI: { y0: -1.45, y1: 1.15, z: 1.12, w: 1.15, cylinders: 6 },
};

const MOTORS: Record<Family, Motors> = {
  II: { y: -0.92, z: 0.66, r: 0.4, length: 1.5 },
  VII: { y: -0.78, z: 0.96, r: 0.58, length: 1.95 },
  IX: { y: -0.82, z: 0.95, r: 0.55, length: 2.0 },
  XB: { y: -0.86, z: 1.0, r: 0.6, length: 2.3 },
  XXI: { y: -1.05, z: 1.15, r: 0.72, length: 2.7 },
};

export function planOf(boat: Boat): InteriorPlan {
  const f = boat.family;
  const half = boat.phLength / 2;
  const R = (x: number) => {
    const c = Math.max(-half + 1e-6, Math.min(half - 1e-6, x));
    return stationRadii(boat, c / boat.loa + 0.5).phr || boat.phDiameter / 2;
  };
  const rooms: RoomPlan[] = boat.compartments.map((c) => {
    const { x0, x1 } = compX(boat, c.a, c.b);
    const kind = kindOf(f, c.id);
    return { id: c.id, kind, x0, x1, floor: FLOOR[f][kind] ?? FLOOR[f].base, walk: [] };
  });

  // Il lobo inferiore del XXI sta a prora del locale motori ed è disegnato entro il
  // rivestimento esterno, un poco più piccolo del vero.
  let lobe: Lobe | null = null;
  if (f === "XXI") {
    const a = rooms.find((r) => r.id === "batt-pp")!;
    const b = rooms.find((r) => r.id === "batt-pr")!;
    lobe = { x0: a.x0, x1: b.x1, y: -1.95, r: 1.58 };
  }
  const rim = (x: number, th: number) => {
    const r = R(x);
    if (!lobe || x < lobe.x0 || x > lobe.x1) return r;
    const d = Math.cos(th) * lobe.y;
    const disc = d * d - lobe.y * lobe.y + lobe.r * lobe.r;
    return disc < 0 || d < 0 ? r : Math.max(r, d + Math.sqrt(disc));
  };

  const spec = BULKHEADS[f];
  const refuge = (id: string) => spec.pressureRooms.includes(id);
  const off = f === "VII" ? -0.2 : 0;
  const bulkheads: BulkheadShape[] = [];
  for (let i = 0; i + 1 < rooms.length; i++) {
    const a = rooms[i], b = rooms[i + 1];
    const pressure = refuge(a.id) || refuge(b.id);
    const y = Math.max(a.floor, b.floor);
    // La calotta si gonfia verso il locale di rifugio: centrale e camere di lancio.
    const dish = pressure ? (refuge(b.id) ? 1 : -1) * R(b.x0) * 0.13 : 0;
    const centre = a.kind === "centrale" || b.kind === "centrale" ? off : 0;
    const small = boat.phDiameter < 4;
    bulkheads.push({
      x: b.x0,
      dish,
      pressure,
      opening: pressure
        ? { kind: "round", y: y + (small ? 0.66 : 0.8), z: centre, r: small ? 0.37 : 0.41 }
        : { kind: "door", y: y + 0.1 + (small ? 0.72 : 0.79), z: centre, w: 0.62, h: small ? 1.44 : 1.58 },
    });
  }

  rooms.forEach((r, i) => {
    const doorA = bulkheads[i - 1]?.opening.z ?? 0;
    const doorB = bulkheads[i]?.opening.z ?? 0;
    const a = i === 0 ? r.x0 + (r.kind === "poppa" ? Math.min(3.6, (r.x1 - r.x0) * 0.4) : 0.9) : r.x0;
    const b = i === rooms.length - 1 ? r.x1 - (r.kind === "prua" ? 5.2 : r.kind === "mine" ? 1.6 : 0.8) : r.x1;
    // A poppa si cammina di fianco alla rotaia dei siluri.
    const aisle = r.kind === "ufficiali" && f === "VII" ? -0.2 : r.kind === "poppa" ? -0.27 : 0;
    const w: [number, number][] = i === 0 ? [[a, aisle], [a + 0.55, aisle]] : [[a, doorA], [a + 0.55, doorA]];
    if (r.kind === "centrale") {
      // Si gira attorno ai pozzi dei periscopi, dal lato sinistro.
      w.push([a + 1.5, -0.78], [b - 1.5, -0.78]);
    } else if (r.kind === "mine") {
      // I sei pozzi stanno in fila sull'asse: si passa a sinistra.
      w.push([a + 1.3, 0], [a + 2.5, -0.84], [b - 1.0, -0.84]);
    } else w.push([a + 1.0, aisle], [b - 1.0, aisle]);
    w.push([b - 0.55, r.kind === "mine" ? -0.7 : doorB], [b, r.kind === "mine" ? -0.6 : doorB]);
    r.walk = w;
  });

  const control = rooms.find((r) => r.kind === "centrale")!;
  const tx = (boat.towerAt - 0.5) * boat.loa;
  const top = R(tx);
  const len = f === "XXI" ? 2.6 : f === "II" ? 2.0 : f === "XB" ? 3.46 : 2.95;
  const wid = f === "XXI" ? 0.82 : f === "II" ? 0.6 : f === "XB" ? 1.0 : 0.86;
  const x0 = Math.max(control.x0 + 0.5, Math.min(control.x1 - 0.5 - len, tx - len / 2));
  const tower: TowerPlan = { x0, x1: x0 + len, half: wid, floor: top + 0.1, roof: top + (f === "II" ? 1.55 : 2.05), hatchX: x0 + len * 0.66 };
  return { family: f, R, rim, half, frames: FRAMES[f], rooms, bulkheads, tower, engines: ENGINES[f], motors: MOTORS[f], lobe };
}

/** Posizione dell'occhio lungo la corsia: x → z, quota del pavimento, quota dell'occhio. */
export function walkAt(p: InteriorPlan, x: number): { z: number; eye: number; floor: number } {
  const pts = p.rooms.flatMap((r) => r.walk);
  const c = Math.max(pts[0][0], Math.min(pts[pts.length - 1][0], x));
  let z = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    if (c >= ax && c <= bx) {
      const u = bx > ax ? (c - ax) / (bx - ax) : 0;
      z = az + (bz - az) * u * u * (3 - 2 * u);
      break;
    }
  }
  const room = p.rooms.find((r) => c <= r.x1) ?? p.rooms[p.rooms.length - 1];
  const i = p.rooms.indexOf(room);
  const head = p.family === "II" ? 1.5 : 1.62;
  let eye = Math.min(room.floor + head, p.R(c) - (room.kind === "poppa" ? 0.52 : 0.22));
  let floor = room.floor;
  for (const b of [p.bulkheads[i - 1], p.bulkheads[i]]) {
    if (!b) continue;
    // Al passaggio ci si china fino al centro dell'apertura.
    const o = b.opening;
    const xc = b.x + b.dish;
    const d = Math.abs(c - xc);
    const reach = o.kind === "round" ? 1.25 : 0.9;
    if (d >= reach) continue;
    const u = d / reach;
    const k = u * u * (3 - 2 * u);
    const low = o.kind === "round" ? o.y + 0.04 : o.y + o.h / 2 - 0.22;
    eye = low + (eye - low) * k;
    const other = p.rooms[i + (b === p.bulkheads[i] ? 1 : -1)];
    floor = (room.floor + other.floor) / 2 + (floor - (room.floor + other.floor) / 2) * k;
  }
  return { z, eye, floor };
}
