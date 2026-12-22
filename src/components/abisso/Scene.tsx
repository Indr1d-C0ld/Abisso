import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import type { ChargeResult, HullProbe, Level, SimResult } from "@/sim/model";
import { severityAtPoint } from "@/sim/model";
import { outerPoint, stationRadii, towerBox } from "@/sim/shape";
import { OrbitControls, useProgress } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Flooding } from "@/render/effects/Flooding";
import { Debris } from "@/render/effects/Debris";
import { Environment } from "@/render/environment";
import { createLook, LookContext, useLook } from "@/render/look";
import { visualTime } from "@/render/clock";
import { swellHeight } from "@/render/water/sea";
import { HullConsequences } from "@/render/effects/Consequences";
import { oilSpread } from "@/render/effects/oil";
import { crushAt, hydroAt } from "@/sim/hydrostatics";
import { bulkheadLoads, bulkheadsOf } from "@/sim/bulkheads";
import { Component, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { BoatModel } from "@/components/abisso/BoatModel";
import { boatModelFor } from "@/components/abisso/boatModels";
import { applyBreachMask, applyDamageTime, createDamageUniforms, updateDamageUniforms } from "@/render/hullMaterial";
import { Charges, Jets, ShockFronts, SurfaceDome } from "@/render/effects/Reconstruction";
import { BubbleCloud, ChargeTrails, Flash, GasBubbles } from "@/render/effects/Burst";
import { whipAt } from "@/render/effects/whip";
import { Wreckage } from "@/render/effects/Wreckage";
import { skinProbe, type SkinProbe } from "@/render/skinSurface";
import { FRAME_SPACING, petalCount, plateResponse } from "@/sim/plate";
import { responseReport, type ResponseReport } from "@/sim/response";
import { arrivalFn } from "@/render/effects/arrival";
import { usePlayer } from "@/render/player";
import { buildTimeline, displayToReal, samePhase, type Timeline } from "@/sim/timeline";
import { Atlantic } from "@/render/water/Atlantic";
import { PostFX } from "@/render/PostFX";

function buildOuter(boatId: string) {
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

function buildPh(boatId: string) {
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

type Wound = {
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

function paint(geo: THREE.BufferGeometry, charges: ChargeResult[], layer: "outer" | "ph") {
  return stamp(geo, charges, layer);
}

function plateTexture(mode: "controllo" | "atlantico") {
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

function pose(cam: string, loa: number): [number, number, number] {
  const L = Math.max(32, loa);
  const table: Record<string, [number, number, number]> = {
    quarter: [L * 0.78, L * 0.34, L * 1.08],
    beam: [0, L * 0.16, L * 1.75],
    bow: [L * 1.35, L * 0.22, L * 0.42],
    stern: [-L * 1.35, L * 0.24, L * 0.48],
    top: [L * 0.05, L * 1.9, L * 0.62],
    keel: [L * 0.4, -L * 0.7, L * 0.9],
  };
  return table[cam] ?? table.quarter;
}

/** `?occhio=x,y,z,tx,ty,tz` mette la camera in un punto preciso (scatti di verifica). */
const EYE = (() => {
  const v = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("occhio");
  const n = v?.split(",").map(Number) ?? [];
  return n.length === 6 && n.every(Number.isFinite) ? n : null;
})();

type Focus = { x: number; y: number; z: number; n: number } | null;

/**
 * Camera: le pose preimpostate e il "doppio clic per avvicinarsi" sono transizioni
 * morbide (~0,8 s); finita la transizione i controlli tornano liberi.
 */
function CameraRig({ cam, loa, focus }: { cam: string; loa: number; focus: Focus }) {
  const camera = useThree((s) => s.camera);
  const get = useThree((s) => s.get);
  const anim = useRef<{ fromP: THREE.Vector3; fromT: THREE.Vector3; toP: THREE.Vector3; toT: THREE.Vector3; t: number } | null>(null);
  const first = useRef(true);
  const start = (toP: THREE.Vector3, toT: THREE.Vector3) => {
    const controls = get().controls as { target: THREE.Vector3 } | null;
    anim.current = {
      fromP: camera.position.clone(),
      fromT: controls ? controls.target.clone() : new THREE.Vector3(0, 0.4, 0),
      toP,
      toT,
      t: 0,
    };
  };
  useLayoutEffect(() => {
    const p = pose(cam, loa);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 46;
      camera.near = 0.2;
      camera.far = 900;
      camera.updateProjectionMatrix();
    }
    const toP = EYE ? new THREE.Vector3(EYE[0], EYE[1], EYE[2]) : new THREE.Vector3(p[0], p[1], p[2]);
    const toT = EYE ? new THREE.Vector3(EYE[3], EYE[4], EYE[5]) : new THREE.Vector3(0, 0.4, 0);
    if (first.current) {
      // Primo fotogramma: niente animazione dal punto di partenza del Canvas.
      first.current = false;
      camera.position.copy(toP);
      camera.lookAt(toT);
      anim.current = { fromP: toP.clone(), fromT: toT.clone(), toP, toT, t: 0.999 };
      return;
    }
    start(toP, toT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cam, loa]);
  useLayoutEffect(() => {
    if (!focus) return;
    const target = new THREE.Vector3(focus.x, focus.y, focus.z);
    // Ci si porta a ~11 m dal punto, dal lato da cui lo si guardava.
    const dir = camera.position.clone().sub(target).normalize();
    start(target.clone().add(dir.multiplyScalar(11)), target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);
  useFrame((_, dt) => {
    const a = anim.current;
    if (!a) return;
    a.t = Math.min(1, a.t + dt / 0.8);
    const k = a.t < 0.5 ? 4 * a.t * a.t * a.t : 1 - Math.pow(-2 * a.t + 2, 3) / 2;
    camera.position.lerpVectors(a.fromP, a.toP, k);
    const target = new THREE.Vector3().lerpVectors(a.fromT, a.toT, k);
    const controls = get().controls as { target: THREE.Vector3; update: () => void } | null;
    if (controls) {
      controls.target.copy(target);
      controls.update();
    } else camera.lookAt(target);
    if (a.t >= 1) anim.current = null;
  });
  return null;
}

function contactOnPh(boatId: string, x: number, y: number, z: number) {
  const boat = boatById(boatId);
  let best = Infinity;
  let px = x;
  let py = 0;
  let pz = 0;
  for (let i = 0; i <= 28; i++) {
    const s = stationRadii(boat, i / 28);
    const r = Math.max(0.15, s.phr);
    const L = Math.hypot(y, z) || 1;
    const hy = (y / L) * r;
    const hz = (z / L) * r;
    const d = Math.hypot(x - s.x, y - hy, z - hz);
    if (d < best) {
      best = d;
      px = s.x;
      py = hy;
      pz = hz;
    }
  }
  return [px, py, pz] as const;
}

function levelColor(level: Level) {
  if (level === "rottura") return "#2a1814";
  if (level === "allagamento") return "#b5523a";
  if (level === "falle") return "#d4783a";
  if (level === "scossa") return "#c6a15a";
  return "#7d877c";
}

const BULKHEAD_COLOR: Record<string, string> = { scarica: "#c6a15a", carica: "#d4783a", oltre: "#7a1f16", ignota: "#7f8fa6" };

function InteriorFit({ boatId, result, planes, timeline }: { boatId: string; result: SimResult; planes: THREE.Plane[]; timeline: Timeline }) {
  const boat = boatById(boatId);
  const steel = { metalness: 0.35, roughness: 0.5, clippingPlanes: planes };
  // Paratie: colore dal carico che portano in quell'istante (src/sim/bulkheads.ts).
  const bulkheads = useMemo(() => bulkheadsOf(boat, result), [boat, result]);
  const discs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const tReal = displayToReal(timeline, usePlayer.getState().t);
    const h = hydroAt(timeline.hydro, tReal);
    const loads = bulkheadLoads(bulkheads, result, Math.min(tReal - timeline.hydro.t0, timeline.hydro.span), h.depth);
    loads.forEach((l, i) => {
      const m = discs.current[i];
      if (m) (m.material as THREE.MeshStandardMaterial).color.set(BULKHEAD_COLOR[l.state]);
    });
  });
  return (
    <group>
      {result.compartments.map((c, ci) => {
        const mid = (c.x0 + c.x1) / 2;
        const len = Math.max(0.4, c.x1 - c.x0);
        const s = stationRadii(boat, clampT(mid, boat.loa));
        const phr = Math.max(0.35, s.phr || boat.phDiameter / 2);
        const color = levelColor(c.level);
        const tubes = c.systems.some((s) => s.includes("tub"));
        const plant = c.id === "diesel" || c.id === "elettrici";
        const battery = c.id.startsWith("batt");
        const mines = c.id.startsWith("mine");
        return (
          <group key={c.id}>
            <mesh
              position={[c.x0, 0, 0]}
              rotation={[0, 0, Math.PI / 2]}
              ref={(m) => {
                if (ci > 0) discs.current[ci - 1] = m;
              }}
            >
              {/* Le paratie resistenti alla pressione sono disegnate più spesse. */}
              <cylinderGeometry args={[phr * 0.96, phr * 0.96, ci > 0 && bulkheads[ci - 1]?.pressure ? 0.2 : 0.08, 28]} />
              <meshStandardMaterial color="#c6a15a" {...steel} />
            </mesh>
            {c.id === result.compartments[result.compartments.length - 1]?.id && (
              <mesh position={[c.x1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[phr * 0.9, phr * 0.9, 0.08, 28]} />
                <meshStandardMaterial color="#c6a15a" {...steel} />
              </mesh>
            )}
            {plant &&
              [-0.28, 0.28].map((z) => (
                <mesh key={z} position={[mid, -phr * 0.15, z * phr]}>
                  <boxGeometry args={[len * 0.62, phr * 0.38, phr * 0.32]} />
                  <meshStandardMaterial color={color} {...steel} />
                </mesh>
              ))}
            {battery && (
              <mesh position={[mid, -phr * 0.48, 0]}>
                <boxGeometry args={[len * 0.8, phr * 0.28, phr * 1.15]} />
                <meshStandardMaterial color={color} {...steel} />
              </mesh>
            )}
            {tubes &&
              [-0.34, 0.34].map((z) => (
                <mesh key={z} position={[mid, phr * 0.05, z * phr]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.16, 0.16, len * 0.78, 10]} />
                  <meshStandardMaterial color={color} {...steel} />
                </mesh>
              ))}
            {c.id === "centrale" && (
              <mesh position={[mid, phr * 0.35, 0]}>
                <cylinderGeometry args={[0.12, 0.12, phr * 0.9, 10]} />
                <meshStandardMaterial color={color} {...steel} />
              </mesh>
            )}
            {mines &&
              [-0.4, 0, 0.4].map((z) => (
                <mesh key={z} position={[mid, s.deck * 0.35, z * Math.min(1.2, phr)]}>
                  <cylinderGeometry args={[0.28, 0.28, phr * 1.15, 12]} />
                  <meshStandardMaterial color={color} {...steel} />
                </mesh>
              ))}
          </group>
        );
      })}
    </group>
  );
}

function Hull({
  boatId,
  era,
  finish,
  result,
  xray,
  cut,
  interior,
  skin,
  afloat,
  timeline,
  report,
  onHit,
  onFocus,
  children,
}: {
  boatId: string;
  era: SimInput["era"];
  finish: "controllo" | "atlantico";
  result: SimResult;
  xray: boolean;
  cut: boolean;
  interior: boolean;
  /** Rivestimento Thrixel al posto del fasciame parametrico (che resta per il clic). */
  skin: boolean;
  /** Con il mare acceso lo scafo emerso segue le onde lunghe. */
  afloat: boolean;
  onHit: (x: number, y: number, z: number) => void;
  /** Doppio clic: la camera si avvicina al punto. */
  onFocus: (x: number, y: number, z: number) => void;
  timeline: Timeline;
  report: ResponseReport;
  children?: ReactNode;
}) {
  const outer = useMemo(() => buildOuter(boatId), [boatId]);
  const intact = useMemo(() => buildOuter(boatId), [boatId]);
  const ph = useMemo(() => buildPh(boatId), [boatId]);
  const plate = useMemo(() => plateTexture(finish), [finish]);
  const damage = useMemo(() => createDamageUniforms(), []);
  const [wounds, setWounds] = useState<Wound[]>([]);
  useEffect(() => {
    return () => {
      outer.dispose();
      intact.dispose();
      ph.dispose();
      plate?.dispose();
    };
  }, [outer, intact, ph, plate]);
  useLayoutEffect(() => {
    const boatNow = boatById(boatId);
    const plates = new Map(result.charges.filter((c) => c.yield === "full").map((c) => [c.id, plateResponse(boatNow, c)]));
    // Ogni ferita riceve la freccia fra le ordinate della sua carica (Nurick–Martin, al vero,
    // limitata a 0,4 m oltre il campo delle prove) e, se è uno squarcio, i suoi petali.
    const w = paint(outer, result.charges, "outer").map((x, i) => ({
      ...x,
      dish: Math.min(0.4, plates.get(x.chargeId)?.deflectionM ?? 0),
      petals: x.hole > 0 ? petalCount(`${x.chargeId}-${i}`) : 0,
      phase: (i * 2.399963) % (2 * Math.PI),
    }));
    paint(ph, result.charges, "ph");
    setWounds(w);
    updateDamageUniforms(damage, result.charges, w, finish);
    damage.uFrameS.value = FRAME_SPACING[boatNow.family].m;
  }, [outer, ph, result, damage, finish, boatId]);
  const clip = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.05)], []);
  const none = useMemo<THREE.Plane[]>(() => [], []);
  const planes = cut ? clip : none;
  const boat = boatById(boatId);
  const ghost = xray || interior;
  const open = wounds.some((w) => w.hole > 0);
  const modelUrl = boatModelFor(boat.family, era).url;
  const [readyUrl, setReadyUrl] = useState<string | null>(null);
  const [skinObj, setSkinObj] = useState<THREE.Object3D | null>(null);
  const onReady = useCallback(
    (o: THREE.Object3D) => {
      setReadyUrl(modelUrl);
      setSkinObj(o);
    },
    [modelUrl],
  );
  const wantSkin = skin && !ghost;
  // Il fasciame parametrico si nasconde solo quando il modello è davvero caricato.
  const showSkin = wantSkin && readyUrl === modelUrl;
  const pose = useRef<THREE.Group>(null);
  const look = useLook();
  const probeSkin = useMemo(() => {
    if (!showSkin || !skinObj) return null;
    const inv = pose.current ? pose.current.matrixWorld.clone().invert() : new THREE.Matrix4();
    return skinProbe(skinObj, inv);
  }, [showSkin, skinObj]);
  const petalWounds = useMemo(() => onSkin(wounds, probeSkin), [wounds, probeSkin]);
  // Il modello 3D ha la prua più alta (cavallino) ed è allineato sull'altezza massima: a mezza
  // nave il suo ponte resta più basso di quello di calcolo, e a galla finirebbe sott'acqua.
  const sheer = useMemo(() => {
    if (!probeSkin) return 0;
    const down = new THREE.Vector3(0, -1, 0);
    const tops = [-0.22, -0.16, 0.2, 0.26].flatMap((t) => probeSkin(new THREE.Vector3(t * boat.loa, 12, 0.9), down, 14)?.y ?? []);
    if (!tops.length) return 0;
    return THREE.MathUtils.clamp(stationRadii(boat, 0.5).deck - Math.min(...tops), 0, 1.2);
  }, [probeSkin, boat]);
  const phBreach = useMemo(
    () =>
      applyBreachMask(
        new THREE.MeshStandardMaterial({ color: "#c5ccc6", vertexColors: true, metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }),
        damage,
        look,
      ),
    [damage, look],
  );
  useEffect(() => () => phBreach.dispose(), [phBreach]);
  // Il danno compare quando l'onda di ciascuna carica arriva sul Druckkörper.
  const arrival = useMemo(() => arrivalFn(timeline), [timeline]);
  const shards = useRef<THREE.Group>(null);
  useFrame(() => {
    const tReal = displayToReal(timeline, usePlayer.getState().t);
    applyDamageTime(damage, arrival);
    damage.uLoa.value = boatById(boatId).loa;
    damage.uWhip.value = whipAt(report, timeline, tReal);
    damage.uCrush.value = crushAt(timeline.hydro, tReal);
    if (shards.current) shards.current.visible = wounds.some((w) => arrival(w.chargeId) > 0.5);
    // Assetto da acqua imbarcata (Fase 4): il gruppo ruota, lo shader del danno lavora
    // nel riferimento del battello e riapplica la posa.
    const g = pose.current;
    if (g) {
      const h = hydroAt(timeline.hydro, tReal);
      // A galla: sussulto e beccheggio dal mare lungo, smorzati (resa).
      const k = afloat ? 1 - THREE.MathUtils.smoothstep(h.depth, 2.6, 6) : 0;
      const time = visualTime();
      const L = damage.uLoa.value * 0.35;
      const bow = k > 0 ? swellHeight(L, 0, time) : 0;
      const aft = k > 0 ? swellHeight(-L, 0, time) : 0;
      g.position.y = k * (0.3 * (bow + aft) + sheer);
      g.rotation.z = h.pitch + k * 0.6 * Math.atan((bow - aft) / (2 * L));
      g.rotation.x = k * 0.025 * Math.sin(time * 0.62);
      g.updateMatrixWorld(true);
      damage.uBoat.value.copy(g.matrixWorld);
      damage.uBoatInv.value.copy(g.matrixWorld).invert();
    }
  });
  // I punti cliccati tornano nel riferimento del battello.
  const local = (p: THREE.Vector3) => (pose.current ? pose.current.worldToLocal(p.clone()) : p);
  return (
    <group
      ref={pose}
      onClick={(e) => {
        e.stopPropagation();
        const p = local(e.point);
        onHit(p.x, p.y, p.z);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onFocus(e.point.x, e.point.y, e.point.z);
      }}
    >
      <mesh geometry={wantSkin ? intact : outer} dispose={null}>
        {/* In attesa del modello 3D lo scafo di calcolo fa da sagoma, grigia e intatta: lo
            scoppio deve ancora avvenire. Poi resta, invisibile, per leggere i clic. */}
        <meshStandardMaterial
          key={wantSkin ? "sagoma" : "calcolo"}
          map={plate}
          color={wantSkin ? "#7f8a88" : "#ffffff"}
          vertexColors={!wantSkin}
          metalness={0.16}
          roughness={0.68}
          transparent={ghost}
          opacity={ghost ? (interior ? 0.12 : 0.28) : 1}
          depthWrite={!ghost}
          side={THREE.DoubleSide}
          clippingPlanes={planes}
          visible={!showSkin}
        />
      </mesh>
      {(ghost || cut || (open && !wantSkin)) && (
        <mesh geometry={ph} dispose={null}>
          <meshStandardMaterial
            color="#c5ccc6"
            vertexColors
            metalness={0.4}
            roughness={0.5}
            side={THREE.DoubleSide}
            clippingPlanes={planes}
          />
        </mesh>
      )}
      {/* Con il rivestimento il Druckkörper si vede solo dietro gli squarci. */}
      {open && showSkin && !cut && <mesh geometry={ph} dispose={null} material={phBreach} />}
      {wantSkin && (
        <Suspense fallback={null}>
          <BoatModel boatId={boat.id} era={era} damage={damage} look={look} planes={planes} onReady={onReady} />
        </Suspense>
      )}
      <group ref={shards}>
        <Wreckage wounds={wounds} planes={planes} probe={probeSkin} frame={FRAME_SPACING[boat.family].m} />
      </group>
      {interior && <InteriorFit boatId={boat.id} result={result} planes={planes} timeline={timeline} />}
      {(ghost || cut) && <Flooding boat={boat} result={result} timeline={timeline} track={timeline.hydro} planes={planes} />}
      <HullConsequences result={result} timeline={timeline} wounds={petalWounds} loa={boat.loa} />
      {!showSkin && <Casing boatId={boat.id} finish={finish} planes={planes} />}
      {!showSkin && <Fittings boatId={boat.id} era={era} charges={result.charges} eraCut={planes} />}
      {children}
    </group>
  );
}

function Casing({
  boatId,
  finish,
  planes,
}: {
  boatId: string;
  finish: "controllo" | "atlantico";
  planes: THREE.Plane[];
}) {
  const boat = boatById(boatId);
  const wood = finish === "controllo" ? "#6e5844" : "#3e342c";
  const plates = [];
  for (let i = 0; i < 16; i++) {
    const t = 0.16 + (i / 15) * 0.7;
    const s = stationRadii(boat, t);
    const span = Math.max(0.8, s.rx * (boat.family === "XXI" ? 0.42 : 0.5));
    plates.push({ x: s.x, y: s.deck + 0.04, z: 0, w: span, len: boat.loa * 0.045 });
  }
  const slots = [];
  if (boat.family !== "II") {
    for (let i = 0; i < 9; i++) {
      const t = 0.28 + i * 0.05;
      for (const side of [1, -1]) {
        const p = outerPoint(boat, t, side > 0 ? 0.85 : Math.PI * 2 - 0.85);
        slots.push({ x: p.x, y: p.y, z: p.z, side });
      }
    }
  }
  const steel = { metalness: 0.35, roughness: 0.6, clippingPlanes: planes };
  return (
    <group>
      {plates.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]}>
          <boxGeometry args={[p.len, 0.05, p.w]} />
          <meshStandardMaterial color={wood} roughness={0.9} metalness={0.02} clippingPlanes={planes} />
        </mesh>
      ))}
      {slots.map((s, i) => (
        <mesh key={`s${i}`} position={[s.x, s.y, s.z]}>
          <boxGeometry args={[0.55, 0.08, 0.16]} />
          <meshStandardMaterial color="#1a1c18" {...steel} />
        </mesh>
      ))}
    </group>
  );
}

function Fittings({ boatId, era, charges, eraCut }: { boatId: string; era: SimInput["era"]; charges: ChargeResult[]; eraCut: THREE.Plane[] }) {
  const boat = boatById(boatId);
  const tw = towerBox(boat);
  const stern = stationRadii(boat, 0.035);
  const bow = stationRadii(boat, 0.72);
  const steel = { metalness: 0.5, roughness: 0.45, clippingPlanes: eraCut };
  const snort = boat.family === "XXI" || (era === "1944" && boat.family !== "II");
  const gun = boat.deckGun && era === "1941" && boat.family !== "XXI";
  const winter = era === "1944" && boat.family !== "II" && boat.family !== "XXI";
  const screws = boat.twin ? [-1, 1] : [0];
  const streamlined = boat.family === "XXI";
  const twY = (tw.y0 + tw.y1) / 2;
  const towerSev = severityAtPoint(charges, tw.x, twY, 0, "outer");
  let lean = 0;
  if (towerSev > 0.28) {
    let side = 1;
    let best = Infinity;
    for (const c of charges) {
      if (c.yield === "none") continue;
      const d = Math.hypot(c.x - tw.x, c.y - twY, c.z);
      if (d < best) {
        best = d;
        side = c.z >= 0 ? -1 : 1;
      }
    }
    lean = side * Math.min(0.4, (towerSev - 0.28) * 0.7);
  }
  const hats =
    boat.family === "XB"
      ? [
          ...Array.from({ length: 6 }, (_, i) => {
            const s = stationRadii(boat, 0.7 + i * 0.038);
            return { x: s.x, y: s.deck + 0.08, z: 0, r: 0.46 };
          }),
          ...Array.from({ length: 5 }, (_, i) => {
            const s = stationRadii(boat, 0.38 + i * 0.055);
            return [
              { x: s.x, y: s.deck + 0.06, z: s.rx * 0.38, r: 0.28 },
              { x: s.x, y: s.deck + 0.06, z: -s.rx * 0.38, r: 0.28 },
            ];
          }).flat(),
        ]
      : [];
  return (
    <group>
      {streamlined ? (
        <mesh position={[tw.x, tw.y0 + boat.towerH * 0.48, 0]} rotation={[0, 0, lean]}>
          <boxGeometry args={[boat.towerL, boat.towerH * 0.95, boat.towerW * 0.85]} />
          <meshStandardMaterial color="#8b9486" {...steel} />
        </mesh>
      ) : (
        <group rotation={[0, 0, lean]} position={[tw.x, tw.y0 + boat.towerH * 0.5, 0]}>
          <mesh position={[-0.1, -boat.towerH * 0.22, 0]}>
            <boxGeometry args={[boat.towerL * 1.15, boat.towerH * 0.55, boat.towerW * 1.25]} />
            <meshStandardMaterial color="#8b9486" {...steel} />
          </mesh>
          <mesh position={[boat.towerL * 0.06, boat.towerH * 0.28, 0]}>
            <boxGeometry args={[boat.towerL * 0.62, boat.towerH * 0.48, boat.towerW * 0.72]} />
            <meshStandardMaterial color="#9aa394" {...steel} />
          </mesh>
          <mesh position={[boat.towerL * 0.55, -boat.towerH * 0.28, 0]}>
            <boxGeometry args={[boat.towerL * 0.7, boat.towerH * 0.32, boat.towerW * 0.7]} />
            <meshStandardMaterial color="#7f887c" {...steel} />
          </mesh>
        </group>
      )}
      <mesh position={[tw.x + 0.15, tw.y1 + 0.85, 0.12]}>
        <cylinderGeometry args={[0.05, 0.05, 1.7, 8]} />
        <meshStandardMaterial color="#d7d2c6" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[tw.x - 0.35, tw.y1 + 0.55, -0.1]}>
        <cylinderGeometry args={[0.045, 0.045, 1.15, 8]} />
        <meshStandardMaterial color="#c8c3b6" metalness={0.6} roughness={0.3} />
      </mesh>
      {snort && (
        <mesh position={[tw.x - boat.towerL * 0.2, tw.y1 + 1.3, boat.towerW * 0.2]} rotation={[0, 0, 0.15]}>
          <cylinderGeometry args={[0.09, 0.11, 2.6, 8]} />
          <meshStandardMaterial color="#6d756c" {...steel} />
        </mesh>
      )}
      {winter && (
        <group position={[tw.x - boat.towerL * 0.85, tw.y0 + 0.7, 0]}>
          <mesh>
            <boxGeometry args={[Math.max(2.2, boat.towerL * 0.85), 0.7, boat.towerW * 1.5]} />
            <meshStandardMaterial color="#747c74" {...steel} />
          </mesh>
          {[-0.35, 0.35].map((z) => (
            <mesh key={z} position={[0.2, 0.45, z]} rotation={[0, 0, Math.PI / 2.3]}>
              <cylinderGeometry args={[0.045, 0.05, 1.1, 8]} />
              <meshStandardMaterial color="#5c5348" metalness={0.55} roughness={0.4} />
            </mesh>
          ))}
        </group>
      )}
      {gun && (
        <group position={[tw.x - boat.towerL * 0.85, tw.deck + 0.35, 0]} rotation={[0, 0, Math.PI / 2.2]}>
          <mesh>
            <cylinderGeometry args={[0.08, 0.09, 2.8, 10]} />
            <meshStandardMaterial color="#5c5348" metalness={0.55} roughness={0.4} />
          </mesh>
        </group>
      )}
      {screws.map((side) => (
        <group key={side} position={[stern.x - 0.15, -stern.ry * 0.22, side * boat.beam * 0.15]} rotation={[0, 0, Math.PI / 2]}>
          <mesh>
            <cylinderGeometry args={[0.1, 0.1, 0.45, 10]} />
            <meshStandardMaterial color="#8a8172" metalness={0.7} roughness={0.35} />
          </mesh>
          {[0, 1, 2].map((b) => (
            <mesh key={b} position={[0, 0.2, 0]} rotation={[0, (b * Math.PI) / 1.5, 0]}>
              <boxGeometry args={[0.05, 0.55, 0.16]} />
              <meshStandardMaterial color="#b7a98a" metalness={0.65} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[stern.x + 0.15, -0.15, 0]}>
        <boxGeometry args={[1.1, 1.7, 0.08]} />
        <meshStandardMaterial color="#6a7268" {...steel} />
      </mesh>
      <mesh position={[bow.x, bow.deck * 0.15, boat.beam * 0.42]} rotation={[0.4, 0, 0]}>
        <boxGeometry args={[1.4, 0.08, 0.55]} />
        <meshStandardMaterial color="#6a7268" {...steel} />
      </mesh>
      <mesh position={[bow.x, bow.deck * 0.15, -boat.beam * 0.42]} rotation={[-0.4, 0, 0]}>
        <boxGeometry args={[1.4, 0.08, 0.55]} />
        <meshStandardMaterial color="#6a7268" {...steel} />
      </mesh>
      <mesh position={[stern.x + 0.2, -stern.ry * 0.08, 0]}>
        <boxGeometry args={[1.3, 0.06, Math.max(1.6, boat.beam * 0.62)]} />
        <meshStandardMaterial color="#6a7268" {...steel} />
      </mesh>
      <mesh position={[stationRadii(boat, 0.985).x, stationRadii(boat, 0.985).deck * 0.35, 0]}>
        <boxGeometry args={[0.35, Math.max(0.8, stationRadii(boat, 0.985).ry * 0.7), 0.06]} />
        <meshStandardMaterial color="#5e665c" {...steel} />
      </mesh>
      {hats.map((h, i) => (
        <mesh key={`h${i}`} position={[h.x, h.y, h.z]}>
          <cylinderGeometry args={[h.r, h.r, 0.16, 12]} />
          <meshStandardMaterial color="#5c564c" metalness={0.4} roughness={0.55} />
        </mesh>
      ))}
      <Pennant boat={boat} />
    </group>
  );
}

function Pennant({ boat }: { boat: ReturnType<typeof boatById> }) {
  const tw = towerBox(boat);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const g = c.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#4e574c";
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#e7dcc6";
    g.lineWidth = 14;
    g.strokeRect(12, 12, 488, 232);
    g.fillStyle = "#f4ead8";
    g.font = "700 118px Barlow, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(boat.name.replace("-", " "), 256, 140);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [boat.name]);
  useEffect(() => {
    return () => tex?.dispose();
  }, [tex]);
  if (!tex) return null;
  const w = Math.min(3.4, Math.max(1.6, boat.towerL * 0.92));
  const y = tw.y0 + boat.towerH * 0.55;
  return (
    <group>
      <mesh position={[tw.x, y, boat.towerW / 2 + 0.03]}>
        <planeGeometry args={[w, w * 0.42]} />
        <meshStandardMaterial map={tex} roughness={0.75} metalness={0.15} />
      </mesh>
      <mesh position={[tw.x, y, -boat.towerW / 2 - 0.03]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[w, w * 0.42]} />
        <meshStandardMaterial map={tex} roughness={0.75} metalness={0.15} />
      </mesh>
    </group>
  );
}

/**
 * Il centro delle ferite sta sullo scafo parametrico; il rivestimento Thrixel può essere
 * più basso o più stretto. Per ancorare i petali alla lamiera vera si cerca il punto del
 * rivestimento lungo la direzione verso l'interno (raggio da 4 m fuori).
 */
/** Porta l'ancora delle ferite aperte sulla superficie del modello 3D. */
function onSkin(wounds: Wound[], probe: SkinProbe | null): Wound[] {
  if (!probe) return wounds;
  return wounds.map((w) => {
    if (w.hole <= 0) return w;
    const dir = new THREE.Vector3(0, w.iny, w.inz).normalize();
    const hit = probe(new THREE.Vector3(w.x, w.y, w.z).addScaledVector(dir, -4), dir, 9);
    return hit ? { ...w, x: hit.x, y: hit.y, z: hit.z } : w;
  });
}

/** Avanza l'orologio della ricostruzione a ogni fotogramma. */
/**
 * Camera condivisa per il confronto affiancato (Fase 5): la vista principale la scrive a
 * ogni fotogramma, la seconda la copia. Stessa camera, stesso istante a schermo.
 */
const sharedCam = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), ready: false };

function CameraShare({ follow }: { follow: boolean }) {
  useFrame(({ camera }) => {
    if (follow) {
      if (!sharedCam.ready) return;
      camera.position.copy(sharedCam.pos);
      camera.quaternion.copy(sharedCam.quat);
      camera.updateMatrixWorld();
      return;
    }
    sharedCam.pos.copy(camera.position);
    sharedCam.quat.copy(camera.quaternion);
    sharedCam.ready = true;
  }, -1);
  return null;
}

type Shot = { p: THREE.Vector3; t: THREE.Vector3 };

/**
 * Inquadrature della regia per ogni fase: da dove si guarda e che cosa. Sono scelte di
 * lettura (resa), funzione solo del tempo a schermo: scorrere la barra le ripercorre.
 */
function guidedShots(timeline: Timeline, loa: number) {
  const L = loa;
  const tracks = timeline.tracks.filter((t) => t.yield !== "none");
  const near = [...(tracks.length ? tracks : timeline.tracks)].sort((a, b) => a.slantPh - b.slantPh)[0];
  const B = near ? new THREE.Vector3(...near.end) : new THREE.Vector3(0, 0, 10);
  const side = B.z < 0 ? -1 : 1;
  const mid = B.clone().multiplyScalar(0.5);
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const close = Math.max(24, Math.abs(B.z) + 20);
  // Fino alla bolla si resta sott'acqua: nei casi poco profondi la camera non buca la superficie.
  const lid = Math.max(1.5, timeline.surfaceY - 3.5);
  const under = (y: number) => Math.min(y, lid);
  // Il punto dello scafo più vicino allo scoppio, se abbastanza vicino da averlo segnato.
  const rad = Math.hypot(B.y, B.z);
  const close3: Shot | null =
    near && near.yield === "full" && near.slantPh < 14 && Math.abs(B.x) < L * 0.42
      ? {
          p: v(B.x + 5.5, under((B.y / rad) * 3 + 3.2), (B.z / rad) * 3 + side * 14),
          t: v(B.x, (B.y / rad) * 2.4, (B.z / rad) * 2.4),
        }
      : null;
  const table: Record<string, [Shot, Shot]> = {
    // Dall'alto, con la superficie e le cariche che scendono.
    discesa: [
      { p: v(L * 0.75, under(L * 0.5), side * L * 1.15), t: v(0, Math.min(timeline.surfaceY, L * 0.3) * 0.5, 0) },
      { p: v(L * 0.45, under(L * 0.2), side * L * 0.85), t: mid.clone() },
    ],
    // Vicino, dal lato dello scoppio: il fronte e il danno che compare.
    onda: [
      { p: v(B.x + L * 0.18, under(B.y + 5), side * close), t: mid.clone() },
      { p: v(B.x + L * 0.1, under(B.y + 3), side * close * 0.85), t: v(B.x * 0.5, 0, 0) },
    ],
    // Un passo indietro: la bolla che pulsa e lo scafo che frusta.
    bolla: [
      { p: v(B.x + L * 0.25, under(L * 0.1), side * Math.max(close * 1.2, L * 0.55)), t: mid.clone() },
      { p: v(L * 0.3, under(L * 0.14), side * L * 0.8), t: v(0, 0, 0) },
    ],
    // Di fianco e lontano: assetto e quota.
    allagamento: [
      // Prima lo squarcio, da vicino; poi si allarga su assetto e quota.
      close3 ?? { p: v(L * 0.15, under(L * 0.12), side * L * 1.35), t: v(0, 0, 0) },
      // Se il battello viene a galla si finisce vicino, bassi sull'acqua, di tre quarti.
      timeline.hydro.tSurface !== null
        ? { p: v(L * 0.62, 7.5, side * L * 0.72), t: v(L * 0.04, 1.5, 0) }
        : { p: v(-L * 0.2, L * 0.2, side * L * 1.5), t: v(0, 0, 0) },
    ],
    implosione: [
      { p: v(L * 0.3, L * 0.1, side * L * 1.0), t: v(0, 0, 0) },
      { p: v(L * 0.22, L * 0.08, side * L * 0.9), t: v(0, 0, 0) },
    ],
  };
  return table;
}

const BLEND_S = 1.0;

function GuidedCamera({ timeline, loa }: { timeline: Timeline; loa: number }) {
  const shots = useMemo(() => guidedShots(timeline, loa), [timeline, loa]);
  const guided = usePlayer((s) => s.guided);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const tgt = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, controls }) => {
    if (!guided) return;
    const d = Math.min(usePlayer.getState().t, timeline.duration);
    const i = timeline.segments.findIndex((s) => d < s.d1);
    const idx = i < 0 ? timeline.segments.length - 1 : i;
    const seg = timeline.segments[idx];
    const [a, b] = shots[seg.id];
    const u = THREE.MathUtils.smoothstep((d - seg.d0) / Math.max(1e-3, seg.d1 - seg.d0), 0, 1);
    pos.lerpVectors(a.p, b.p, u);
    tgt.lerpVectors(a.t, b.t, u);
    // Raccordo con l'inquadratura d'apertura della fase seguente.
    const next = timeline.segments[idx + 1];
    if (next) {
      const w = THREE.MathUtils.smoothstep(d, seg.d1 - BLEND_S, seg.d1);
      pos.lerp(shots[next.id][0].p, w);
      tgt.lerp(shots[next.id][0].t, w);
    }
    // Vista stretta: ci si allontana (solo in orizzontale) finché lo scafo ci sta tutto.
    const wide = THREE.MathUtils.clamp(1.4 / ((camera as THREE.PerspectiveCamera).aspect || 1.4), 1, 1.6);
    pos.x = tgt.x + (pos.x - tgt.x) * wide;
    pos.z = tgt.z + (pos.z - tgt.z) * wide;
    // I pannelli coprono la parte bassa della vista: il soggetto si tiene un po' più in alto.
    tgt.y -= pos.distanceTo(tgt) * 0.085;
    camera.position.copy(pos);
    const c = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    if (c) {
      c.target.copy(tgt);
      c.update();
    } else camera.lookAt(tgt);
  });
  return null;
}

function PlayerClock() {
  useFrame((_, dt) => usePlayer.getState().tick(Math.min(dt, 0.1)));
  return null;
}

type ViewProps = {
  skin: boolean;
  sea: boolean;
  quality: "alta" | "media";
  /** Seconda vista del confronto: copia camera e orologio della principale. */
  follow?: boolean;
  /** Durata minima della riproduzione (la ricostruzione più lunga fra le due viste). */
  minDuration?: number;
};

function Stage({
  input,
  result,
  xray,
  cut,
  spheres,
  interior,
  cam,
  shot,
  finish,
  skin,
  sea,
  quality,
  follow = false,
  minDuration = 0,
  probe,
  selected,
  onHit,
}: ViewProps & {
  input: SimInput;
  result: SimResult;
  xray: boolean;
  cut: boolean;
  spheres: boolean;
  interior: boolean;
  cam: string;
  shot: number;
  finish: "controllo" | "atlantico";
  probe: HullProbe | null;
  selected: string | null;
  onHit: (x: number, y: number, z: number) => void;
}) {
  const boat = boatById(input.boatId);
  const mid = stationRadii(boat, 0.5);
  const { scene, gl, camera } = useThree();
  const atlantic = finish === "atlantico";
  const look = useMemo(() => createLook(), []);
  useLayoutEffect(() => {
    look.uWet.value = look.uGrit.value = atlantic ? 1 : 0;
    if (!atlantic) look.uAbove.value = 0;
  }, [look, atlantic]);
  const [focus, setFocus] = useState<Focus>(null);
  const timeline = useMemo(() => buildTimeline(input, result), [input, result]);
  // Quota viva dell'asse (Fase 4): il battello resta al centro, il mare si sposta. Si legge
  // nei fotogrammi, senza ridisegnare React.
  const liveDepth = useCallback(() => hydroAt(timeline.hydro, displayToReal(timeline, usePlayer.getState().t)).depth, [timeline]);
  const livePitch = useCallback(() => hydroAt(timeline.hydro, displayToReal(timeline, usePlayer.getState().t)).pitch, [timeline]);
  const oil = useMemo(() => oilSpread(result, timeline), [result, timeline]);
  const report = useMemo(() => responseReport(boat, input, result), [boat, input, result]);
  // Ogni nuovo colpo (o "Ripeti lo scoppio") riparte dall'inizio.
  // Con lo stesso colpo e una linea del tempo nuova (un cursore mosso) si resta alla stessa
  // frazione della stessa fase.
  const last = useRef<{ timeline: Timeline; shot: number } | null>(null);
  useEffect(() => {
    if (follow) return;
    const prev = last.current;
    last.current = { timeline, shot };
    const player = usePlayer.getState();
    const duration = Math.max(timeline.duration, minDuration);
    if (!prev || prev.shot !== shot) player.restart(duration);
    else player.retime(samePhase(prev.timeline, timeline, player.t), duration);
  }, [timeline, shot, follow, minDuration]);
  // Shader pronti prima che servano: bolla, lampo e nafta sono nascosti all'inizio, e compilarli
  // al primo scoppio bloccava la scena per secondi. In sottofondo, a modello caricato.
  const loading = useProgress((s) => s.active);
  useEffect(() => {
    if (loading) return;
    const id = window.setTimeout(() => void gl.compileAsync(scene, camera).catch(() => {}), 60);
    return () => window.clearTimeout(id);
  }, [gl, scene, camera, loading, timeline, atlantic, quality]);
  const hit = useMemo(() => {
    const live = result.charges.filter((c) => c.yield === "full").sort((a, b) => a.slantPh - b.slantPh)[0];
    return live ? ([...contactOnPh(boat.id, live.x, live.y, live.z)] as [number, number, number]) : null;
  }, [result, boat.id]);
  useLayoutEffect(() => {
    // Il tone mapping lo fa PostFX; l'esposizione resta quella di prima.
    gl.toneMapping = THREE.NoToneMapping;
    gl.toneMappingExposure = 1.18;
    if (atlantic) return; // sfondo e nebbia li gestisce <Atlantic>
    scene.background = new THREE.Color("#d5ddd6");
    scene.fog = null;
  }, [scene, gl, atlantic]);
  const sel = result.compartments.find((c) => c.id === (selected ?? probe?.compId));
  // In Controllo il pavimento si abbassa quando il battello si inclina, per non tagliarlo.
  const floor = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!floor.current) return;
    const p = hydroAt(timeline.hydro, displayToReal(timeline, usePlayer.getState().t)).pitch;
    floor.current.position.y = -(boat.loa / 2) * Math.abs(Math.sin(p));
  });
  const ring = (x: number) => {
    const s = stationRadii(boat, clampT(x, boat.loa));
    return Math.max(s.rx, s.ry) * 1.02;
  };
  return (
    <LookContext.Provider value={look}>
      <Environment mode={finish} look={look} depth={liveDepth} />
      {atlantic ? (
        <Atlantic depth={liveDepth} loa={boat.loa} beam={boat.beam} sea={sea} quality={quality} oil={oil} pitch={livePitch} halfHeight={mid.ry} />
      ) : (
        <>
          <hemisphereLight args={["#f7f4ee", "#9aa59c", 0.3]} />
          <directionalLight position={[40, 70, 30]} intensity={1.45} />
          <directionalLight position={[-28, 22, -24]} intensity={0.45} color="#f3ead8" />
          <directionalLight position={[0, -18, 20]} intensity={0.28} color="#d7c7a4" />
        </>
      )}
      <PostFX mode={finish} quality={quality} timeline={timeline} />
      {!follow && <CameraRig cam={cam} loa={boat.loa} focus={focus} />}
      {!follow && <GuidedCamera timeline={timeline} loa={boat.loa} />}
      <CameraShare follow={follow} />
      <Hull boatId={boat.id} era={input.era} finish={finish} result={result} xray={xray} cut={cut} interior={interior} skin={skin} afloat={atlantic && sea} timeline={timeline} report={report} onHit={onHit} onFocus={(x, y, z) => setFocus((f) => ({ x, y, z, n: (f?.n ?? 0) + 1 }))}>
        {/* Dentro lo scafo: anelli e punto letto seguono assetto e beccheggio. */}
        {sel && (
          <group>
            {[sel.x0, sel.x1].map((x) => (
              <mesh key={x} position={[x, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[ring(x), 0.07, 8, 40]} />
                <meshBasicMaterial color="#c6a15a" />
              </mesh>
            ))}
          </group>
        )}
        {probe && (
          <mesh position={[probe.x, probe.y, probe.z]}>
            <sphereGeometry args={[0.28, 12, 10]} />
            <meshBasicMaterial color="#c6a15a" />
          </mesh>
        )}
      </Hull>
      {!follow && <PlayerClock />}
      <Charges timeline={timeline} result={result} weaponId={input.weaponId} spheres={spheres} />
      <Flash timeline={timeline} />
      {atlantic && <ChargeTrails timeline={timeline} />}
      <ShockFronts timeline={timeline} result={result} subtle={atlantic} hit={hit} />
      <GasBubbles timeline={timeline} />
      <BubbleCloud timeline={timeline} />
      <Jets timeline={timeline} report={report} />
      <Debris boat={boat} result={result} timeline={timeline} depth0={input.axisDepth} />
      {atlantic && sea && <SurfaceDome timeline={timeline} report={report} surfaceY={timeline.surfaceY} />}
      {!atlantic && (
        <group ref={floor}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -mid.ry - 1.4, 0]}>
            <circleGeometry args={[boat.loa * 0.95, 64]} />
            <meshStandardMaterial color="#c5d0c8" roughness={1} metalness={0} />
          </mesh>
          <gridHelper args={[boat.loa * 1.7, 18, "#8c7040", "#8ea096"]} position={[0, -mid.ry - 1.35, 0]} />
        </group>
      )}
      {!follow && <OrbitControls
        makeDefault
        zoomToCursor
        enableDamping
        dampingFactor={0.12}
        enablePan
        minDistance={EYE ? 0.3 : 2.5}
        maxDistance={Math.max(120, boat.loa * 3.4)}
        maxPolarAngle={Math.PI * 0.92}
      />}
    </LookContext.Provider>
  );
}

function clampT(x: number, loa: number) {
  return Math.min(1, Math.max(0, x / loa + 0.5));
}

class Boundary extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  render() {
    if (this.state.bad) {
      return (
        <div className="webgl-fallback" role="status">
          <strong>Vista 3D non disponibile</strong>
          <p>
            Questo browser non ha concesso un contesto WebGL (accelerazione grafica disattivata o
            bloccata). Il calcolo, il diagramma e il rapporto restano validi nei pannelli a fianco.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function Scene({
  active = true,
  input,
  result,
  xray,
  cut,
  spheres,
  interior,
  cam,
  shot,
  finish,
  skin,
  sea,
  quality,
  follow,
  minDuration,
  probe,
  selected,
  onHit,
  onMiss,
}: ViewProps & {
  /** Falso quando la scheda Studio è nascosta: il render loop si ferma. */
  active?: boolean;
  input: SimInput;
  result: SimResult;
  xray: boolean;
  cut: boolean;
  spheres: boolean;
  interior: boolean;
  cam: string;
  shot: number;
  finish: "controllo" | "atlantico";
  probe: HullProbe | null;
  selected: string | null;
  onHit: (x: number, y: number, z: number) => void;
  onMiss: () => void;
}) {
  return (
    <Boundary>
      <Canvas
        camera={{ position: [52, 23, 72], fov: 46, near: 0.2, far: 900 }}
        dpr={quality === "alta" ? [1, 2] : [1, 1.25]}
        frameloop={active ? "always" : "never"}
        shadows={quality === "alta" ? { type: THREE.PCFShadowMap } : false}
        gl={{ antialias: false, localClippingEnabled: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: true }}
        onCreated={({ camera }) => camera.lookAt(0, 0.4, 0)}
        onPointerMissed={() => onMiss()}
        // Toccare la vista restituisce la camera a chi guarda.
        onPointerDown={() => usePlayer.getState().guided && usePlayer.getState().setGuided(false)}
      >
        <Stage
          input={input}
          result={result}
          xray={xray}
          cut={cut}
          spheres={spheres}
          interior={interior}
          cam={cam}
          shot={shot}
          finish={finish}
          skin={skin}
          sea={sea}
          quality={quality}
          follow={follow}
          minDuration={minDuration}
          probe={probe}
          selected={selected}
          onHit={onHit}
        />
      </Canvas>
    </Boundary>
  );
}
