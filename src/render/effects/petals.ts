import * as THREE from "three";
import { holeEdge, type Wound } from "@/render/hullMaterial";
import { patchOf, type Patch } from "@/render/skinSurface";

export const PLATE_T = 0.016;

export function rnd(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export type Mesh = { pos: number[]; col: number[]; idx: number[] };
const PAINT = [0.105, 0.115, 0.118];
const INNER = [0.17, 0.082, 0.042];
const EDGE = [0.5, 0.49, 0.46];

export function geometryOf(m: Mesh) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(m.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(m.col, 3));
  g.setIndex(m.idx);
  g.computeVertexNormals();
  return g;
}

/** Lembi attorno a uno squarcio, attaccati al bordo e arricciati verso l'interno. */
export function petals(w: Wound, patch: Patch): THREE.BufferGeometry {
  const n = Math.max(3, Math.round(w.petals ?? 4));
  const phase = w.phase ?? 0;
  const NU = 16;
  const NV = 12;
  const out: Mesh = { pos: [], col: [], idx: [] };
  for (let k = 0; k < n; k++) {
    // Le lacerazioni stanno dove cos(nθ + φ) = 1; il petalo vive fra due di loro.
    const mid = (Math.PI * (2 * k + 1) - phase) / n;
    const seed = k * 13 + phase * 7;
    const curl = 1.25 + 0.95 * rnd(seed + 1);
    const twist = (rnd(seed + 2) - 0.5) * 0.5;
    const grid: { p: THREE.Vector3; nrm: THREE.Vector3; edge: number }[][] = [];
    for (let j = 0; j <= NV; j++) {
      const v = j / NV;
      const row: { p: THREE.Vector3; nrm: THREE.Vector3; edge: number }[] = [];
      for (let i = 0; i <= NU; i++) {
        const u = (2 * i) / NU - 1;
        // Bordi strappati: il lembo si restringe con piccoli denti.
        const tear = 1 - v * (0.10 + 0.10 * rnd(seed + Math.sign(u) * 5)) - (Math.abs(u) > 0.99 && j > 0 ? 0.05 * rnd(seed + j * 3 + u) : 0);
        const th = mid + (u * tear * Math.PI) / n;
        const R = w.hole * holeEdge(mid + (u * Math.PI) / n, n, phase);
        const len = R * (0.62 + 0.24 * rnd(seed + 3) + 0.05 * Math.sin(u * 5 + seed) + 0.03 * Math.sin(u * 17 + seed * 2)) * (1 - 0.18 * u * u);
        // Arco di cerchio: a parte radiale, b parte che entra.
        const a = curl * (1 + twist * u) * Math.pow(v, 0.85);
        const c = Math.max(0.2, curl * (1 + twist * u));
        const radial = R - (len / c) * Math.sin(a);
        const depth = (len / c) * (1 - Math.cos(a)) + 0.02 * w.hole * Math.sin(u * 2.4 + v * 3 + seed) * v;
        const p = patch.at(radial * Math.cos(th), radial * Math.sin(th), depth);
        // Normale verso fuori: ruota con l'arricciatura.
        const inward = new THREE.Vector3(-Math.cos(th), 0, 0).addScaledVector(patch.t2, -Math.sin(th));
        const nrm = patch.nIn.clone().multiplyScalar(-Math.cos(a)).addScaledVector(inward, Math.sin(a)).normalize();
        row.push({ p, nrm, edge: Math.max(Math.abs(u), v) });
      }
      grid.push(row);
    }
    // Faccia esterna (vernice), faccia interna (ruggine) e taglio (acciaio vivo): vertici propri.
    const layer = (off: number, col: number[], flip: boolean) => {
      const base = out.pos.length / 3;
      for (const row of grid)
        for (const q of row) {
          const p = q.p.clone().addScaledVector(q.nrm, off);
          out.pos.push(p.x, p.y, p.z);
          const m = THREE.MathUtils.smoothstep(q.edge, 0.93, 1);
          out.col.push(...col.map((x, i) => x + (EDGE[i] - x) * m));
        }
      for (let j = 0; j < NV; j++)
        for (let i = 0; i < NU; i++) {
          const a = base + j * (NU + 1) + i;
          const b = a + NU + 1;
          if (flip) out.idx.push(a, a + 1, b, b, a + 1, b + 1);
          else out.idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
    };
    layer(0, PAINT, true);
    layer(-PLATE_T, INNER, false);
    const rim: { p: THREE.Vector3; nrm: THREE.Vector3 }[] = [];
    for (let j = 0; j <= NV; j++) rim.push(grid[j][0]);
    for (let i = 1; i <= NU; i++) rim.push(grid[NV][i]);
    for (let j = NV - 1; j >= 0; j--) rim.push(grid[j][NU]);
    const base = out.pos.length / 3;
    for (const q of rim)
      for (const off of [0.0015, -PLATE_T - 0.0015]) {
        const p = q.p.clone().addScaledVector(q.nrm, off);
        out.pos.push(p.x, p.y, p.z);
        out.col.push(...EDGE);
      }
    for (let i = 0; i < rim.length - 1; i++) {
      const a = base + i * 2;
      out.idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  return geometryOf(out);
}

/** Petali del corpo resistente visti da dentro: li deforma lo shader degli interni. */
export function innerPetals(w: Wound, frame: number) {
  return petals({ ...w, amp: 0, dish: 0 }, patchOf({ ...w, amp: 0, dish: 0 }, null, frame));
}
