import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { usePlayer } from "@/render/player";
import type { Timeline } from "@/sim/timeline";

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
export const EYE = (() => {
  const v = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("occhio");
  const n = v?.split(",").map(Number) ?? [];
  return n.length === 6 && n.every(Number.isFinite) ? n : null;
})();

/** `from`: da dove guardare il punto; senza, dalla parte in cui ci si trova. */
export type Focus = { x: number; y: number; z: number; n: number; from?: [number, number, number] } | null;

/**
 * Camera: le pose preimpostate e il "doppio clic per avvicinarsi" sono transizioni
 * morbide (~0,8 s); finita la transizione i controlli tornano liberi.
 */
export function CameraRig({ cam, loa, focus }: { cam: string; loa: number; focus: Focus }) {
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
    if (focus.from) return start(new THREE.Vector3(...focus.from), target);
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

/**
 * Camera condivisa per il confronto affiancato (Fase 5): la vista principale la scrive a
 * ogni fotogramma, la seconda la copia. Stessa camera, stesso istante a schermo.
 */
const sharedCam = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 46, near: 0.2, ready: false };

export function CameraShare({ follow }: { follow: boolean }) {
  useFrame((state) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    if (follow) {
      if (!sharedCam.ready) return;
      camera.position.copy(sharedCam.pos);
      camera.quaternion.copy(sharedCam.quat);
      // In visita cambiano anche l'apertura e il piano vicino.
      if (camera.fov !== sharedCam.fov || camera.near !== sharedCam.near) {
        camera.fov = sharedCam.fov;
        camera.near = sharedCam.near;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
      return;
    }
    sharedCam.pos.copy(camera.position);
    sharedCam.quat.copy(camera.quaternion);
    sharedCam.fov = camera.fov;
    sharedCam.near = camera.near;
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
      timeline.hydro.tSurface !== null || timeline.hydro.afloat
        ? { p: v(L * 0.62, 7.5, side * L * 0.72), t: v(L * 0.04, 1.5, 0) }
        : { p: v(-L * 0.2, L * 0.2, side * L * 1.5), t: v(0, 0, 0) },
    ],
    implosione: [
      { p: v(L * 0.3, L * 0.1, side * L * 1.0), t: v(0, 0, 0) },
      { p: v(L * 0.22, L * 0.08, side * L * 0.9), t: v(0, 0, 0) },
    ],
  };
  const air = timeline.tracks[0]?.air;
  if (air) Object.assign(table, airShots(timeline, L, B, side, air.dir));
  return table;
}

/**
 * Attacco aereo: dal pelo dell'acqua l'aereo che arriva e le bombe che cadono; sott'acqua per
 * l'onda; di nuovo fuori per le colonne.
 */
function airShots(timeline: Timeline, L: number, B: THREE.Vector3, side: number, [dx, dz]: [number, number]) {
  const S = timeline.surfaceY;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // Di lato alla rotta dell'aereo, dalla parte dello scoppio più vicino.
  const k = dx * side >= 0 ? 1 : -1;
  const px = -dz * k;
  const pz = dx * k;
  const at = (across: number, along: number, h: number) => v(px * across + dx * along, S + h, pz * across + dz * along);
  const deep = (y: number) => Math.min(y, S - 4.5);
  const close = Math.max(24, Math.abs(B.z) + 20);
  return {
    discesa: [
      { p: at(L * 0.85, L * 0.75, 8), t: at(L * 0.12, -L * 0.55, 12) },
      { p: at(L * 0.95, L * 0.55, 10), t: v(B.x * 0.35, S + 6, B.z * 0.4) },
    ],
    onda: [
      { p: v(B.x + L * 0.18, deep(B.y + 4), side * close), t: v(B.x * 0.6, deep(B.y * 0.4), B.z * 0.4) },
      { p: v(B.x + L * 0.1, deep(B.y + 2), side * close * 0.85), t: v(B.x * 0.5, deep(0) * 0.5, 0) },
    ],
    bolla: [
      { p: at(L * 1.0, L * 0.5, 9), t: v(B.x * 0.5, S + 9, B.z * 0.5) },
      { p: at(L * 1.05, L * 0.3, 13), t: v(0, S + 6, 0) },
    ],
  } satisfies Record<string, [Shot, Shot]>;
}

const BLEND_S = 1.0;

export function GuidedCamera({ timeline, loa }: { timeline: Timeline; loa: number }) {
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
