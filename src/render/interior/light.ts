import type { Geometry, V3 } from "@/render/interior/mesher";
import { MAT } from "@/render/interior/mesher";
import type { LampSpec } from "@/render/interior/kit";

/**
 * Luce dei locali, calcolata una volta per locale su una griglia. Ogni voxel tiene, per ciascuno
 * dei due gruppi di lampade, il vettore della luce diretta (con le ombre degli arredi) e la luce
 * diffusa; un terzo volume dice quanto è chiuso il punto. Lo shader (interiorMaterial.ts) legge
 * tre valori invece di sommare le lampade una per una.
 *
 * Le lampade hanno potenza relativa: è resa, non fotometria.
 */
export type LightVolume = {
  min: V3;
  size: V3;
  dims: [number, number, number];
  /** RGBA in mezza precisione: xyz luce diretta, w luce diffusa. */
  a: Uint16Array;
  b: Uint16Array;
  /** Apertura, 0 chiuso – 255 aperto. */
  open: Uint8Array;
};

const VOXEL = 0.14;

const f32 = new Float32Array(1);
const i32 = new Int32Array(f32.buffer);
/** Da float a mezza precisione; valori fra −60000 e 60000. */
export function half(v: number) {
  f32[0] = v;
  const x = i32[0];
  const s = (x >> 16) & 0x8000;
  const e = ((x >> 23) & 0xff) - 112;
  if (e <= 0) return s;
  if (e >= 31) return s | 0x7bff;
  return s | (e << 10) | ((x >> 13) & 0x3ff);
}

export function bakeLight(g: Geometry, lamps: LampSpec[], inside: (x: number, y: number, z: number) => boolean, box: { min: V3; max: V3 }): LightVolume {
  const min = box.min;
  const dims = [0, 1, 2].map((i) => Math.max(4, Math.ceil((box.max[i] - min[i]) / VOXEL))) as [number, number, number];
  const [nx, ny, nz] = dims;
  const size: V3 = [nx * VOXEL, ny * VOXEL, nz * VOXEL];
  const N = nx * ny * nz;
  const id = (i: number, j: number, k: number) => (k * ny + j) * nx + i;

  // Quanta superficie cade in ogni voxel.
  const area = new Float32Array(N);
  const P = g.position, I = g.index;
  const cell = VOXEL * VOXEL;
  for (let t = 0; t < I.length; t += 3) {
    const m = g.mat[I[t] * 4];
    if (m === MAT.shell || m === MAT.woodShell || m === MAT.lamp || m === MAT.cut) continue;
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const S = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    const n = Math.min(400, Math.max(1, Math.ceil((S / cell) * 3)));
    for (let q = 0; q < n; q++) {
      // Successione a bassa discrepanza sul triangolo.
      let r1 = (0.5 + q * 0.7548776662) % 1, r2 = (0.5 + q * 0.5698402909) % 1;
      if (r1 + r2 > 1) {
        r1 = 1 - r1;
        r2 = 1 - r2;
      }
      const i = Math.floor((P[a] + ux * r1 + vx * r2 - min[0]) / VOXEL);
      const j = Math.floor((P[a + 1] + uy * r1 + vy * r2 - min[1]) / VOXEL);
      const k = Math.floor((P[a + 2] + uz * r1 + vz * r2 - min[2]) / VOXEL);
      if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) area[id(i, j, k)] += S / n;
    }
  }
  const op = new Float32Array(N);
  const out = new Uint8Array(N);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const n = id(i, j, k);
    op[n] = 1 - Math.exp((-0.42 * area[n]) / cell);
    if (!inside(min[0] + (i + 0.5) * VOXEL, min[1] + (j + 0.5) * VOXEL, min[2] + (k + 0.5) * VOXEL)) out[n] = 1;
  }

  const blur = (src: Float32Array, r: number) => {
    let a = src;
    for (const [n, step, m1, s1, m2, s2] of [[nx, 1, ny, nx, nz, nx * ny], [ny, nx, nx, 1, nz, nx * ny], [nz, nx * ny, nx, 1, ny, nx]] as const) {
      const b = new Float32Array(N);
      for (let p = 0; p < m1; p++) for (let q = 0; q < m2; q++) {
        const base = p * s1 + q * s2;
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += a[base + Math.min(n - 1, Math.max(0, i)) * step];
        for (let i = 0; i < n; i++) {
          b[base + i * step] = sum / (2 * r + 1);
          sum += a[base + Math.min(n - 1, i + r + 1) * step] - a[base + Math.max(0, i - r) * step];
        }
      }
      a = b;
    }
    return a;
  };

  const closed = blur(op, 2);
  const open = new Uint8Array(N);
  for (let n = 0; n < N; n++) open[n] = Math.round(255 * Math.max(0, Math.min(1, 1.08 - closed[n] * 1.55)));

  const bake = (group: 1 | 2) => {
    const D = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
    const S = new Float32Array(N);
    for (const l of lamps) {
      if (l.group !== group) continue;
      const lx = (l.p[0] - min[0]) / VOXEL, ly = (l.p[1] - min[1]) / VOXEL, lz = (l.p[2] - min[2]) / VOXEL;
      const reach = 6.5 / VOXEL;
      const i0 = Math.max(0, Math.floor(lx - reach)), i1 = Math.min(nx - 1, Math.ceil(lx + reach));
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = i0; i <= i1; i++) {
        const n = id(i, j, k);
        if (out[n]) continue;
        const dx = lx - i - 0.5, dy = ly - j - 0.5, dz = lz - k - 0.5;
        const d = Math.hypot(dx, dy, dz);
        if (d > reach) continue;
        const m = d * VOXEL;
        const fall = 1 - (d / reach) ** 4;
        let w = ((l.power * 0.62) / (m * m + 0.12)) * fall * fall;
        if (w < 0.004) continue;
        // Ombra: si attraversano i voxel fino a un palmo dalla lampada.
        const steps = Math.floor(d - 1.6);
        const sx = dx / d, sy = dy / d, sz = dz / d;
        let px = i + 0.5 + sx * 1.1, py = j + 0.5 + sy * 1.1, pz = k + 0.5 + sz * 1.1;
        let see = 1;
        for (let q = 1; q < steps; q++) {
          see *= 1 - op[id(px | 0, py | 0, pz | 0)] * 0.92;
          if (see < 0.02) break;
          px += sx;
          py += sy;
          pz += sz;
        }
        w *= see;
        D[0][n] += sx * w;
        D[1][n] += sy * w;
        D[2][n] += sz * w;
        S[n] += w;
      }
    }
    // Rimbalzo: la luce raccolta attorno, meno dove il punto è chiuso.
    const near = blur(S, 3);
    const far = blur(near, 6);
    const amb = new Float32Array(N);
    for (let n = 0; n < N; n++) {
      const L = Math.hypot(D[0][n], D[1][n], D[2][n]);
      amb[n] = (near[n] * 0.26 + far[n] * 0.42 + 0.012) * (0.25 + (0.75 * open[n]) / 255) + 0.28 * Math.max(0, S[n] - L);
    }
    // I voxel pieni o fuori dallo scafo prendono la media dei vicini liberi: niente bordi neri.
    const ch = [D[0], D[1], D[2], amb];
    for (let pass = 0; pass < 3; pass++) {
      const free = (n: number) => (out[n] ? 0 : 1 - op[n] * 0.9);
      const next = ch.map((c) => Float32Array.from(c));
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const n = id(i, j, k);
        if (free(n) > 0.55) continue;
        let w = 0;
        const acc = [0, 0, 0, 0];
        for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
          const u = i + a, v = j + b, z = k + c;
          if (u < 0 || v < 0 || z < 0 || u >= nx || v >= ny || z >= nz) continue;
          const q = id(u, v, z);
          const f = pass ? 0.05 + free(q) : free(q);
          w += f;
          for (let e = 0; e < 4; e++) acc[e] += ch[e][q] * f;
        }
        if (w < 0.05) continue;
        const own = free(n);
        for (let e = 0; e < 4; e++) next[e][n] = (acc[e] / w) * (1 - own) + ch[e][n] * own;
      }
      for (let e = 0; e < 4; e++) ch[e] = next[e] as Float32Array<ArrayBuffer>;
    }
    const tex = new Uint16Array(N * 4);
    for (let n = 0; n < N; n++) for (let e = 0; e < 4; e++) tex[n * 4 + e] = half(ch[e][n]);
    return tex;
  };
  return { min, size, dims, a: bake(1), b: bake(2), open };
}
