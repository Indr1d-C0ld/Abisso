import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { applyWeathering, holeEdge, type Wound } from "@/render/hullMaterial";
import { useLook } from "@/render/look";
import { patchOf, type Patch, type SkinProbe } from "@/render/skinSurface";

/**
 * Ciò che resta attorno e dentro uno squarcio:
 *  - petali: la lamiera non sparisce, si apre in lembi attaccati al bordo (stesso contorno
 *    dello shader, `holeEdge`) che si arrotolano verso l'interno, perché il carico viene da
 *    fuori. Numero da src/sim/plate.ts (Wierzbicki 1999); lunghezza e arricciatura sono resa;
 *  - ordinate del fasciame esterno, passo 0,5 m (Portsmouth 1946, IXC: 500 mm), spezzate e
 *    piegate dove il foro è passato;
 *  - tubi e cavi del doppio fondo: resa.
 */
const CASING_FRAME = 0.5;
const PLATE_T = 0.016;

function rnd(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

type Mesh = { pos: number[]; col: number[]; idx: number[] };
const PAINT = [0.105, 0.115, 0.118];
const INNER = [0.17, 0.082, 0.042];
const EDGE = [0.5, 0.49, 0.46];

function geometryOf(m: Mesh) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(m.pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(m.col, 3));
  g.setIndex(m.idx);
  g.computeVertexNormals();
  return g;
}

function petals(w: Wound, patch: Patch): THREE.BufferGeometry {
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

/** Trave a L lungo una linea di punti: anima verso l'interno e ala. */
function beam(points: THREE.Vector3[], nIn: THREE.Vector3, web: number, flange: number): THREE.BufferGeometry | null {
  if (points.length < 2) return null;
  const out: Mesh = { pos: [], col: [], idx: [] };
  const prof: [number, number][] = [
    [0, -0.006],
    [web, -0.006],
    [web, flange],
    [web - 0.012, flange],
    [web - 0.012, 0.006],
    [0, 0.006],
  ];
  points.forEach((p) => {
    for (const [d, x] of prof) {
      out.pos.push(p.x + x, p.y + nIn.y * d, p.z + nIn.z * d);
      out.col.push(0.2, 0.105, 0.058);
    }
  });
  const m = prof.length;
  for (let i = 0; i < points.length - 1; i++)
    for (let j = 0; j < m; j++) {
      const a = i * m + j;
      const b = i * m + ((j + 1) % m);
      out.idx.push(a, a + m, b, b, a + m, b + m);
    }
  for (const e of [0, (points.length - 1) * m]) for (let j = 1; j < m - 1; j++) out.idx.push(e, e + j, e + j + 1);
  const g = geometryOf(out).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

/** Mezze misure dello scafo a una data x: la conca buia non deve sporgere dove è sottile. */
export type Envelope = (x: number) => { half: number; top: number; bottom: number };

function darkness(w: Wound, patch: Patch, within: Envelope): THREE.BufferGeometry {
  // Fondo buio: una conca dietro il foro, perché di traverso non si veda l'acqua dall'altra parte.
  const bowl: Mesh = { pos: [], col: [], idx: [] };
  const RB = w.hole * 1.08;
  for (let j = 0; j <= 8; j++)
    for (let i = 0; i <= 28; i++) {
      const r = RB * Math.sin(((j / 8) * Math.PI) / 2);
      const th = (i / 28) * Math.PI * 2;
      const p = patch.at(r * Math.cos(th), r * Math.sin(th), 0.10 + (0.9 + 0.9 * w.hole) * Math.sqrt(Math.max(0, 1 - (r / RB) ** 2)));
      const e = within(p.x);
      p.z = THREE.MathUtils.clamp(p.z, -e.half, e.half);
      p.y = THREE.MathUtils.clamp(p.y, e.bottom, e.top);
      bowl.pos.push(p.x, p.y, p.z);
      bowl.col.push(0.012, 0.012, 0.012);
      if (j < 8 && i < 28) {
        const a = j * 29 + i;
        bowl.idx.push(a, a + 29, a + 1, a + 1, a + 29, a + 30);
      }
    }
  return geometryOf(bowl);
}

function structure(w: Wound, patch: Patch): THREE.BufferGeometry[] {
  const list: THREE.BufferGeometry[] = [];
  const R = w.hole * 1.05;
  const phase = w.phase ?? 0;
  const first = Math.ceil((w.x - R) / CASING_FRAME);
  for (let f = first; f * CASING_FRAME <= w.x + R; f++) {
    const s = f * CASING_FRAME - w.x;
    const reach = Math.sqrt(Math.max(0, R * R - s * s)) + 0.12;
    // Dove il foro è più ampio l'ordinata è tranciata: due monconi piegati verso l'interno.
    const gap = Math.abs(s) < w.hole * 0.72 ? w.hole * (0.35 + 0.3 * rnd(f + phase)) : 0;
    for (const dir of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      const N = 14;
      for (let i = 0; i <= N; i++) {
        const t = dir * (reach + (gap * (0.8 + 0.4 * rnd(f * 3 + dir)) - reach) * (i / N));
        const near = gap > 0 ? Math.pow(1 - Math.min(1, (Math.abs(t) - gap) / Math.max(0.2, reach - gap)), 2.2) : 0;
        const p = patch.at(s, t, PLATE_T + 0.004 + near * w.hole * (0.35 + 0.35 * rnd(f * 5 + dir + phase)));
        p.x += near * (rnd(f * 7 + dir) - 0.5) * w.hole * 0.5;
        pts.push(p);
      }
      const b = beam(pts, patch.nIn, 0.1, 0.055);
      if (b) list.push(b);
    }
  }
  // Tubi e cavi: attraversano il vuoto fra fasciame e corpo resistente, alcuni tranciati.
  const count = 5;
  for (let i = 0; i < count; i++) {
    const a = rnd(i * 11 + phase);
    const t0 = (a - 0.5) * 1.7 * w.hole;
    const deep = 0.22 + 0.4 * rnd(i * 17 + phase);
    const cable = i >= 3;
    const cutAt = rnd(i * 5 + phase) > 0.45 ? 0.35 + 0.3 * rnd(i) : 1;
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 8; j++) {
      const q = (j / 8) * cutAt;
      const s = (q * 2 - 1) * (R + 0.5);
      const loose = cutAt < 1 ? Math.pow(j / 8, 3) : 0;
      const p = patch.at(s, t0 + 0.08 * Math.sin(j * 1.3 + i), deep + 0.05 * Math.sin(j + i * 2) - loose * 0.12);
      p.y -= loose * (cable ? 0.55 : 0.18) * w.hole;
      pts.push(p);
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, cable ? 0.011 : 0.032 + 0.018 * a, cable ? 6 : 10).toNonIndexed();
    const c = cable ? [0.02, 0.02, 0.02] : i % 2 ? [0.3, 0.16, 0.075] : [0.14, 0.145, 0.14];
    const col = new Float32Array(tube.getAttribute("position").count * 3);
    for (let v = 0; v < col.length; v += 3) col.set(c, v);
    tube.setAttribute("color", new THREE.BufferAttribute(col, 3));
    tube.deleteAttribute("uv");
    list.push(tube);
  }
  return list;
}

export function Wreckage({ wounds, planes, probe, frame, within }: { within: Envelope; wounds: Wound[]; planes: THREE.Plane[]; probe: SkinProbe | null; frame: number }) {
  const look = useLook();
  const geos = useMemo(() => {
    const torn = wounds.filter((w) => w.hole > 0.2);
    if (!torn.length) return null;
    const patches = torn.map((w) => patchOf(w, probe, frame));
    const inner = torn.flatMap((w, i) => structure(w, patches[i]));
    const p = mergeGeometries(torn.map((w, i) => petals(w, patches[i])));
    const s = mergeGeometries(inner);
    inner.forEach((g) => g.dispose());
    return { petals: p, structure: s, dark: mergeGeometries(torn.map((w, i) => darkness(w, patches[i], within))) };
  }, [wounds, probe, frame, within]);
  const mats = useMemo(() => {
    const make = (o: THREE.MeshStandardMaterialParameters, w: { scale: number; rust: number }) =>
      applyWeathering(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }), look, w);
    return { petals: make({ metalness: 0.55, roughness: 0.5 }, { scale: 2.2, rust: 0.8 }), structure: make({ metalness: 0.4, roughness: 0.7 }, { scale: 2.5, rust: 1 }) };
  }, [look]);
  useEffect(() => {
    mats.petals.clippingPlanes = planes;
    mats.structure.clippingPlanes = planes;
  }, [mats, planes]);
  useEffect(
    () => () => {
      geos?.petals.dispose();
      geos?.structure.dispose();
      geos?.dark.dispose();
    },
    [geos],
  );
  useEffect(
    () => () => {
      mats.petals.dispose();
      mats.structure.dispose();
    },
    [mats],
  );
  if (!geos) return null;
  return (
    <group>
      <mesh geometry={geos.dark}>
        <meshBasicMaterial color="#030505" side={THREE.DoubleSide} clippingPlanes={planes} fog={false} />
      </mesh>
      <mesh geometry={geos.petals} material={mats.petals} castShadow receiveShadow />
      <mesh geometry={geos.structure} material={mats.structure} castShadow receiveShadow />
    </group>
  );
}
