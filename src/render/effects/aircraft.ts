import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AircraftId } from "@/data/types";
import { DROP_MPS, FALL_S } from "@/sim/fall";
import type { ChargeTrack } from "@/sim/timeline";

/**
 * Aerei della caccia ai battelli, costruiti da misure di catalogo (apertura alare, lunghezza,
 * numero e posto dei motori) e da sezioni disegnate a occhio: servono a riconoscere chi attacca,
 * non sono modelli tecnici. +X è il muso, +Y l'alto, +Z l'ala destra. Metri.
 */
type Section = [x: number, halfH: number, halfW: number, y: number];
type Spec = {
  label: string;
  body: Section[];
  /** Radice ed estremità dell'ala: bordo d'attacco x, corda, z, y, spessore relativo. */
  wing: { x: number; chord: number; z: number; y: number; t: number }[];
  tail: { x: number; chord: number; z: number; y: number; t: number }[];
  /** Derive: posizione laterale, bordo d'attacco alla base, corda e altezza da/a. */
  fins: { z: number; x: number; chord: number; tip: number; y0: number; y1: number }[];
  engines: { x: number; y: number; z: number; r: number; len: number; prop: number }[];
  glass: { x: number; y: number; l: number; h: number; w: number }[];
  marks: "raf" | "usa";
  top: string;
  under: string;
  /** Fin dove scende la mimetica sui fianchi: componente verticale della normale. */
  line: number;
};

const SPECS: Record<Exclude<AircraftId, "a29">, Spec> = {
  // Lockheed Hudson: 19,96 × 13,50 m, due motori, doppia deriva.
  hudson: {
    label: "Lockheed Hudson",
    body: [[6.6, 0.12, 0.12, 0.05], [6.2, 0.62, 0.5, 0.05], [5.2, 0.98, 0.72, 0.1], [3.6, 1.16, 0.84, 0.15], [1.2, 1.22, 0.86, 0.15], [-1.6, 1.1, 0.8, 0.2], [-4.2, 0.72, 0.56, 0.4], [-6.0, 0.34, 0.28, 0.62], [-6.9, 0.06, 0.05, 0.72]],
    wing: [{ x: 2.9, chord: 4.1, z: 0.4, y: -0.35, t: 0.17 }, { x: 2.5, chord: 3.5, z: 3.2, y: -0.2, t: 0.16 }, { x: 0.95, chord: 1.35, z: 9.6, y: 0.62, t: 0.1 }, { x: 0.55, chord: 0.5, z: 9.98, y: 0.68, t: 0.08 }],
    tail: [{ x: -5.0, chord: 1.75, z: 0, y: 0.75, t: 0.1 }, { x: -5.15, chord: 1.45, z: 3.05, y: 0.75, t: 0.09 }],
    fins: [{ z: 2.9, x: -4.75, chord: 2.0, tip: 1.0, y0: -0.25, y1: 2.05 }, { z: -2.9, x: -4.75, chord: 2.0, tip: 1.0, y0: -0.25, y1: 2.05 }],
    engines: [{ x: 2.2, y: -0.1, z: 2.75, r: 0.66, len: 2.6, prop: 1.65 }, { x: 2.2, y: -0.1, z: -2.75, r: 0.66, len: 2.6, prop: 1.65 }],
    glass: [{ x: 5.75, y: 0.06, l: 0.98, h: 0.66, w: 0.55 }, { x: 4.0, y: 0.86, l: 1.05, h: 0.62, w: 0.6 }, { x: -2.6, y: 1.05, l: 0.6, h: 0.62, w: 0.5 }],
    marks: "raf",
    top: "#4a5350",
    under: "#a9b4b8",
    line: -0.45,
  },
  // Grumman TBF Avenger: 16,51 × 12,48 m, un motore, ventre profondo per il vano bombe.
  avenger: {
    label: "Grumman TBF Avenger",
    body: [[4.9, 0.55, 0.55, 0.1], [4.7, 0.78, 0.76, 0.1], [3.4, 0.86, 0.8, 0.06], [2.0, 1.12, 0.78, -0.08], [-0.4, 1.2, 0.76, -0.1], [-2.6, 1.02, 0.64, 0.02], [-3.6, 0.72, 0.48, 0.24], [-5.6, 0.42, 0.28, 0.42], [-7.1, 0.08, 0.06, 0.55]],
    wing: [{ x: 2.0, chord: 3.0, z: 0.4, y: -0.25, t: 0.16 }, { x: 1.95, chord: 2.8, z: 2.4, y: -0.2, t: 0.15 }, { x: 1.35, chord: 1.6, z: 7.8, y: 0.45, t: 0.1 }, { x: 1.0, chord: 0.8, z: 8.25, y: 0.5, t: 0.08 }],
    tail: [{ x: -5.0, chord: 1.9, z: 0, y: 0.7, t: 0.1 }, { x: -5.4, chord: 1.1, z: 3.0, y: 0.7, t: 0.08 }],
    fins: [{ z: 0, x: -4.6, chord: 2.3, tip: 1.0, y0: 0.5, y1: 2.75 }],
    engines: [{ x: 4.95, y: 0.1, z: 0, r: 0.8, len: 0.7, prop: 1.98 }],
    glass: [{ x: 0.95, y: 0.72, l: 2.35, h: 0.8, w: 0.44 }, { x: -1.7, y: 0.98, l: 0.55, h: 0.6, w: 0.46 }],
    marks: "usa",
    top: "#4f6270",
    under: "#b9c2c4",
    line: -0.35,
  },
  // Consolidated Liberator: 33,5 × 20,5 m, ala alta e stretta, quattro motori, doppia deriva ovale.
  liberator: {
    label: "Consolidated Liberator",
    body: [[9.4, 0.5, 0.42, -0.1], [8.8, 1.0, 0.76, -0.1], [7.0, 1.42, 1.02, -0.1], [4.0, 1.58, 1.12, -0.2], [-1.0, 1.58, 1.12, -0.2], [-5.0, 1.25, 0.95, 0.05], [-8.5, 0.82, 0.68, 0.45], [-10.6, 0.55, 0.5, 0.6], [-11.1, 0.2, 0.2, 0.6]],
    wing: [{ x: 3.3, chord: 4.2, z: 0.3, y: 1.0, t: 0.19 }, { x: 2.9, chord: 3.6, z: 5.5, y: 1.2, t: 0.18 }, { x: 1.9, chord: 1.9, z: 16.2, y: 1.75, t: 0.12 }, { x: 1.4, chord: 0.8, z: 16.75, y: 1.78, t: 0.1 }],
    tail: [{ x: -8.0, chord: 2.2, z: 0, y: 1.35, t: 0.12 }, { x: -8.1, chord: 2.0, z: 3.95, y: 1.35, t: 0.1 }],
    fins: [{ z: 3.95, x: -7.5, chord: 2.6, tip: 1.6, y0: 0.0, y1: 2.9 }, { z: -3.95, x: -7.5, chord: 2.6, tip: 1.6, y0: 0.0, y1: 2.9 }],
    engines: [3.6, 7.9].flatMap((z) => [1, -1].map((s) => ({ x: 3.6, y: 0.85, z: z * s, r: 0.68, len: 2.6, prop: 1.75 }))),
    glass: [{ x: 8.75, y: -0.1, l: 0.95, h: 0.98, w: 0.74 }, { x: 6.5, y: 1.08, l: 1.05, h: 0.58, w: 0.76 }, { x: 4.2, y: 1.3, l: 0.6, h: 0.55, w: 0.6 }, { x: -10.75, y: 0.6, l: 0.6, h: 0.62, w: 0.56 }],
    marks: "raf",
    top: "#59635f",
    under: "#d3d8d8",
    line: 0.55,
  },
};

export const AIRCRAFT: Record<AircraftId, Spec> = {
  ...SPECS,
  a29: { ...SPECS.hudson, label: "Lockheed A-29 Hudson", marks: "usa", top: "#55573f", under: "#8f9698", line: -0.5 },
};

/** Se il volume con segno è negativo i triangoli guardano dentro: si girano. */
function outward(pos: number[], idx: number[]) {
  let v = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    v += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  if (v < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
}

/** Superficie fra anelli di uguale numero di punti, con i tappi alle estremità. */
function skin(rings: THREE.Vector3[][]) {
  const n = rings[0].length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      idx.push(a, a + n, b, b, a + n, b + n);
    }
  for (const [ring, flip] of [[0, false], [rings.length - 1, true]] as const) {
    const c = rings[ring].reduce((m, p) => m.add(p), new THREE.Vector3()).divideScalar(n);
    const k = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    for (let j = 0; j < n; j++) {
      const a = ring * n + j;
      const b = ring * n + ((j + 1) % n);
      if (flip) idx.push(k, b, a);
      else idx.push(k, a, b);
    }
  }
  outward(pos, idx);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function hullOf(sections: Section[]) {
  // Sezioni intermedie con Catmull-Rom: pochi punti, profilo continuo.
  const curve = (k: number) => new THREE.CatmullRomCurve3(sections.map((s) => new THREE.Vector3(s[0], s[k], 0)), false, "catmullrom", 0.35);
  const [h, w, y] = [curve(1), curve(2), curve(3)];
  const steps = 44;
  return skin(
    Array.from({ length: steps + 1 }, (_, i) => {
      const u = i / steps;
      const a = h.getPoint(u);
      const hw = Math.max(0.03, w.getPoint(u).y);
      const yc = y.getPoint(u).y;
      return Array.from({ length: 28 }, (_, j) => {
        const th = (j / 28) * Math.PI * 2;
        return new THREE.Vector3(a.x, yc + Math.max(0.03, a.y) * Math.sin(th), hw * Math.cos(th));
      });
    }),
  );
}

/** Contorno di profilo alare: x da 0 (attacco) a −1 (uscita), spessore massimo al 30%. */
const FOIL = (() => {
  const half = (x: number) => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const xs = [1, 0.75, 0.5, 0.3, 0.15, 0.06, 0.015, 0];
  return [...xs.map((x) => [-x, half(x)]), ...xs.slice(0, -1).reverse().map((x) => [-x, -half(x) * 0.7])];
})();

function planeOf(ribs: { x: number; chord: number; z: number; y: number; t: number }[], mirror: 1 | -1) {
  const rings = ribs.map((r) => FOIL.map(([u, v]) => new THREE.Vector3(r.x + u * r.chord, r.y + v * r.t * r.chord, r.z * mirror)));
  return skin(rings);
}

function finOf(f: Spec["fins"][number]) {
  const levels = [0, 0.18, 0.5, 0.82, 1];
  const mid = (u: number) => f.tip + (f.chord - f.tip) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u - 0.4) / 0.62, 2.4)));
  const rings = levels.map((u) => {
    const c = mid(u);
    return FOIL.map(([a, b]) => new THREE.Vector3(f.x - (f.chord - c) * 0.55 + a * c, f.y0 + u * (f.y1 - f.y0), f.z + b * 0.09 * c));
  });
  return skin(rings);
}

function nacelleOf(e: Spec["engines"][number]) {
  const pts: Section[] = [[e.x + 0.02, e.r * 0.72, e.r * 0.72, e.y], [e.x - 0.18, e.r * 0.98, e.r * 0.98, e.y], [e.x - 0.7, e.r, e.r, e.y], [e.x - e.len * 0.6, e.r * 0.82, e.r * 0.8, e.y], [e.x - e.len, e.r * 0.2, e.r * 0.3, e.y]];
  return hullOf(pts).translate(0, 0, e.z);
}

/** Colore per vertice: mimetica sopra, chiaro sotto, con il confine un po' mosso. */
function paint(g: THREE.BufferGeometry, top: THREE.Color, under: THREE.Color, line: number) {
  const p = g.getAttribute("position");
  const nn = g.getAttribute("normal");
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const wave = 0.12 * Math.sin(p.getX(i) * 1.7) + 0.08 * Math.sin(p.getZ(i) * 2.3 + 1);
    c.copy(under).lerp(top, THREE.MathUtils.smoothstep(nn.getY(i) + wave, line, line + 0.18));
    // Macchie larghe, due toni della stessa vernice.
    const tone = 0.93 + 0.07 * Math.sign(Math.sin(p.getX(i) * 0.9 + 1.3 * Math.sin(p.getZ(i) * 0.6)));
    c.multiplyScalar(tone);
    c.toArray(col, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

function star(r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const k = i % 2 ? r * 0.382 : r;
    if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    else s.moveTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  return new THREE.ShapeGeometry(s);
}

const tint = (g: THREE.BufferGeometry, hex: string) => {
  const c = new THREE.Color(hex);
  const n = g.getAttribute("position").count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
};

/** Coccarda sul piano XY, faccia verso +Z. */
function markOf(kind: Spec["marks"], r: number) {
  const layers =
    kind === "raf"
      ? [tint(new THREE.CircleGeometry(r, 36), "#1f3358"), tint(new THREE.CircleGeometry(r * 0.66, 36).translate(0, 0, 0.012), "#d9d8d0"), tint(new THREE.CircleGeometry(r * 0.38, 36).translate(0, 0, 0.024), "#8a2f2a")]
      : [tint(new THREE.CircleGeometry(r, 36), "#1d3050"), tint(star(r * 0.98).translate(0, 0, 0.012), "#dedfda")];
  return mergeGeometries(layers.map((g) => g.toNonIndexed()))!;
}

export type AircraftParts = { body: THREE.BufferGeometry; glass: THREE.BufferGeometry; marks: THREE.BufferGeometry; props: { at: [number, number, number]; r: number }[] };

const CACHE = new Map<AircraftId, AircraftParts>();

export function aircraftParts(id: AircraftId): AircraftParts {
  const hit = CACHE.get(id);
  if (hit) return hit;
  const s = AIRCRAFT[id];
  const top = new THREE.Color(s.top);
  const under = new THREE.Color(s.under);
  const solids = [hullOf(s.body), planeOf(s.wing, 1), planeOf(s.wing, -1), planeOf(s.tail, 1), planeOf(s.tail, -1), ...s.fins.map(finOf), ...s.engines.map(nacelleOf)];
  // Bocche dei motori scure.
  const mouths = s.engines.map((e) => tint(new THREE.CircleGeometry(e.r * 0.68, 28).rotateY(Math.PI / 2).translate(e.x + 0.06, e.y, e.z), "#15181a").toNonIndexed());
  const body = mergeGeometries([...solids.map((g) => paint(g.toNonIndexed(), top, under, s.line)), ...mouths].map((g) => { g.deleteAttribute("uv"); return g; }))!;
  const glass = mergeGeometries(s.glass.map((q) => new THREE.SphereGeometry(1, 26, 18).rotateZ(Math.PI / 2).scale(q.l, q.h, q.w).translate(q.x, q.y, 0)))!;
  const rib = s.wing[2];
  const r = s.marks === "raf" ? 0.95 : 0.85;
  const wx = rib.x - rib.chord * 0.75;
  const wz = rib.z * 0.72;
  const wy = s.wing[1].y + (rib.y - s.wing[1].y) * ((wz - s.wing[1].z) / (rib.z - s.wing[1].z));
  const side = s.body.find((b) => b[0] < -1.2)!;
  const marks: THREE.BufferGeometry[] = [];
  for (const m of [1, -1]) {
    const tilt = Math.atan2(rib.y - s.wing[1].y, rib.z - s.wing[1].z);
    marks.push(markOf(s.marks, r).rotateX(-Math.PI / 2).rotateX(-tilt * m).translate(wx, wy + 0.24, wz * m));
    marks.push(markOf(s.marks, r).rotateX(Math.PI / 2).rotateX(-tilt * m).translate(wx, wy - 0.2, wz * m));
    const f = markOf(s.marks, 0.55);
    if (m === -1) f.rotateY(Math.PI);
    marks.push(f.translate(side[0] - 0.6, side[3], side[2] * m + 0.03 * m));
  }
  const parts = { body, glass, marks: mergeGeometries(marks.map((g) => { g.deleteAttribute("uv"); return g; }))!, props: s.engines.map((e) => ({ at: [e.x + 0.28, e.y, e.z] as [number, number, number], r: e.prop })) };
  CACHE.set(id, parts);
  return parts;
}

/**
 * Bomba di profondità: corpo cilindrico con il muso lungo +X e coda ad anello separata, perché
 * nelle britanniche si staccava all'impatto con l'acqua (OP 1665). Diametri: 11 pollici la 250 lb, 15 la Mark 17
 * e simili; lunghezze approssimate.
 */
export function bombParts(weaponId: string) {
  const usa = weaponId.startsWith("us-");
  const r = usa ? 0.19 : 0.14;
  const len = usa ? 1.0 : 0.98;
  const flat = weaponId === "us-mk47";
  const concave = weaponId === "mk11-torpex";
  const nose: [number, number][] = flat ? [[0, len / 2], [r * 0.94, len / 2], [r, len / 2 - 0.02]] : concave ? [[0, len / 2 - 0.05], [r * 0.7, len / 2 - 0.03], [r * 0.96, len / 2], [r, len / 2 - 0.02]] : [[0, len / 2], [r * 0.45, len / 2 - 0.02], [r * 0.82, len / 2 - 0.08], [r, len / 2 - 0.17]];
  const pts = [...nose, [r, 0.12], [r * 1.02, 0.11], [r * 1.02, 0.07], [r, 0.06], [r, -len / 2 + 0.05], [r * 0.9, -len / 2], [0, -len / 2]].map(([a, b]) => new THREE.Vector2(a, b));
  const lathe = (p: THREE.Vector2[]) => new THREE.LatheGeometry(p.reverse(), 28).rotateZ(-Math.PI / 2);
  const body = lathe(pts);
  const tl = usa ? 0.36 : 0.4;
  const ring = new THREE.CylinderGeometry(r * (usa ? 1.05 : 0.96), r * (usa ? 1.05 : 0.96), usa ? tl * 0.5 : tl, 24, 1, true).rotateZ(-Math.PI / 2).translate(-len / 2 - tl * (usa ? 0.72 : 0.5), 0, 0);
  const vanes = [0, 1].map((k) => new THREE.BoxGeometry(tl, r * 1.9, 0.012).rotateX((k * Math.PI) / 2).translate(-len / 2 - tl / 2, 0, 0));
  const tail = mergeGeometries([ring, ...vanes].map((g) => g.toNonIndexed()))!;
  const band = new THREE.CylinderGeometry(r * 1.012, r * 1.012, 0.05, 28, 1, true).rotateZ(-Math.PI / 2).translate(len * 0.2, 0, 0);
  return { body, tail, band, losesTail: !usa, color: usa ? "#5d6660" : "#3c4a44", bandColor: usa ? "#c9a83a" : "#a8482f" };
}

const AXIS = new THREE.Vector3(1, 0, 0);
const heading = new THREE.Vector3();

/** Assetto della bomba: di punta lungo la traiettoria in aria, poi si raddrizza e scende oscillando. */
export function orientBomb(g: THREE.Object3D, track: ChargeTrack, t: number, i: number) {
  const air = track.air!;
  const fall = Math.atan2(9.81 * Math.min(FALL_S, Math.max(0, t - air.tDrop)), DROP_MPS);
  const wet = Math.max(0, t - air.tSplash);
  const steep = THREE.MathUtils.lerp(fall, 1.25, 1 - Math.exp(-wet * 2.2));
  heading.set(air.dir[0] * Math.cos(steep), -Math.sin(steep), air.dir[1] * Math.cos(steep));
  const wob = 0.12 * (1 - Math.exp(-wet * 3));
  heading.x += wob * Math.sin(t * 4 + i * 2);
  heading.z += wob * Math.cos(t * 3.4 + i);
  g.quaternion.setFromUnitVectors(AXIS, heading.normalize());
}

/** Vetro scuro con i montanti: una griglia sulla sfera, con i poli sull'asse dell'aereo. */
let glassTex: THREE.DataTexture | null = null;
export function glazing() {
  if (glassTex) return glassTex;
  const W = 256;
  const H = 128;
  const d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const frame = x % 32 < 4 || (y + 10) % 22 < 3;
      d.set(frame ? [116, 128, 126, 255] : [26, 38, 46, 255], (y * W + x) * 4);
    }
  glassTex = new THREE.DataTexture(d, W, H);
  glassTex.colorSpace = THREE.SRGBColorSpace;
  glassTex.magFilter = THREE.LinearFilter;
  glassTex.minFilter = THREE.LinearMipmapLinearFilter;
  glassTex.generateMipmaps = true;
  glassTex.anisotropy = 4;
  glassTex.needsUpdate = true;
  return glassTex;
}

/** Giunti dei pannelli e qualche colatura: linee sottili nelle coordinate dell'aereo. */
export function panelled(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPl = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vPl;
        float seam( float v, float step_ ) {
          float d = abs( fract( v / step_ ) - 0.5 ) * step_;
          float w = max( fwidth( v ), 0.008 );
          return ( 1.0 - smoothstep( 0.0, w * 1.3, d ) ) * clamp( 0.03 / w, 0.0, 1.0 );
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float lines = max( seam( vPl.x, 1.15 ), seam( vPl.z + 0.37, 1.6 ) );
        diffuseColor.rgb *= 1.0 - 0.34 * lines;
        diffuseColor.rgb *= 0.95 + 0.05 * sin( vPl.x * 5.3 + 2.0 * sin( vPl.z * 3.1 ) ) * sin( vPl.z * 7.7 + vPl.y * 4.0 );`,
      );
  };
  mat.customProgramCacheKey = () => "abisso-aereo-v1";
  return mat;
}
