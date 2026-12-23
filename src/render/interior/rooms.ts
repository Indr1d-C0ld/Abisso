import type { Label } from "@/render/interior/cells";
import { CH, DIAL, Kit, P, PANEL } from "@/render/interior/kit";
import {
  batteryCells,
  chainHoist,
  chartTable,
  diesel,
  eMotor,
  electricCompressor,
  fireControl,
  gaugeBoard,
  gyro,
  junkers,
  manifold,
  mineShaft,
  periscope,
  periscopeWell,
  planesStation,
  pump,
  radioRoom,
  rail,
  sink,
  stove,
  switchboard,
  telegraph,
  toilet,
  torpedo,
  tubeBreech,
} from "@/render/interior/machines";
import { unit, type Paint, type V3 } from "@/render/interior/mesher";
import type { InteriorPlan, RoomPlan } from "@/render/interior/plan";
import { bulkhead, cutLips, deck, doorLeaf, endCap, hatchLeaf, hullSkin, wallWorks } from "@/render/interior/shell";

const IN: V3 = [0, 0, -1];
const UP: V3 = [0, 1, 0];
const DOWN: V3 = [0, -1, 0];

/** Arredo montato su una paratia trasversale: dentro, −z guarda verso `dir` lungo x. */
function facing(k: Kit, x: number, y: number, z: number, dir: 1 | -1, f: () => void) {
  k.at(x, y, z, f, { y: (-dir * Math.PI) / 2 });
}

/** Lampade al cielo, a coppie alternate fra i due lati, una ogni `step` metri. */
function ceilingLamps(k: Kit, x0: number, x1: number, step = 1.9, th = 0.34, power = 1) {
  const n = Math.max(2, Math.round((x1 - x0) / step));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
    const s = i % 2 ? 1 : -1;
    k.side = s;
    k.lamp(k.ring(x, s * th, 0.17), [0, -Math.cos(th), -Math.sin(s * th)], power);
  }
  k.side = 0;
}

/** Cielo di ogni locale: cavi, tubi con le fasce di servizio, condotta di ventilazione. */
function overhead(k: Kit, x0: number, x1: number, o: { duct?: boolean; pipes?: Paint; dense?: boolean } = {}) {
  const q = o.pipes ?? P.white;
  const lines = [
    { th: -0.16, r: 0.024, q, band: P.grey },
    { th: -0.09, r: 0.016, q, band: P.blue },
    { th: 0.1, r: 0.034, q, band: P.seaGreen },
    { th: 0.19, r: 0.018, q },
    { th: -0.55, r: 0.028, q, band: P.orange },
    { th: -0.62, r: 0.014, q: P.copper },
    { th: 0.58, r: 0.03, q, band: P.grey },
    { th: 0.66, r: 0.014, q },
    ...(o.dense ? [{ th: 0.74, r: 0.022, q, band: P.purple }, { th: -0.7, r: 0.022, q, band: P.yellow }, { th: -0.78, r: 0.013, q: P.copper }] : []),
  ];
  for (const s of [-1, 1] as const) {
    k.side = s;
    k.runs(x0, x1, lines.filter((l) => l.th * s > 0));
    k.cables(x0, x1, s > 0 ? 0.46 : -0.42, (o.dense ? 8 : 5) + (s > 0 ? 1 : 0));
  }
  k.side = 0;
  if (o.duct !== false) {
    k.side = -1;
    k.duct(x0 + 0.1, x1 - 0.1, -0.98, 0.26, 0.13, q, 0.2);
    k.side = 0;
  }
}

function posters(k: Kit, x: number, y: number, z: number, dir: 1 | -1) {
  facing(k, x, y, z, dir, () => k.panel([0, 0, 0], IN, 0.22, 0.22, PANEL.sheet));
}

/** Volantini delle prese di scafo ai due lati della paratia, e l'altoparlante. */
function bulkheadWorks(k: Kit, x: number, floor: number, dir: 1 | -1, names: Label[], o: { speaker?: boolean; hatch?: number; only?: 1 | -1; out?: number } = {}) {
  const R = k.R(x);
  const hz = o.hatch ?? 0;
  for (const s of [-1, 1] as const) {
    if (o.only && s !== o.only) continue;
    k.side = s;
    facing(k, x, 0, 0, dir, () => {
      // Dentro, x locale corre verso −dir·z: si lavora con ascisse già specchiate.
      const at = (z: number) => -dir * -z;
      const z0 = hz * s + 0.62 + (o.out ?? 0);
      for (let i = 0; i < 3; i++) {
        const z = z0 + i * 0.2;
        const y = floor + 0.35 + i * 0.5;
        if (Math.hypot(y, z) > R - 0.18) continue;
        k.valve([at(s * z), y, 0.02], IN, 0.07 + (i === 1 ? 0.05 : 0), i === 2 ? P.red : P.black, P.white, 0.14);
        k.label([at(s * z), y - 0.13, 0], IN, names[(i + (s > 0 ? 3 : 0)) % names.length], 0.13);
      }
      for (let i = 0; i < 5; i++) {
        const z = z0 - 0.08 + i * 0.045;
        const top = Math.sqrt(Math.max(0.1, (R - 0.12) ** 2 - z * z));
        k.pipe([[at(s * z), floor, 0.045], [at(s * z), top * 0.7, 0.045], [at(s * (z + 0.1)), top * 0.92, 0.045]], 0.012 + (i % 3) * 0.005, i % 4 === 3 ? P.copper : P.white, { bend: 0.08 });
      }
    });
  }
  k.side = 0;
  if (o.speaker !== false) facing(k, x, floor + 1.72, 0.5, dir, () => k.speaker([0, 0, 0.02], IN, 0.1));
}

/* ------------------------------------------------------------------ locali */

/** Tubi di lancio di poppa: uno nel VII, due nel IX e nel XB. */
function sternTubes(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const twin = p.family !== "VII";
  const door = r.x0 + (twin ? 3.0 : 2.9);
  for (const [z, name] of twin ? ([[-0.42, "Rohr VI"], [0.42, "Rohr V"]] as const) : ([[0, "Rohr V"]] as const)) {
    k.side = z < 0 ? -1 : z > 0 ? 1 : 0;
    tubeBreech(k, door, -1, 0.38, z, r.x0 - 0.6, name, z < 0 ? -1 : 1);
    k.side = 0;
  }
  // Quadretti e servomeccanismi del timone attorno ai tubi.
  k.both((s) => {
    k.box(door - 1.9, r.floor + 0.05, 0.62, door - 0.9, r.floor + 0.62, k.wall(door - 1.9, r.floor + 0.3, 0.15), P.greyLight, 0.03);
    k.lathe([door - 0.75, r.floor + 0.42, 0.8], [1, 0, 0], [[0.05, 0], [0.16, 0.02], [0.18, 0.06], [0.18, 0.4], [0.16, 0.45], [0.05, 0.47]], P.grey, 18);
    k.valve([door + 0.05, 1.02, 0.55], [1, 0, 0], 0.07, s > 0 ? P.red : P.black, P.white);
    k.valve([door + 0.05, 0.05, 0.6 + (twin ? 0.25 : 0)], [1, 0, 0], 0.06, P.black, P.white);
    k.gauge([door + 0.02, 0.86, 0.62 + (twin ? 0.2 : 0)], [1, 0, 0], 0.07, DIAL.bar250);
  });
}

function sternRoom(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const { x0, x1, floor } = r;
  const vii = p.family === "VII";
  const mx1 = x1 - 0.7;
  const mx0 = vii ? mx1 - p.motors.length : x1;
  deck(k, x0 + 1.0, vii ? mx0 - 0.4 : x1, floor, P.rubber, { step: 0.9 });
  if (vii) deck(k, mx0 - 0.4, x1, floor, P.rubber, { half: () => 0.36, step: 0.8 });
  overhead(k, x0 + 0.6, x1, { pipes: P.ivory, dense: true });
  sternTubes(k, r, p);
  const door = x0 + 2.9;
  // La rotaia segue il cielo: verso poppa lo scafo si stringe.
  const rx = door + 1.2;
  const ry = Math.min(1.5, p.R(rx) - 0.24);
  rail(k, rx, x1 - 0.4, ry, 0);
  chainHoist(k, rx + 0.35, ry - 0.06, 0, 0.1);
  chainHoist(k, vii ? mx0 - 0.4 : x1 - 0.8, ry - 0.06, 0, 0.1);
  // Siluro di riserva sotto il pagliolo.
  torpedo(k, x1 - 0.35, -1, floor - 0.36, 0, Math.min(7.16, x1 - 0.5 - door), P.steelDark);
  if (vii) {
    k.on(-1, () => electricCompressor(k, door + 1.6, floor, 1.12));
    k.on(1, () => {
      junkers(k, door + 1.7, floor, 1.14);
      // Ruota d'emergenza del timone, riposta contro la murata.
      k.wheel([door + 0.62, floor + 0.98, 1.12], [0.5, 0, -1], 0.4, P.steel, 5, 0.018);
    });
    k.both((s) => {
      eMotor(k, mx0, mx1, p.motors.y, p.motors.z, p.motors.r, x0 + 0.4, x1);
      switchboard(k, mx0 - 0.95, x1 - 0.45, 0.16, 1.16, 0.74, Math.min(1.45, k.wall(mx0, 1.16, 0.25)), s > 0 ? ["E-Masch. Stb", "Kupplung"] : ["E-Masch. Bb", "Akku 1"]);
      telegraph(k, [x1 - 0.55, 1.34, 0.66], [-0.5, -0.2, -1], 0.12, s > 0 ? "MT Stb" : "MT Bb");
      wallWorks(k, door - 1.6, mx0 - 1.0, 0.95, 2.0, 0.9, P.ivory);
    });
  } else {
    // IX e XB: cuccette sovrapposte ai lati, siluri di riserva e stipetti.
    const b0 = door + 1.5;
    const n = Math.max(1, Math.floor((x1 - 0.6 - b0) / 1.98));
    k.both((s) => {
      for (let i = 0; i < n; i++) {
        const a = b0 + i * 1.98;
        const zo = Math.min(k.wall(a, floor + 1.35, 0.2), k.wall(a, floor + 0.45, 0.2));
        if (zo < 0.98) continue;
        k.cabinet(a, a + 1.9, floor, floor + 0.36, Math.max(0.52, zo - 0.7), zo, 3, 1);
        for (const y of [0.4, 1.12]) k.bunk(a, a + 1.9, floor + y, Math.max(0.5, zo - 0.72), zo, { head: s, rail: y > 1 });
      }
      // Verso i tubi lo spazio non basta per le cuccette: stipetti bassi e attrezzi.
      for (let a = door + 0.35; a + 0.95 < b0 + 0.3 + (k.wall(b0, floor + 1.35, 0.2) < 0.98 ? 1.98 : 0); a += 1) {
        const zo = k.wall(a, floor + 0.05, 0.16);
        k.cabinet(a, a + 0.94, floor, floor + 0.52, Math.max(0.5, zo - 0.55), zo, 2, 1);
      }
      wallWorks(k, door - 1.4, b0 + 1.6, 0.85, 1.6, 1.3);
    });
    k.on(1, () => k.wheel([door + 0.75, floor + 0.95, Math.min(0.95, k.wall(door + 0.75, floor + 1.3, 0.12))], [0.4, 0, -1], 0.36, P.steel, 5, 0.017));
    k.on(-1, () => {
      const y = Math.min(floor + 1.7, p.R(door + 0.5) - 0.42);
      k.oilskins(door + 0.5, y, Math.min(0.9, k.wall(door + 0.5, y, 0.24)), 3);
    });
  }
  bulkheadWorks(k, x1 - 0.05, floor, -1, ["Lenzen", "Fluten", "Hauptluft", "Notluft", "Kupplung", "Anblasen"], { speaker: false, out: vii ? 0.75 : 0.1 });
  ceilingLamps(k, x0 + 1.4, x1, 1.7);
  k.on(1, () => k.phone([door + 0.95, floor + 1.4, k.wall(door + 0.95, floor + 1.4, 0.2)], IN));
  k.on(-1, () => k.extinguisher(door + 0.4, floor, 0.8));
}

function motorRoom(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const { x0, x1, floor } = r;
  const xxi = p.family === "XXI";
  const L = x1 - x0;
  const m = p.motors;
  if (xxi && r.id === "poppa") {
    // Estremità poppiera: assi, servomotori dei timoni, officina.
    deck(k, x0 + 0.5, x1, floor, P.rubber, { step: 0.9 });
    overhead(k, x0 + 0.3, x1, { pipes: P.ivory });
    k.both(() => {
      k.lathe([x0 + 1.1, floor + 0.55, 0.7], [1, 0, 0], [[0.05, 0], [0.24, 0.02], [0.28, 0.08], [0.28, 0.7], [0.24, 0.78], [0.05, 0.8]], P.greyLight, 22);
      k.cyl([x0, m.y, m.z], [x1, m.y, m.z], 0.1, 0.1, P.steel, 14);
      wallWorks(k, x0 + 0.4, x1 - 0.2, 0.9, 2.0, 1, P.ivory);
    });
    k.on(1, () => {
      // Tornio e banco da lavoro.
      k.box(x1 - 1.9, floor, 0.9, x1 - 0.5, floor + 0.82, 1.35, P.machineDark, 0.02);
      k.cyl([x1 - 1.8, floor + 1.0, 1.1], [x1 - 1.4, floor + 1.0, 1.1], 0.13, 0.13, P.machine, 18);
      k.cyl([x1 - 1.4, floor + 1.0, 1.1], [x1 - 1.3, floor + 1.0, 1.1], 0.09, 0.09, P.steel, 14);
      k.cyl([x1 - 0.75, floor + 1.0, 1.1], [x1 - 0.55, floor + 1.0, 1.1], 0.06, 0.07, P.steel, 12);
      k.box(x1 - 1.85, floor + 0.82, 1.0, x1 - 0.5, floor + 0.88, 1.2, P.steel, 0.01);
    });
    ceilingLamps(k, x0 + 0.6, x1, 1.6);
    return;
  }
  const mx1 = x1 - (xxi ? 2.2 : 0.8);
  const mx0 = mx1 - m.length;
  const back = p.family === "II" ? 0.27 : 0.36;
  const shaftEnd = p.family === "II" ? x0 + 0.6 : x0;
  deck(k, x0 + (p.family === "II" ? 1 : 0), mx0 - 0.25, floor, P.rubber, { step: 0.9 });
  deck(k, mx0 - 0.25, x1, floor, P.rubber, { half: () => back, step: 0.8 });
  overhead(k, x0 + 0.1, x1, { pipes: P.ivory, dense: true });
  k.both((s) => {
    eMotor(k, mx0, mx1, m.y, m.z, m.r, shaftEnd, x1);
    const zi = back + (p.family === "II" ? 0.12 : 0.36);
    const y0 = m.y + m.r + (p.family === "II" ? 0.16 : 0.22);
    const y1 = Math.min(y0 + 1.05, p.R(mx0) * 0.6);
    const zo = Math.min(zi + 0.62, k.wall(mx0, y1, 0.18));
    switchboard(k, mx0 - 0.4, x1 - 0.45, y0, y1, zi, Math.max(zi + 0.2, zo), s > 0 ? ["E-Masch. Stb", "Kupplung"] : ["E-Masch. Bb", "Akku 1"]);
    telegraph(k, [x1 - 0.32, Math.min(y1 + 0.2, p.R(x1) * 0.62), zi - 0.04], [-0.5, -0.2, -1], 0.115, s > 0 ? "MT Stb" : "MT Bb");
  });
  if (xxi) {
    // Motori di silenzio, a cinghia sull'asse, e riduttori a prora dei motori principali.
    k.both(() => {
      k.lathe([mx0 - 2.0, floor + 0.3, 1.32], [1, 0, 0], [[0.05, 0], [0.26, 0.02], [0.3, 0.08], [0.3, 0.8], [0.26, 0.9], [0.05, 0.92]], P.greyLight, 24);
      k.box(mx0 - 1.0, m.y - 0.15, m.z - 0.16, mx0 - 0.8, floor + 0.62, m.z + 0.42, P.grey, 0.06);
      k.box(x1 - 2.0, m.y - 0.7, m.z - 0.62, x1 - 0.7, m.y + 0.72, m.z + 0.62, P.machine, 0.09);
      for (let i = 0; i < 5; i++) k.cyl([x1 - 1.85 + i * 0.26, m.y + 0.7, m.z - 0.4], [x1 - 1.85 + i * 0.26, m.y + 0.76, m.z - 0.4], 0.02, 0.02, P.steel, 6);
    });
  }
  const a = x0 + (p.family === "II" ? 1.0 : 0.35);
  if (mx0 - 0.7 - a > 1.3) {
    k.on(-1, () => electricCompressor(k, a + 0.75, floor, Math.min(1.2, p.R(a) - 0.75)));
    k.on(1, () => junkers(k, a + 0.95, floor, Math.min(1.22, p.R(a) - 0.75)));
  }
  k.both(() => wallWorks(k, x0 + 0.2, Math.max(x0 + 0.8, mx0 - 0.5), 0.9, 1.9, 1, P.ivory));
  if (L > 7) k.both(() => wallWorks(k, mx1 + 0.1, x1 - 0.2, 0.75, 1.1, 0.7, P.ivory));
  ceilingLamps(k, x0 + 0.5, x1, 1.7);
  k.on(1, () => k.speaker([x0 + 0.5, p.R(x0) * 0.62, k.wall(x0 + 0.5, p.R(x0) * 0.62, 0.3)], IN, 0.09));
}

function dieselRoom(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const { x0, x1, floor } = r;
  const e = p.engines;
  const aisle = e.z - e.w / 2 - 0.05;
  const ex0 = x0 + 0.62;
  const ex1 = x1 - 1.7;
  deck(k, x0, ex1 + 0.15, floor, P.checker, { half: () => aisle, step: 0.75 });
  deck(k, ex1 + 0.15, x1, floor, P.checker, { step: 0.75 });
  k.both((s) => {
    diesel(k, ex0, ex1, e.y0, e.y1, e.z, e.w, e.cylinders);
    // Passerella a filo motore e collettore d'aria.
    k.duct(ex0, ex1, 0.62, 0.3, 0.2, P.ivory, 0.22);
    // Bombole dell'aria d'avviamento e scambiatore a prora.
    const R = p.R(x1);
    k.flask([x1 - 0.95, floor + 0.05, 0.86], [x1 - 0.95, floor + Math.min(1.45, R * 0.75), 0.86], 0.17, P.grey, P.yellow);
    if (R > 2) k.flask([x1 - 0.5, floor + 0.05, 1.05], [x1 - 0.5, floor + 1.3, 1.05], 0.17, P.grey, P.yellow);
    k.cyl([x1 - 1.35, floor + 0.35, Math.min(1.4, R - 0.65)], [x1 - 0.25, floor + 0.35, Math.min(1.4, R - 0.65)], 0.16, 0.16, P.machine, 16);
    wallWorks(k, ex1 + 0.2, x1 - 0.1, 0.95, 1.75, 1.1, P.ivory);
    telegraph(k, [x1 - 0.42, Math.min(floor + 1.72, R * 0.66), aisle + 0.24], [-1, -0.15, -0.35], 0.13, s > 0 ? "MT Stb" : "MT Bb");
    k.gauge([x1 - 0.4, Math.min(floor + 1.62, R * 0.62), aisle + 0.55], [-1, 0, -0.3], 0.1, DIAL.rpm, CH.diesel);
    k.lamp(k.ring(ex0 + 0.5, 0.5, 0.2), [0, -Math.cos(0.5), -Math.sin(0.5)], 0.9);
  });
  overhead(k, x0, x1, { pipes: P.ivory, duct: false, dense: true });
  // Quadro dei manometri sopra la porta di prora.
  const open = p.bulkheads.find((b) => Math.abs(b.x - x1) < 0.01)?.opening;
  const top = open ? open.y + (open.kind === "door" ? open.h / 2 : open.r) + 0.12 : floor + 1.7;
  if (p.R(x1) - top > 0.3) {
    facing(k, x1 - 0.12, 0, 0, -1, () => gaugeBoard(k, -0.62, 0.62, top, top + 0.3, 0, { r: 0.052, cells: [DIAL.bar16, DIAL.temp], clock: true }));
  }
  bulkheadWorks(k, x0 + 0.05, floor, 1, ["Kraftstoff", "Lenzen", "Zuluft", "Abluft", "Kühlwasser", "Schmieröl"], { speaker: true, out: 0.05 });
  bulkheadWorks(k, x1 - 0.05, floor, -1, ["Lenzen", "Hauptluft", "Notluft", "Fluten", "Anblasen", "Kupplung"], { speaker: false, out: 0.12 });
  ceilingLamps(k, x0 + 0.6, x1, 1.8, 0.3, 0.9);
  k.on(1, () => k.extinguisher(ex1 + 0.5, floor, 0.62));
  // Cassetta di olio e stracci sul mancorrente: la sala non era mai pulita.
  k.on(-1, () => k.mug([ex1 - 0.12, e.y0 + (e.y1 - e.y0) * 0.52, e.z - e.w / 2 + 0.06], P.brass));
}

/** Cuccette a due piani lungo le murate, con stipetti sopra e sotto. */
function berths(k: Kit, x0: number, x1: number, floor: number, zi: number, o: { tiers?: number; lining?: boolean; curtains?: boolean; lockers?: boolean; length?: number } = {}) {
  const L = o.length ?? 1.9;
  const n = Math.max(1, Math.floor((x1 - x0 + 0.05) / L));
  const w = (x1 - x0) / n;
  const tiers = o.tiers ?? 2;
  k.both((s) => {
    if (o.lining !== false) k.lining(x0, x1, floor, Math.min(floor + 1.75, k.R(x0) * 0.82));
    for (let i = 0; i < n; i++) {
      const a = x0 + i * w + 0.03, b = x0 + (i + 1) * w - 0.03;
      const wall = (y: number) => Math.min(k.wall(a, y, 0.2), k.wall(b, y, 0.2));
      const zo = Math.min(wall(floor + 0.45), zi + 0.78);
      k.cabinet(a, b, floor, floor + 0.36, zi + 0.03, zo, 3, 1);
      for (let t = 0; t < tiers; t++) {
        const y = floor + 0.4 + t * 0.74;
        const back = Math.min(wall(y), wall(y + 0.3), zi + 0.76);
        if (back - zi < 0.42) continue;
        k.bunk(a, b, y, zi, back, { head: s, rail: t > 0, made: k.rnd() > 0.15 });
      }
      if (o.lockers !== false) {
        const y0 = floor + 0.4 + tiers * 0.74 + 0.12;
        const y1 = y0 + 0.34;
        const zo2 = wall(y1);
        if (zo2 - zi > 0.24 && y1 < k.R(a) - 0.25) k.cabinet(a, b, y0, y1, Math.max(zi + 0.05, zo2 - 0.42), zo2, 3, 1);
      }
      if (o.curtains) {
        k.rod(a, b, floor + 1.84, zi - 0.03);
        k.curtain(a, a + 0.26, floor + 0.5, floor + 1.83, zi - 0.03);
      }
    }
  });
}

function galley(k: Kit, x0: number, x1: number, floor: number) {
  const R = k.R(x0);
  k.both(() => k.lining(x0, x1, floor + 0.9, Math.min(floor + 1.75, R * 0.82), 0.17, P.white));
  const zo = Math.min(k.wall(x0, floor + 0.05, 0.2), 1.62);
  k.on(-1, () => {
    const mid = x0 + (x1 - x0) * 0.62;
    stove(k, x0 + 0.08, mid, floor, 0.5, zo);
    sink(k, mid + 0.04, x1 - 0.06, floor, 0.5, zo);
    k.cabinet(x0 + 0.08, x1 - 0.06, floor + 1.34, floor + 1.72, 0.86, Math.max(1.0, k.wall(x0, floor + 1.72, 0.2)), 2, 1, { louvre: true });
    k.cyl([x0 + 0.1, floor + 1.24, 1.05], [x1 - 0.1, floor + 1.24, 1.05], 0.008, 0.008, P.steel, 6);
    for (let i = 0; i < 6; i++) {
      const x = x0 + 0.2 + i * 0.15;
      k.cyl([x, floor + 1.23, 1.05], [x, floor + 1.0, 1.06], 0.005, 0.005, P.steel, 5);
      k.sphere([x, floor + 0.98, 1.06], 1, i % 3 ? P.steel : P.copper, 8, [0.032, 0.036, 0.018]);
    }
    k.lamp([(x0 + x1) / 2, floor + 1.84, 0.62], [0, -1, 0.2], 0.9);
  });
  k.on(1, () => {
    // Dispensa: scaffali con le scatole, casse di pane.
    k.box(x0 + 0.08, floor, 0.56, x0 + 0.12, floor + 1.8, zo, P.wood);
    for (let j = 0; j < 4; j++) {
      const y = floor + 0.08 + j * 0.44;
      const z1 = Math.min(zo, k.wall(x0, y + 0.3, 0.2));
      k.box(x0 + 0.1, y - 0.02, 0.6, x1 - 0.08, y, z1, P.wood);
      k.panel([(x0 + x1) / 2, y + 0.18, 0.7], IN, x1 - x0 - 0.24, 0.34, PANEL.tins);
      k.box(x0 + 0.12, y, 0.702, x1 - 0.1, y + 0.35, z1 - 0.02, P.greyDark);
    }
  });
}

function pettyOfficers(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const { x0, x1, floor } = r;
  const g = p.family === "XB" || p.family === "IX" ? 1.7 : 1.4;
  // Cucina a poppa nel VII e nel XB, a poppa del locale sottufficiali anche nel IX.
  const xg = x0 + g;
  deck(k, x0, xg, floor, P.tile, { step: 0.7 });
  deck(k, xg, x1, floor, P.lino, { step: 1.2 });
  overhead(k, x0, x1);
  galley(k, x0, xg - 0.05, floor);
  bulkhead(k, { x: xg, dish: 0, pressure: false, opening: { kind: "door", y: floor + 0.87, z: 0, w: 0.6, h: 1.58 } }, P.white, P.woodLight);
  const zi = Math.min(0.62, p.R(x0) * 0.27);
  const b0 = xg + 0.32, b1 = x1 - 0.42;
  berths(k, b0, b1, floor, zi, { curtains: true });
  const n = Math.max(1, Math.round((b1 - b0) / 2.1));
  for (let i = 0; i < n; i++) {
    const c = b0 + ((b1 - b0) * (i + 0.5)) / n;
    k.table(c - 0.62, c + 0.62, floor + 0.72, -0.24, 0.24, floor, i === 0);
  }
  k.sausages(b0 + 0.2, b0 + 1.6, floor + 1.98, -0.36);
  k.breadNet(b1 - 0.9, floor + 1.86, 0.42);
  k.crate(b1 - 0.1, floor, -0.2, 0.42, 0.3, 0.3);
  batteryCells(k, x0 + 0.1, x1 - 0.35, -p.R(x0) + 0.32, Math.min(1.12, p.R(x0) + floor - 0.6), (x) => k.wall(x, -p.R(x0) + 0.55, 0.12), 8);
  ceilingLamps(k, xg, x1, 1.7);
  posters(k, x1 - 0.04, floor + 1.55, -0.62, -1);
  k.on(1, () => k.escapeGear(xg + 0.2, floor + 1.45, 0.75, IN));
}

/** Centrale: comandi di quota, casse, periscopi, carteggio. */
function controlRoom(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const { x0, x1, floor } = r;
  const R = p.R((x0 + x1) / 2);
  const small = R < 2;
  const a = x0 + (small ? 0.35 : 0.5);
  const b = x1 - (small ? 0.35 : 0.5);
  deck(k, x0, x1, floor, P.rubber, { step: 0.9, half: (x) => k.wall(x, floor, 0.14) });
  overhead(k, x0 + 0.1, x1 - 0.1, { dense: true });
  const zw = k.wall(x0 + 1, floor + 0.8, 0.42);
  const twr = p.tower;

  // Periscopi: pozzo di quello d'attacco sotto la torre, quello di osservazione con l'oculare qui.
  const attack = twr.x0 + (twr.x1 - twr.x0) * 0.3;
  const watch = Math.min(b - 0.75, twr.x1 + (small ? 0.2 : 0.35));
  const wellR = small ? 0.18 : 0.22;
  periscopeWell(k, attack, 0, -R + 0.1, R + 0.05, wellR);
  if (watch - twr.hatchX > 0.55) {
    periscopeWell(k, watch, 0, -R + 0.15, floor + 0.02, 0.17);
    periscope(k, watch, 0, floor + 0.05, R + 0.06, R - 0.06, { y: floor + 1.52, yaw: Math.PI * 0.75 });
  }
  // Scala per la torretta.
  k.ladder(twr.hatchX + 0.22, 0, floor, R + 0.1, 0.36, "z");
  k.torus([twr.hatchX, R - 0.1, 0], UP, 0.36, 0.04, P.white, 30, 7);
  k.cyl([twr.hatchX, R - 0.14, 0], [twr.hatchX, R + 0.12, 0], 0.345, 0.345, P.white, 30, "");

  k.on(1, () => {
    // Dritta, da poppa: cassetta aria, sfoghi, poi i timonieri di profondità.
    manifold(k, a + 0.15, a + 1.75, floor + 0.35, 5, zw - 0.02, ["Tauchzelle 1", "Tauchbunker 2", "Tauchzelle 3", "Tauchbunker 4", "Tauchzelle 5", "Regelzelle 1", "Regelzelle 2", "Untertrieb", "Anblasen", "Preßluft 205 atü"], { red: 0, big: true });
    gaugeBoard(k, a + 0.15, a + 1.75, floor + 1.36, floor + 1.66, zw + 0.02, { r: 0.062, q: P.white, cells: [DIAL.bar250, DIAL.bar250, DIAL.bar16] });
    k.valve([a + 0.85, floor + 1.28, zw + 0.02], IN, 0.13, P.black, P.white, 0.2);
    for (let i = 0; i < (small ? 1 : 2); i++) k.flask([a + 2.08 + i * 0.44, floor + 0.04, zw + 0.05], [a + 2.08 + i * 0.44, floor + 1.42, zw + 0.05], 0.185, P.grey, P.blue);
    const px = b - (small ? 0.95 : 1.15);
    planesStation(k, px, floor, zw - 0.02);
    k.lamp([px, floor + 1.92, zw - 0.25], [0, -1, -0.25], 0.55, 2);
    wallWorks(k, a - 0.3, b + 0.3, 0.72, 1.12, 1.9);
    wallWorks(k, a + 0.1, px - 0.8, 1.0, 1.85, 1.5);
  });
  k.on(-1, () => {
    // Sinistra: pompe, condotta dell'aria, carteggio, assetto.
    pump(k, a + 0.55, floor, zw - 0.05, 1, "Hauptlenzpumpe");
    if (!small) pump(k, a + 1.45, floor, zw + 0.02, 0.85, "Hilfslenzpumpe");
    const air = a + (small ? 1.35 : 2.25);
    k.box(air - 0.24, floor, zw - 0.02, air + 0.24, Math.sqrt(R * R - zw * zw) - 0.12, k.wall(air, floor + 0.9, 0.12), P.white, 0.05);
    k.label([air, floor + 1.2, zw - 0.022], IN, "Zuluft", 0.2);
    k.wheel([air, floor + 1.42, zw - 0.09], IN, 0.12, P.red, 5);
    const cx = air + 0.34;
    const cw = Math.min(1.15, b - 0.95 - cx);
    if (cw > 0.6) {
      chartTable(k, cx, cx + cw, floor, zw - 0.32, zw + 0.36);
      k.lamp([cx + cw / 2, floor + 1.75, zw + 0.02], [0, -1, -0.3], 0.55, 1);
      k.panel([cx + cw * 0.3, floor + 1.45, zw + 0.42], IN, 0.26, 0.26, PANEL.table);
      k.gauge([cx + cw * 0.72, floor + 1.45, zw + 0.38], IN, 0.1, DIAL.clock, CH.clock, P.brass);
    }
    pump(k, b - 0.5, floor, zw - 0.02, 0.8, "Trimmpumpe");
    manifold(k, b - 0.95, b - 0.05, floor + 0.98, 2, zw + 0.05, ["Trimmpumpe", "Fluten", "Lenzen"], { r: 0.065, red: 1 });
    k.gauge([b - 0.5, floor + 1.5, zw + 0.08], IN, 0.12, DIAL.pitch, CH.pitch);
    wallWorks(k, a - 0.3, b + 0.3, 0.72, 1.12, 1.9);
    wallWorks(k, a, a + 2.1, 1.0, 1.85, 1.5);
    wallWorks(k, b - 0.9, b + 0.3, 1.0, 1.85, 1.5);
  });

  // Governo: il timoniere guarda la paratia di prora.
  const hz = p.bulkheads.find((q) => Math.abs(q.x - x1) < 0.01)?.opening.z ?? 0;
  k.side = 1;
  facing(k, b - 0.02, 0, hz + 0.8, -1, () => {
    k.box(-0.24, floor + 0.78, 0, 0.24, floor + 1.04, 0.16, P.black, 0.02);
    for (const s of [-1, 1]) k.cyl([s * 0.12, floor + 0.9, 0], [s * 0.12, floor + 0.9, -0.04], 0.034, 0.03, s > 0 ? P.seaGreen : P.red, 12);
    k.gauge([0, floor + 1.24, -0.01], IN, 0.12, DIAL.rudder, CH.rudder);
    k.gauge([0.27, floor + 1.24, -0.01], IN, 0.1, DIAL.compass, CH.compass);
    telegraph(k, [-0.16, floor + 1.58, -0.02], IN, 0.115, "MT Bb");
    telegraph(k, [0.16, floor + 1.58, -0.02], IN, 0.115, "MT Stb");
    k.pipe([[0, floor, 0.08], [0, floor + 0.78, 0.08]], 0.035, P.white);
  });
  k.side = 0;
  bulkheadWorks(k, x1 - 0.06, floor, -1, ["Tauchzelle 3", "Regelzelle 1", "Regelzelle 2", "Untertrieb", "Trimmpumpe", "Notluft"], { hatch: hz, speaker: false, only: -1 });
  bulkheadWorks(k, x0 + 0.22, floor, 1, ["Lenzen", "Fluten", "Notluft", "Hauptluft", "Hauptlenzpumpe", "Anblasen"], { hatch: hz });
  k.on(-1, () => gyro(k, b - 1.15, floor, 0.42));
  // Casse sotto il pagliolo: cielo della cassa 3 e tubi della sentina.
  for (const [x, s] of [[x0 + 1.0, 1], [x1 - 1.0, -1]] as const) {
    k.grid(10, 40, P.bilge, (u, v) => {
      const rad = (R - 0.05) * u;
      const th = Math.PI / 2 + v * Math.PI;
      const y = Math.min(floor - 0.12, Math.cos(th) * rad);
      return { p: [x + s * 0.35 * (1 - u * u), y, Math.sin(th) * rad], n: [-s, 0, 0] };
    });
  }
  k.runs(x0 + 0.1, x1 - 0.1, [{ th: Math.PI - 0.5, r: 0.06, q: P.minium }, { th: Math.PI + 0.5, r: 0.06, q: P.minium }]);
  ceilingLamps(k, a, b, 1.5, 0.42);
}

function officers(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const { x0, x1, floor } = r;
  const f = p.family;
  const vii = f === "VII";
  const aisle = vii ? -0.2 : 0;
  const L = x1 - x0;
  const R = p.R((x0 + x1) / 2);
  deck(k, x0, x1, floor, P.lino, { step: 1.2 });
  overhead(k, x0, x1);
  const zR = Math.max(0.42, aisle + 0.42);
  const zL = -(aisle - 0.42);
  const zo = (y: number) => k.wall((x0 + x1) / 2, y, 0.2);
  const split = (x: number, w = 0.66) => bulkhead(k, { x, dish: 0, pressure: false, opening: { kind: "door", y: floor + 0.88, z: aisle, w, h: 1.62 } }, P.wood, P.wood);
  const s0 = x0 + 0.4;
  // Dritta: radio e idrofoni, tramezzati, di fronte all'alloggio del comandante.
  const radioL = Math.min(1.7, L * 0.2), horchL = Math.min(1.25, L * 0.15);
  k.on(1, () => {
    k.lining(x0 + 0.1, x1, floor, Math.min(floor + 1.8, R * 0.82));
    radioRoom(k, s0, s0 + radioL, floor, zR + 0.18, zo(floor + 1.5), "radio");
    k.label([s0 + radioL / 2, floor + 0.64, zR + 0.17], IN, "Funkraum", 0.2);
    radioRoom(k, s0 + radioL + 0.12, s0 + radioL + 0.12 + horchL, floor, zR + 0.18, zo(floor + 1.5), "horch");
    k.label([s0 + radioL + 0.12 + horchL / 2, floor + 0.64, zR + 0.17], IN, "Horchraum", 0.2);
    for (const x of [s0 + radioL + 0.03, s0 + radioL + horchL + 0.18]) {
      // Tramezzo a strisce: verso l'alto segue la curva del fasciame.
      for (let i = 0; i < 10; i++) {
        const y = floor + i * 0.195;
        const z1 = Math.min(zo(y), zo(y + 0.195));
        if (z1 > zR + 0.05) k.box(x, y, zR, x + 0.035, y + 0.195, z1, P.wood, 0);
      }
    }
  });
  const c0 = s0 + 0.5;
  const c1 = Math.min(c0 + 2.3, s0 + radioL + horchL + 0.2);
  k.on(-1, () => {
    k.lining(x0 + 0.1, x1, floor, Math.min(floor + 1.8, R * 0.82));
    // Interruttore automatico di batteria, poi il comandante: cuccetta, scrittoio, tenda.
    k.box(x0 + 0.32, floor, zL + 0.18, c0 - 0.06, floor + 1.7, Math.min(zo(floor + 1.7), 1.7), P.greyLight, 0.02);
    k.label([x0 + 0.58, floor + 1.3, zL + 0.175], IN, "Selbstschalter", 0.2);
    k.panel([x0 + 0.58, floor + 0.9, zL + 0.178], IN, 0.3, 0.5, PANEL.switches);
    const back = Math.min(zo(floor + 0.9), zL + 1.02);
    k.cabinet(c0, c1 - 0.55, floor, floor + 0.34, back - 0.74, back, 3, 1, { drawers: true });
    k.bunk(c0, c1 - 0.5, floor + 0.38, back - 0.78, back, { rail: false });
    k.box(c1 - 0.52, floor + 0.72, zL + 0.2, c1 - 0.04, floor + 0.75, back, P.woodLight, 0.008);
    k.cabinet(c1 - 0.5, c1 - 0.06, floor, floor + 0.72, zL + 0.26, back, 1, 4, { drawers: true });
    k.cabinet(c0 + 0.1, c1 - 0.7, floor + 1.32, floor + 1.72, Math.max(zL + 0.4, zo(floor + 1.72) - 0.42), zo(floor + 1.72), 3, 1);
    k.panel([c0 + 0.5, floor + 1.18, back - 0.03], IN, 0.7, 0.24, PANEL.books);
    k.panel([c1 - 0.28, floor + 1.0, back - 0.02], IN, 0.24, 0.24, PANEL.photo);
    k.rod(c0 - 0.05, c1, floor + 1.88, zL + 0.05);
    k.curtain(c0 - 0.03, c0 + 0.5, floor + 0.06, floor + 1.87, zL + 0.05);
    k.lamp([c1 - 0.28, floor + 1.55, back - 0.06], [0, -0.4, -1], 0.4, 2);
    k.mug([c1 - 0.2, floor + 0.75, zL + 0.42]);
  });
  // Quadrato e sottufficiali anziani: cuccette a due piani con la tavola ribaltabile.
  const rest = s0 + radioL + horchL + 0.42;
  const wc = vii ? 0.95 : f === "XXI" ? 1.1 : 0;
  const end = x1 - 0.25 - wc;
  const cabins = Math.max(1, Math.round((end - rest) / 2.05));
  const w = (end - rest) / cabins;
  for (let i = 0; i < cabins; i++) {
    const a = rest + i * w + 0.05;
    const b = a + w - 0.1;
    if (i > 0) split(a - 0.05);
    const bl = Math.min(1.92, b - a);
    k.both((s) => {
      const zi = (s > 0 ? zR : zL) + 0.05;
      const wall = (y: number) => Math.min(k.wall(a, y, 0.2), k.wall(b, y, 0.2));
      const back = Math.min(wall(floor + 0.45), zi + 0.8);
      k.cabinet(a, a + bl, floor, floor + 0.36, zi + 0.02, back, 3, 1, { drawers: true });
      k.bunk(a, a + bl, floor + 0.4, zi, back, { head: s, rail: false, made: true });
      const y2 = floor + 1.16;
      const back2 = Math.min(wall(y2), wall(y2 + 0.3), zi + 0.76);
      if (back2 - zi > 0.42) k.bunk(a, a + bl, y2, zi, back2, { head: s });
      k.rod(a, a + bl, floor + 1.86, zi - 0.03);
      // Dalla parte della tavola del quadrato la tenda resta raccolta fuori vista.
      if (!(vii && i === 0 && s < 0)) k.curtain(s > 0 ? a : b - 0.32, s > 0 ? a + 0.3 : b, floor + 0.44, floor + 1.85, zi - 0.03, i % 2 ? P.woolBrown : P.curtain);
      if (b - a - bl > 0.16) k.cabinet(a + bl + 0.02, b, floor, floor + 1.7, zi + 0.02, Math.min(back, wall(floor + 1.7)), 1, 2);
    });
    if (i === 0) {
      k.side = vii ? -1 : 0;
      k.table(a + 0.3, a + 1.55, floor + 0.72, aisle - (vii ? 0.62 : 0.28), aisle + (vii ? -0.12 : 0.28), floor, true);
      k.side = 0;
    }
  }
  if (wc) {
    split(x1 - 0.2 - wc);
    k.on(-1, () => {
      toilet(k, x1 - 0.72, floor, Math.min(1.25, zo(floor) - 0.45));
      k.lining(x1 - wc - 0.15, x1, floor + 0.9, floor + 1.7, 0.18, P.white);
    });
    k.on(1, () => {
      sink(k, x1 - wc - 0.1, x1 - 0.42, floor, zR + 0.12, Math.min(1.4, zo(floor)));
      k.oilskins(x1 - 0.36, floor + 1.72, zR + 0.32, 2);
    });
    k.lamp([x1 - 0.55, floor + 1.95, -0.5], DOWN, 0.6);
  }
  const lob = p.lobe;
  if (lob) lowerBatteries(k, p, x0, x1);
  else if (f === "XB") {
    // XB: sotto, un secondo alloggio con le cuccette dei marinai e la batteria 2 verso poppa.
    const mid = x0 + L * 0.46;
    batteryCells(k, x0 + 0.4, mid, -R + 0.35, 1.15, (x) => k.wall(x, -R + 0.6, 0.12), 8);
    lowerCrew(k, mid + 0.2, x1 - 0.3, -R + 0.75, floor);
  } else batteryCells(k, x0 + (vii ? 2.6 : 0.4), x1 - 0.2, -R + 0.32, Math.min(1.12, R + floor - 0.62), (x) => k.wall(x, -R + 0.55, 0.12), 8);
  ceilingLamps(k, x0 + 0.3, x1 - 0.2, 1.7);
}

/** Alloggio inferiore del XB: cuccette sotto il ponte. */
function lowerCrew(k: Kit, x0: number, x1: number, floor: number, above: number) {
  deck(k, x0, x1, floor, P.lino, { step: 1.2 });
  const n = Math.max(1, Math.floor((x1 - x0) / 1.95));
  k.both((s) => {
    for (let i = 0; i < n; i++) {
      const a = x0 + 0.05 + i * 1.95;
      const zo = Math.min(k.wall(a, floor + 0.2, 0.15), 1.5);
      for (const y of [0.12, 0.8]) if (floor + y + 0.5 < above) k.bunk(a, a + 1.88, floor + y, zo - 0.74, zo, { head: s, rail: y > 0.5 });
    }
  });
  k.lamp([(x0 + x1) / 2, above - 0.12, 0], DOWN, 0.8);
  k.lamp([x0 + 0.7, above - 0.12, 0.2], DOWN, 0.6);
}

/** Batterie del XXI: due ordini di elementi, il secondo nel lobo inferiore. */
function lowerBatteries(k: Kit, p: InteriorPlan, x0: number, x1: number) {
  const lob = p.lobe!;
  const R = p.R((x0 + x1) / 2);
  deck(k, x0 + 0.1, x1 - 0.1, -1.98, P.grey, { half: (x) => k.wall(x, -1.98, 0.08), step: 1.2 });
  batteryCells(k, x0 + 0.15, x1 - 0.15, -1.96, 1.08, (x) => Math.min(k.wall(x, -1.9, 0.12), k.wall(x, -0.9, 0.12), 1.72), 10);
  batteryCells(k, x0 + 0.15, x1 - 0.15, lob.y - lob.r + 0.42, 0.98, () => Math.sqrt(Math.max(0, lob.r ** 2 - (lob.r - 0.42) ** 2)) - 0.04, 8);
  void R;
}

/** Camera degli elettricisti e locali equipaggio del XXI, con le batterie sotto. */
function crewRoom(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const { x0, x1, floor } = r;
  deck(k, x0, x1, floor, P.linoGreen, { step: 1.2 });
  overhead(k, x0, x1);
  const zi = 0.72;
  berths(k, x0 + 0.4, x1 - 0.45, floor, zi, { tiers: 3, curtains: true, lockers: false });
  const c = (x0 + x1) / 2;
  k.table(c - 1.1, c + 1.1, floor + 0.72, -0.3, 0.3, floor, true);
  for (const s of [-1, 1]) for (const d of [-0.6, 0.6]) k.stool(c + d, floor, s * 0.52);
  if (p.lobe) lowerBatteries(k, p, x0, x1);
  ceilingLamps(k, x0, x1, 1.7);
  k.on(1, () => k.speaker([x0 + 0.25, floor + 1.6, 1.0], IN, 0.1));
}

/** Tipo II: un solo alloggio con la batteria sotto, per tutto l'equipaggio di prora. */
function smallQuarters(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const { x0, x1, floor } = r;
  const R = p.R((x0 + x1) / 2);
  deck(k, x0, x1, floor, P.lino, { step: 1.1 });
  overhead(k, x0, x1);
  const c0 = x0 + 0.3;
  k.on(1, () => {
    k.lining(x0 + 0.05, x1, floor, floor + 1.6);
    radioRoom(k, c0, c0 + 1.25, floor, 0.55, k.wall(x0, floor + 1.45, 0.2), "radio");
  });
  k.on(-1, () => {
    k.lining(x0 + 0.05, x1, floor, floor + 1.6);
    stove(k, c0, c0 + 0.8, floor, 0.55, 1.15);
    k.cabinet(c0 + 0.85, c0 + 1.3, floor, floor + 1.5, 0.6, k.wall(x0, floor + 1.5, 0.2), 1, 3);
  });
  k.both((s) => {
    const zi = 0.46;
    const n = Math.max(1, Math.floor((x1 - 0.3 - (c0 + 1.45)) / 1.86));
    for (let i = 0; i < n; i++) {
      const a = c0 + 1.45 + i * 1.88;
      const wall = (y: number) => Math.min(k.wall(a, y, 0.18), k.wall(a + 1.82, y, 0.18));
      k.cabinet(a, a + 1.82, floor, floor + 0.34, zi + 0.02, Math.min(wall(floor + 0.3), zi + 0.72), 3, 1);
      k.bunk(a, a + 1.82, floor + 0.38, zi, Math.min(wall(floor + 0.5), zi + 0.74), { head: s, rail: false });
      if (wall(floor + 1.3) - zi > 0.42) k.bunk(a, a + 1.82, floor + 1.06, zi, Math.min(wall(floor + 1.3), zi + 0.7), { head: s });
    }
  });
  k.table(x1 - 2.0, x1 - 1.0, floor + 0.7, -0.22, 0.22, floor, true);
  k.sausages(x1 - 2.2, x1 - 1.2, floor + 1.94, 0.2);
  batteryCells(k, x0 + 0.15, x1 - 0.2, -R + 0.24, 0.66, (x) => k.wall(x, -R + 0.42, 0.1), 6);
  ceilingLamps(k, x0, x1, 1.6);
}

/** Camera di lancio prodiera: culatte, cuccette ribaltabili, siluri sotto il pagliolo e appesi. */
function bowRoom(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const { x0, x1, floor } = r;
  const f = p.family;
  const six = f === "XXI";
  const three = f === "II";
  const door = x1 - (three ? 2.5 : 3.9);
  const tubes: { y: number; z: number; name: Label }[] = six
    ? [-1, 1].flatMap((s) => [0.78, 0.02, -0.74].map((y, i) => ({ y, z: s * 0.66, name: (["Rohr I", "Rohr III", "Rohr V", "Rohr II", "Rohr IV", "Rohr VI"] as const)[(s < 0 ? 3 : 0) + i] })))
    : three
      ? [{ y: 0.32, z: -0.42, name: "Rohr II" }, { y: 0.32, z: 0.42, name: "Rohr I" }, { y: -0.38, z: 0, name: "Rohr III" }]
      : [{ y: 0.44, z: -0.57, name: "Rohr II" }, { y: 0.44, z: 0.57, name: "Rohr I" }, { y: -0.5, z: -0.57, name: "Rohr IV" }, { y: -0.5, z: 0.57, name: "Rohr III" }];
  for (const t of tubes) {
    k.side = t.z < 0 ? -1 : t.z > 0 ? 1 : 0;
    tubeBreech(k, door, 1, t.y, t.z, x1 + 0.7, t.name, t.z < 0 ? -1 : 1);
  }
  k.side = 0;
  // Sopra i siluri di riserva il pagliolo è di tavole, da togliere a ogni caricamento.
  deck(k, x0, door - 0.45, floor, six ? P.rubber : P.woodDark, { step: 0.9 });
  overhead(k, x0, x1 - 0.5, { dense: true });
  // Fascio di tubi, volantini e quadri fra le culatte.
  k.both((s) => {
    for (let i = 0; i < 6; i++) {
      const z = 0.05 + i * 0.045;
      k.pipe([[door + 0.05 + i * 0.02, -p.R(door) * 0.7, z], [door + 0.05 + i * 0.02, 0.9, z], [door + 0.1 + i * 0.02, 1.25, z + 0.18]], 0.011 + (i % 3) * 0.006, i % 4 === 2 ? P.copper : P.white, { bend: 0.1 });
    }
    k.valve([door - 0.06, 1.02, 0.12], [-1, 0, 0], 0.12, s > 0 ? P.red : P.black, P.white, 0.16);
    k.valve([door - 0.02, 0.0, 0.14], [-1, 0, 0], 0.055, P.black, P.white);
    wallWorks(k, door - 0.7, Math.min(x1 - 0.4, door + 2.4), 0.75, 1.95, 1.4);
    k.gauge([door - 0.04, 1.28, 0.32], [-1, -0.15, 0], 0.075, s > 0 ? DIAL.bar250 : DIAL.bar16);
  });
  // Ricevitore degli angoli giroscopici.
  k.box(door - 0.12, 0.72, -0.17, door + 0.12, 0.98, 0.17, P.grey, 0.015);
  facing(k, door - 0.122, 0.85, 0, -1, () => k.panel([0, 0, 0], IN, 0.32, 0.24, PANEL.gyro));

  const zi = three ? 0.62 : six ? 1.05 : 0.92;
  const bunkEnd = door - 0.95;
  const len = 1.92;
  const n = Math.max(1, Math.floor((bunkEnd - x0 - 0.35) / len));
  k.both((s) => {
    for (let i = 0; i < n; i++) {
      const a = x0 + 0.35 + i * len;
      const b = a + len - 0.08;
      const tiers = three ? [0.62, 1.22] : six ? [0.5, 1.25] : [0.58, 1.28];
      for (const y of tiers) {
        const back = Math.min(k.wall(a, floor + y, 0.18), k.wall(b, floor + y, 0.18), k.wall(b, floor + y + 0.3, 0.18), zi + 0.72);
        if (back - zi < 0.4) continue;
        k.bunk(a, b, floor + y, zi, back, { head: s, rail: true, made: k.rnd() > 0.2, frame: P.white });
        for (const x of [a + 0.06, b - 0.06]) k.cyl([x, floor + y, zi], [x, Math.min(floor + y + 0.9, p.R(x) * 0.7), zi + 0.12], 0.006, 0.006, P.steel, 5, "");
      }
      k.cabinet(a, b, floor, floor + 0.34, zi + 0.02, Math.min(k.wall(b, floor + 0.05, 0.18), zi + 0.55), 3, 1);
    }
  });
  if (six) {
    // Rastrelliera di ricarica rapida: siluri già in linea con i tubi.
    const tl = Math.min(6.9, door - 0.7 - x0 - 0.3);
    k.both(() => {
      for (const y of [-1.3]) torpedo(k, x0 + 0.4, 1, y, 0.66, tl, P.steelDark);
      torpedo(k, x0 + 0.4, 1, -1.72, 0.1 + 0.27, tl * 0.98, P.steelDark);
      for (const x of [x0 + 1.4, x0 + 3.4, x0 + 5.4]) if (x < door - 1) k.box(x - 0.05, -2.05, 0.05, x + 0.05, -1.55, 1.1, P.steelDark, 0.01);
    });
  } else if (three) {
    torpedo(k, x0 + 0.25, 1, floor - 0.4, 0, Math.min(5, door - 0.6 - x0), P.steelDark);
  } else {
    const tl = Math.min(7.16, door - 0.55 - x0);
    k.both(() => {
      torpedo(k, x0 + 0.25, 1, floor - 0.38, 0.32, tl);
      torpedo(k, x0 + 0.4, 1, floor - 0.35, 0.92, tl - 0.4);
    });
    // Un siluro ancora appeso a sinistra: si caricava per ultimo.
    k.on(-1, () => {
      torpedo(k, x0 + 0.5, 1, 0.98, 0.6, tl - 0.3);
      for (const x of [x0 + 2.2, x0 + 5.0]) {
        k.torus([x, 0.98, 0.6], [1, 0, 0], 0.285, 0.012, P.steel, 26, 5);
        k.cyl([x, 1.27, 0.6], [x, Math.min(1.62, p.R(x) - 0.3), 0.6], 0.012, 0.012, P.steel, 6);
      }
    });
    k.both(() => rail(k, x0 + 0.3, door - 0.2, Math.min(1.58, p.R(door) * 0.8), 0.52));
    k.on(1, () => {
      chainHoist(k, x0 + 2.0, 1.52, 0.52, 0.5);
      chainHoist(k, door - 1.1, Math.min(1.5, p.R(door) * 0.76), 0.52, 0.55);
    });
    k.breadNet(x0 + 1.2, 1.62, 0.12, 1.2);
    k.on(1, () => {
      k.crate(x0 + 0.55, floor, 0.45, 0.5, 0.34, 0.34);
      k.crate(x0 + 0.58, floor + 0.34, 0.46, 0.44, 0.28, 0.32);
    });
    k.table(x0 + 2.4, x0 + 3.6, floor + 0.68, -0.26, 0.26, floor, true);
  }
  ceilingLamps(k, x0 + 0.4, door, 1.7, 0.4);
  k.lamp(k.ring(door + 0.6, 0.2, 0.2), DOWN, 0.9);
  k.on(1, () => k.phone([x0 + 0.24, floor + 1.4, 1.0], IN));
  bulkheadWorks(k, x0 + 0.14 + p.R(x0) * (six || !three ? 0.02 : 0), floor, 1, ["Fluten", "Lenzen", "Ausstoß", "Mündungsklappe", "Notluft", "Bugraum"], { speaker: false });
}

/** Locale mine di prora del XB: sei pozzi verticali, officina, cuccette. */
function mineRoom(k: Kit, r: RoomPlan, p: InteriorPlan) {
  const { x0, x1, floor } = r;
  deck(k, x0, x1 - 1.6, floor, P.lino, { step: 1.2 });
  overhead(k, x0, x1 - 0.6, { dense: true });
  const pitch = 1.55;
  const first = x0 + 3.4;
  for (let i = 0; i < 6; i++) {
    // Sei pozzi in fila sull'asse, alti quanto lo scafo: si passa di lato.
    const x = first + i * pitch;
    if (x > x1 - 1.4) break;
    const R = p.R(x);
    mineShaft(k, x, 0, -R + 0.05, R - 0.02, 0.52, i % 2 ? [0, 0, 1] : [0, 0, -1]);
    k.label([x, floor + 1.35, i % 2 ? 0.53 : -0.53], [0, 0, i % 2 ? 1 : -1], "Minenschacht", 0.22);
  }
  k.on(1, () => {
    // Officina a poppa: tornio, trapano a colonna.
    k.box(x0 + 0.6, floor, 1.0, x0 + 2.2, floor + 0.8, 1.5, P.machineDark, 0.02);
    k.cyl([x0 + 0.7, floor + 0.99, 1.2], [x0 + 1.15, floor + 0.99, 1.2], 0.14, 0.14, P.machine, 18);
    k.cyl([x0 + 1.15, floor + 0.99, 1.2], [x0 + 1.26, floor + 0.99, 1.2], 0.1, 0.1, P.steel, 16);
    k.cyl([x0 + 1.9, floor + 0.99, 1.2], [x0 + 2.1, floor + 0.99, 1.2], 0.06, 0.075, P.steel, 12);
    k.box(x0 + 0.62, floor + 0.8, 1.08, x0 + 2.18, floor + 0.86, 1.32, P.steel, 0.01);
    k.wheel([x0 + 1.6, floor + 0.86, 0.97], IN, 0.08, P.steel, 4);
    k.cyl([x0 + 2.6, floor, 1.25], [x0 + 2.6, floor + 1.55, 1.25], 0.05, 0.05, P.steel, 12);
    k.box(x0 + 2.45, floor + 1.2, 1.0, x0 + 2.75, floor + 1.55, 1.4, P.machine, 0.03);
    k.cyl([x0 + 2.6, floor + 1.2, 1.06], [x0 + 2.6, floor + 0.95, 1.06], 0.022, 0.012, P.steel, 8);
    k.box(x0 + 2.42, floor + 0.72, 0.95, x0 + 2.78, floor + 0.76, 1.3, P.machineDark, 0.01);
  });
  k.both((s) => {
    const a = s > 0 ? x0 + 3.2 : x0 + 0.5;
    const n = s > 0 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const b = a + i * 1.98;
      const zo = Math.min(k.wall(b, floor + 0.5, 0.2), k.wall(b, floor + 1.3, 0.2), k.wall(b + 1.9, floor + 1.3, 0.2));
      for (const y of [0.42, 1.12]) k.bunk(b, b + 1.9, floor + y, zo - 0.72, zo, { head: s, rail: y > 1 });
      k.cabinet(b, b + 1.9, floor, floor + 0.36, zo - 0.7, zo, 3, 1);
    }
    wallWorks(k, x0 + 5.4, x1 - 1.2, 0.75, 1.9, 0.9);
    // Motore del salpancore e casse di assetto in estrema prora.
    k.lathe([x1 - 2.1, floor + 0.4, 0.82], [1, 0, 0], [[0.05, 0], [0.2, 0.02], [0.24, 0.08], [0.24, 0.6], [0.2, 0.66], [0.05, 0.68]], P.greyLight, 20);
  });
  ceilingLamps(k, x0 + 0.3, x1 - 1, 1.8, 0.62);
}

/** Torretta stagna sopra la centrale: periscopio d'attacco, calcolatore di tiro. */
function conningTower(k: Kit, p: InteriorPlan) {
  const t = p.tower;
  const cx = (t.x0 + t.x1) / 2, a = (t.x1 - t.x0) / 2, b = t.half;
  const H = t.roof - t.floor;
  const wall = (th: number, inset = 0): [number, number] => [cx + Math.cos(th) * (a - inset), Math.sin(th) * (b - inset)];
  const half = (s: 1 | -1) => {
    k.side = s;
    k.grid(28, 6, { ...P.white, m: 15 }, (u, v) => {
      const th = s * u * Math.PI;
      const [x, z] = wall(th);
      // La parete nasce dalla lamiera del corpo resistente, che ai lati è più bassa.
      const y0 = Math.sqrt(Math.max(0, k.R(x) ** 2 - z * z)) + 0.01;
      return { p: [x, y0 + (t.roof - y0) * v, z], n: [-Math.cos(th) / a, 0, -Math.sin(th) / b], uv: [u * a * 3, v * H] };
    });
    k.grid(24, 5, { ...P.white, m: 15 }, (u, v) => {
      const th = s * u * Math.PI;
      const r = 1 - v;
      return { p: [cx + Math.cos(th) * a * r, t.roof + 0.2 * (1 - r * r), Math.sin(th) * b * r], n: [0, -1, 0], uv: [u, v] };
    });
    // Pavimento attorno al portello inferiore.
    k.grid(24, 1, P.rubber, (u, v) => {
      const th = s * u * Math.PI;
      const [ox, oz] = wall(th, 0.01);
      const ix = t.hatchX + Math.cos(th) * 0.35, iz = Math.sin(th) * 0.35;
      return { p: [ix + (ox - ix) * v, t.floor, iz + (oz - iz) * v], n: [0, 1, 0], uv: [u * 3, v] };
    });
    k.side = 0;
  };
  half(1);
  half(-1);
  const px = t.x0 + (t.x1 - t.x0) * 0.3;
  periscope(k, px, 0, t.floor, t.roof + 0.35, t.roof + 0.12, { y: t.floor + 1.18, yaw: 0.2 });
  // Sellino del comandante e pedali.
  k.box(px + 0.34, t.floor + 0.5, -0.15, px + 0.62, t.floor + 0.56, 0.15, P.leather, 0.025);
  k.pipe([[px + 0.48, t.floor + 0.5, 0], [px + 0.48, t.floor + 0.12, 0], [px + 0.1, t.floor + 0.1, 0]], 0.028, P.steel, { bend: 0.1 });
  const sz = b * 0.72;
  k.on(1, () => fireControl(k, cx + a * 0.18, t.floor, Math.min(sz, b * 0.78)));
  k.on(-1, () => {
    k.gauge([cx - 0.1, t.floor + 1.25, b * 0.86], IN, 0.12, DIAL.deep, CH.deep);
    k.gauge([cx + 0.22, t.floor + 1.25, b * 0.84], IN, 0.1, DIAL.compass, CH.compass);
    telegraph(k, [cx + 0.02, t.floor + 0.86, b * 0.84], IN, 0.1, "MT Bb");
    k.speaker([cx - 0.42, t.floor + 1.2, b * 0.8], IN, 0.08);
  });
  // Ordinate, tubi e cassette lungo la parete.
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1;
    const th = s * (0.35 + (2.45 * (i + 0.5)) / 26);
    const [x, z] = wall(th, 0.03), [nx, nz] = [-Math.cos(th), -Math.sin(th)];
    k.side = s;
    const top = t.roof - 0.02, low = Math.sqrt(Math.max(0, k.R(x) ** 2 - z * z)) + 0.03;
    if (i % 5 === 0) k.box(x - 0.035, low, z - 0.02, x + 0.035, top, z + 0.02, P.white, 0.012);
    else k.pipe([[x + nx * 0.02, low, z + nz * 0.02], [x + nx * 0.02, top - (i % 3) * 0.12, z + nz * 0.02], [x + nx * 0.16, top - 0.01, z + nz * 0.16]], 0.011 + (i % 3) * 0.006, i % 7 === 2 ? P.copper : P.white, { bend: 0.06 });
    if (i % 4 === 1) k.valve([x + nx * 0.08, t.floor + 0.55 + (i % 3) * 0.38, z + nz * 0.08], unit([nx, 0, nz]), 0.05, i % 8 === 1 ? P.red : P.black, P.white, 0.1);
    if (i % 4 === 2) k.box(x + nx * 0.06 - 0.06, t.floor + 1.42, z + nz * 0.06 - 0.06, x + nx * 0.06 + 0.06, t.floor + 1.62, z + nz * 0.06 + 0.06, i % 8 === 2 ? P.grey : P.white, 0.012);
  }
  for (const s of [-1, 1] as const) {
    k.side = s;
    for (const [y, r, q] of [[0.32, 0.03, P.white], [1.72, 0.022, P.white], [1.78, 0.012, P.black], [1.81, 0.012, P.black]] as const) {
      k.pipe(Array.from({ length: 13 }, (_, j): V3 => { const [x, z] = wall(s * (0.45 + (2.25 * j) / 12), 0.09); return [x, t.floor + y * (H / 2.05), z]; }), r, q, { bend: 0.04 });
    }
  }
  k.side = 0;
  // Portavoce verso la centrale.
  k.lathe([t.x0 + 0.42, t.floor + 1.1, b * 0.62], unit([0.4, 0.25, -0.6]), [[0.03, -0.05], [0.034, 0], [0.065, 0.07], [0.058, 0.07], [0.02, 0.0]], P.brass, 16);
  k.cyl([t.x0 + 0.42, t.floor, b * 0.66], [t.x0 + 0.42, t.floor + 1.08, b * 0.64], 0.03, 0.03, P.brass, 10);
  // Portello superiore, aperto verso la plancia nelle foto, qui chiuso.
  k.lathe([t.hatchX, t.roof + 0.16, 0], DOWN, [[0.36, 0], [0.36, 0.03], [0.32, 0.05], [0.001, 0.07]], P.white, 28);
  k.wheel([t.hatchX, t.roof - 0.02, 0], DOWN, 0.16, P.steel, 5);
  k.ladder(t.hatchX + 0.3, 0, t.floor, t.roof, 0.32, "z");
  k.lamp([cx - a * 0.45, t.roof - 0.02, b * 0.55], DOWN, 0.8, 1);
  k.lamp([cx + a * 0.6, t.roof - 0.02, -b * 0.5], DOWN, 0.8, 2);
}

const FURNISH = {
  poppa: sternRoom,
  motori: motorRoom,
  diesel: dieselRoom,
  sottufficiali: pettyOfficers,
  centrale: controlRoom,
  ufficiali: officers,
  alloggi: smallQuarters,
  prua: bowRoom,
  mine: mineRoom,
  equipaggio: crewRoom,
} as const;

const WALL: Record<RoomPlan["kind"], Paint> = {
  poppa: P.ivory,
  motori: P.ivory,
  diesel: P.ivory,
  sottufficiali: P.white,
  centrale: P.white,
  ufficiali: P.white,
  alloggi: P.white,
  prua: P.white,
  mine: P.white,
  equipaggio: P.white,
};

/** Costruisce il locale `i` con il guscio, gli arredi e la paratia a prora. */
export function buildRoom(p: InteriorPlan, i: number): Kit {
  const r = p.rooms[i];
  const k = new Kit(1000 + i * 77 + p.family.length * 13, p.R, p.rim);
  const last = i === p.rooms.length - 1;
  hullSkin(k, r.x0, r.x1, r.floor, p.frames, WALL[r.kind]);
  if (i === 0) endCap(k, r.x0, -1, WALL[r.kind], r.floor);
  if (last) endCap(k, r.x1, 1, WALL[r.kind], r.floor);
  FURNISH[r.kind](k, r, p);
  if (r.kind === "centrale") conningTower(k, p);
  const aft = p.bulkheads[i - 1];
  const fore = p.bulkheads[i];
  // Ogni locale porta la faccia delle paratie che si vede da dentro, e il portello se si apre qui.
  for (const [b, dir] of [[aft, 1], [fore, -1]] as const) {
    if (!b) continue;
    bulkhead(k, b, dir < 0 ? WALL[r.kind] : null, dir > 0 ? WALL[r.kind] : null);
    // Il portello tondo si apre dal lato concavo, la porta leggera verso prora.
    const into = b.pressure ? (b.dish > 0 ? -1 : 1) : 1;
    if (into !== dir) continue;
    k.side = b.opening.z < 0 ? -1 : 1;
    if (b.opening.kind === "round") hatchLeaf(k, b, into, k.side as 1 | -1);
    else doorLeaf(k, b, 1, 1, r.kind === "sottufficiali" || r.kind === "ufficiali" ? P.wood : P.white);
    k.side = 0;
  }
  cutLips(k, r.x0, r.x1, [{ x0: r.x0, x1: r.x1, y: r.floor }], aft ? [aft] : []);
  return k;
}
