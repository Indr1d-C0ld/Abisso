import * as THREE from "three";
import { boatById } from "@/data/boats";
import { severityAtPoint, type ChargeResult } from "@/sim/model";
import { outerPoint, stationRadii } from "@/sim/shape";

/** Scafo di calcolo: fasciame e corpo resistente parametrici, piegati e forati dal danno. */

export function buildOuter(boatId: string) {
  const boat = boatById(boatId);
  const rings = 84;
  const segs = 40;
  const row = segs + 1;
  const pos = new Float32Array((rings + 1) * row * 3);
  const uv = new Float32Array((rings + 1) * row * 2);
  const idx: number[] = [];
  let p = 0;
  let u = 0;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const v = outerPoint(boat, t, a);
      pos[p++] = v.x;
      pos[p++] = v.y;
      pos[p++] = v.z;
      uv[u++] = j / segs;
      uv[u++] = t;
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  geo.setAttribute("rest", new THREE.BufferAttribute(Float32Array.from(pos), 3));
  geo.userData.baseIndex = idx.slice();
  return geo;
}

export function buildPh(boatId: string) {
  const boat = boatById(boatId);
  const rings = 56;
  const segs = 28;
  const row = segs + 1;
  const t0 = 0.5 - boat.phLength / boat.loa / 2;
  const t1 = 0.5 + boat.phLength / boat.loa / 2;
  const pos = new Float32Array((rings + 1) * row * 3);
  const idx: number[] = [];
  let p = 0;
  for (let i = 0; i <= rings; i++) {
    const s = stationRadii(boat, t0 + ((t1 - t0) * i) / rings);
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const r = Math.max(0.05, s.phr);
      pos[p++] = s.x;
      pos[p++] = Math.cos(a) * r;
      pos[p++] = Math.sin(a) * r;
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * row + j;
      idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  geo.setAttribute("rest", new THREE.BufferAttribute(Float32Array.from(pos), 3));
  geo.userData.baseIndex = idx.slice();
  return geo;
}

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function damageTint(sev: number): [number, number, number] {
  if (sev < 0.1) return [1, 1, 1];
  if (sev < 0.28) {
    const u = (sev - 0.1) / 0.18;
    return [1, mix(1, 0.82, u), mix(1, 0.28, u)];
  }
  if (sev < 0.55) {
    const u = (sev - 0.28) / 0.27;
    return [1, mix(0.82, 0.42, u), mix(0.28, 0.1, u)];
  }
  if (sev < 0.85) {
    const u = (sev - 0.55) / 0.3;
    return [1, mix(0.42, 0.16, u), mix(0.1, 0.08, u)];
  }
  const u = Math.min(1, (sev - 0.85) / 0.15);
  return [mix(1, 0.2, u), mix(0.16, 0.04, u), mix(0.08, 0.03, u)];
}

export type Wound = {
  chargeId: string;
  dish?: number;
  petals?: number;
  phase?: number;
  x: number;
  y: number;
  z: number;
  hole: number;
  /** Verso fuori scafo, per i pezzi staccati. */
  ox: number;
  oy: number;
  oz: number;
  dentR: number;
  amp: number;
  inx: number;
  iny: number;
  inz: number;
};

function ampOf(sev: number, mechanical: boolean) {
  let a = 0;
  if (sev >= 0.85) a = 0.72;
  else if (sev >= 0.55) a = 0.38 + (sev - 0.55) * 0.9;
  else if (sev >= 0.28) a = 0.16 + (sev - 0.28) * 0.7;
  else if (sev >= 0.1) a = (sev - 0.1) * 0.6;
  if (mechanical) a *= 0.35;
  return a;
}

/** Piega la lamiera e, sopra la soglia di rottura, toglie i triangoli dello squarcio. Il colore resta l’indice. */
function stamp(geo: THREE.BufferGeometry, charges: ChargeResult[], layer: "outer" | "ph") {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const rest = geo.getAttribute("rest") as THREE.BufferAttribute;
  const col = geo.getAttribute("color") as THREE.BufferAttribute;
  const base = geo.userData.baseIndex as number[];
  const wounds: Wound[] = [];
  for (const c of charges) {
    if (c.yield === "none") continue;
    let best = Infinity;
    let bx = 0;
    let by = 0;
    let bz = 0;
    for (let i = 0; i < rest.count; i++) {
      const d = Math.hypot(rest.getX(i) - c.x, rest.getY(i) - c.y, rest.getZ(i) - c.z);
      if (d < best) {
        best = d;
        bx = rest.getX(i);
        by = rest.getY(i);
        bz = rest.getZ(i);
      }
    }
    const sev = severityAtPoint([c], bx, by, bz, layer);
    if (sev < 0.1) continue;
    const hole =
      c.yield === "full" && sev >= 0.85
        ? Math.min(layer === "outer" ? 1.75 : 0.95, Math.max(layer === "outer" ? 0.42 : 0.24, c.rSplit * (layer === "outer" ? 0.2 : 0.13)))
        : 0;
    const dentR = Math.min(layer === "outer" ? 6.5 : 3.4, Math.max(hole * 2.4, 1.1, c.rSplit * (layer === "outer" ? 0.5 : 0.36)));
    const il = Math.hypot(by, bz) || 1;
    const inx = 0;
    const iny = -by / il;
    const inz = -bz / il;
    wounds.push({
      chargeId: c.id,
      x: bx,
      y: by,
      z: bz,
      hole,
      ox: -inx,
      oy: -iny,
      oz: -inz,
      dentR,
      amp: ampOf(sev, c.yield === "mechanical"),
      inx,
      iny,
      inz,
    });
  }
  for (let i = 0; i < rest.count; i++) {
    const x = rest.getX(i);
    const y = rest.getY(i);
    const z = rest.getZ(i);
    let nx = x;
    let ny = y;
    let nz = z;
    for (const w of wounds) {
      const d = Math.hypot(x - w.x, y - w.y, z - w.z);
      if (d >= w.dentR) continue;
      const u = 1 - d / w.dentR;
      nx += w.inx * w.amp * u * u;
      ny += w.iny * w.amp * u * u;
      nz += w.inz * w.amp * u * u;
      if (w.hole > 0 && d > w.hole && d < w.hole * 1.5) {
        const lip = Math.max(0, 1 - Math.abs(d - w.hole * 1.2) / (w.hole * 0.35)) * 0.18;
        nx -= w.inx * lip;
        ny -= w.iny * lip;
        nz -= w.inz * lip;
      }
    }
    pos.setXYZ(i, nx, ny, nz);
    const sev = severityAtPoint(charges, x, y, z, layer);
    const [r, g, b] = damageTint(sev);
    col.setXYZ(i, r, g, b);
  }
  const next: number[] = [];
  for (let t = 0; t < base.length; t += 3) {
    const ia = base[t];
    const ib = base[t + 1];
    const ic = base[t + 2];
    const cx = (rest.getX(ia) + rest.getX(ib) + rest.getX(ic)) / 3;
    const cy = (rest.getY(ia) + rest.getY(ib) + rest.getY(ic)) / 3;
    const cz = (rest.getZ(ia) + rest.getZ(ib) + rest.getZ(ic)) / 3;
    let open = false;
    for (const w of wounds) {
      if (w.hole > 0 && Math.hypot(cx - w.x, cy - w.y, cz - w.z) < w.hole) {
        open = true;
        break;
      }
    }
    if (!open) next.push(ia, ib, ic);
  }
  geo.setIndex(next);
  pos.needsUpdate = true;
  col.needsUpdate = true;
  geo.computeVertexNormals();
  geo.userData.wounds = wounds;
  return wounds;
}

export function paint(geo: THREE.BufferGeometry, charges: ChargeResult[], layer: "outer" | "ph") {
  return stamp(geo, charges, layer);
}

export function plateTexture(mode: "controllo" | "atlantico") {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const g = canvas.getContext("2d");
  if (!g) return null;
  const light = mode === "controllo";
  const base: [number, number, number] = light ? [196, 204, 184] : [92, 102, 94];
  const boot: [number, number, number] = light ? [122, 132, 116] : [48, 54, 50];
  const seam: [number, number, number] = light ? [78, 86, 74] : [28, 32, 30];
  const slot: [number, number, number] = light ? [36, 40, 36] : [16, 18, 16];
  const img = g.createImageData(1024, 512);
  const data = img.data;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 1024; x++) {
      const a = (x / 1024) * Math.PI * 2;
      const cy = Math.cos(a);
      const i = (y * 1024 + x) * 4;
      let r = base[0];
      let gv = base[1];
      let b = base[2];
      if (cy < 0.08) {
        const u = Math.min(1, (0.08 - cy) / 0.95);
        r = mix(r, boot[0], u);
        gv = mix(gv, boot[1], u);
        b = mix(b, boot[2], u);
      }
      const frame = y % 64 < 3;
      const strake = x % 128 < 2;
      if (frame || strake) {
        r = seam[0];
        gv = seam[1];
        b = seam[2];
      }
      const shoulder = cy > 0.42 && cy < 0.78;
      if (shoulder && y % 40 > 6 && y % 40 < 16 && !frame) {
        r = slot[0];
        gv = slot[1];
        b = slot[2];
      }
      data[i] = r;
      data[i + 1] = gv;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function clampT(x: number, loa: number) {
  return Math.min(1, Math.max(0, x / loa + 0.5));
}
