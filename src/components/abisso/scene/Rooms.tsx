import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Wound } from "@/components/abisso/scene/hullMesh";
import type { Boat } from "@/data/types";
import { visualTime } from "@/render/clock";
import { CORE_N, type DamageUniforms } from "@/render/hullMaterial";
import type { RoomData } from "@/render/interior/build";
import { innerPetals } from "@/render/effects/petals";
import { createInteriorUniforms, interiorMaterial, MAX_PH_WOUNDS, roomUniforms, type InteriorUniforms, type RoomUniforms } from "@/render/interior/interiorMaterial";
import { readInstruments } from "@/render/interior/instruments";
import { MAT } from "@/render/interior/mesher";
import { planOf } from "@/render/interior/plan";
import { jetGeometry, jetMaterial, surfaceGeometry, surfaceMaterial, type Jet } from "@/render/interior/roomWater";
import { useRooms } from "@/render/interior/useRooms";
import type { Look } from "@/render/look";
import { levelOfFill } from "@/render/effects/floodGeometry";
import { usePlayer } from "@/render/player";
import { TOWER, useVisit } from "@/render/visit";
import { KN } from "@/sim/crew";
import { chlorineAt, hydroAt, rowFills } from "@/sim/hydrostatics";
import type { SimResult } from "@/sim/model";
import { displayToReal, realToDisplay, type Timeline } from "@/sim/timeline";

/** Lampade a incandescenza da 110 V: bianco caldo. */
const WARM = new THREE.Color(1, 0.86, 0.67);
/** Luce minima di lettura: nel locale buio, e dal taglio dello spaccato. */
const DIM = new THREE.Color(0.55, 0.66, 0.68);
const DAY = new THREE.Color(0.95, 0.96, 0.98);
const still = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function geometryOf(d: RoomData) {
  const g = new THREE.BufferGeometry();
  const s = d.geometry;
  g.setAttribute("position", new THREE.BufferAttribute(s.position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(s.normal, 4, true));
  g.setAttribute("aColor", new THREE.BufferAttribute(s.color, 4, true));
  g.setAttribute("uv", new THREE.BufferAttribute(s.uv, 2));
  g.setAttribute("aMat", new THREE.BufferAttribute(s.mat, 4));
  g.setIndex(new THREE.BufferAttribute(s.index, 1));
  g.computeBoundingSphere();
  return g;
}

/** Lembi attorno agli squarci di un locale, con gli attributi del materiale degli interni. */
function petalGeometry(wounds: Wound[], frame: number) {
  if (!wounds.length) return null;
  const parts = wounds.map((w) => innerPetals(w, frame));
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  const n = g.getAttribute("position").count;
  const c = g.getAttribute("color");
  // Il materiale legge i colori in sRGB.
  for (let i = 0; i < n; i++) c.setXYZ(i, c.getX(i) ** (1 / 2.2), c.getY(i) ** (1 / 2.2), c.getZ(i) ** (1 / 2.2));
  g.setAttribute("aColor", c);
  g.deleteAttribute("color");
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const m = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) m.set([MAT.petal, 1, 0, 0], i * 4);
  g.setAttribute("aMat", new THREE.BufferAttribute(m, 4));
  return g;
}

function Room({ data, common, damage, look, inside, torn, frame }: { torn: Wound[]; frame: number; data: RoomData; common: InteriorUniforms; damage: DamageUniforms; look: Look; inside: { value: number } }) {
  const kit = useMemo(() => {
    const own = roomUniforms(data.light);
    return {
      own,
      geometry: geometryOf(data),
      material: interiorMaterial(common, own, damage, look, inside),
      pool: surfaceGeometry(),
      water: surfaceMaterial(common, own, damage, look, inside),
    };
  }, [data, common, damage, look, inside]);
  const petals = useMemo(() => petalGeometry(torn, frame), [torn, frame]);
  useEffect(() => () => petals?.dispose(), [petals]);
  useEffect(
    () => () => {
      kit.geometry.dispose();
      kit.material.dispose();
      kit.pool.dispose();
      kit.water.dispose();
      for (const t of [kit.own.uVolA, kit.own.uVolB, kit.own.uVolO]) t.value.dispose();
    },
    [kit],
  );
  // I clic li legge lo scafo di calcolo; la posa la applica lo shader, quindi il ritaglio per
  // campo visivo usa la sfera del locale mossa dal gruppo.
  return (
    <group userData={{ room: data.index, own: kit.own }}>
      <mesh geometry={kit.geometry} material={kit.material} raycast={() => null} />
      {petals && <mesh name="lembi" geometry={petals} material={kit.material} frustumCulled={false} raycast={() => null} />}
      <mesh geometry={kit.pool} material={kit.water} raycast={() => null} frustumCulled={false} renderOrder={2} />
    </group>
  );
}

const NONE: Wound[] = [];

/** Da dove spruzza un locale con falle ai giunti: angolo dal cielo, posizione lungo il locale, mira. */
const LEAKS = [
  [0.62, 0.3, 2.7, 0.2],
  [-1.05, 0.72, 1.5, -0.35],
  [1.5, 0.55, -2.0, 0.3],
  [-0.4, 0.14, -2.6, 0.15],
] as const;

/** Getti: uno per ogni squarcio del corpo resistente, e quelli sottili dei giunti che trafilano. */
function Jets({ jets, common, damage, look, inside, at }: { jets: Jet[]; common: InteriorUniforms; damage: DamageUniforms; look: Look; inside: { value: number }; at: { current: ((geometry: THREE.InstancedBufferGeometry) => void) | null } }) {
  const geometry = useMemo(() => jetGeometry(jets), [jets]);
  const material = useMemo(() => jetMaterial(common, damage, look, inside), [common, damage, look, inside]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(() => at.current?.(geometry));
  return <mesh geometry={geometry} material={material} frustumCulled={false} raycast={() => null} renderOrder={3} />;
}

/**
 * Interni arredati (src/render/interior): un oggetto per locale, con la luce già calcolata.
 * Qui si collegano al calcolo: strumenti, lampade che ballano o si spengono, acqua, ferite.
 */
export default function Rooms({
  boat,
  result,
  timeline,
  damage,
  look,
  wounds,
  arrival,
  visit,
  side,
  finish,
  first,
  frame,
  main,
}: {
  /** Passo delle ordinate, m. */
  frame: number;
  /** Vista principale: è lei a informare i pannelli, non la seconda del confronto. */
  main: boolean;
  boat: Boat;
  result: SimResult;
  timeline: Timeline;
  damage: DamageUniforms;
  look: Look;
  /** Ferite del corpo resistente. */
  wounds: Wound[];
  arrival: (chargeId: string) => number;
  visit: boolean;
  /** Lato tolto nello spaccato, aggiornato dallo scafo. */
  side: { current: 1 | -1 };
  finish: "controllo" | "atlantico";
  /** Locale da costruire per primo. */
  first: number;
}) {
  const plan = useMemo(() => planOf(boat), [boat]);
  const rooms = useRooms(boat.id, plan.rooms.length, first);
  const common = useMemo(() => createInteriorUniforms(), []);
  const inside = useMemo(() => ({ value: 0 }), []);
  const rows = result.flood.rows;
  const banks = useMemo(() => new Set(result.batteries.banks.filter((b) => b.state === "cloro" || b.state === "perso").map((b) => b.id)), [result]);
  const broken = useMemo(() => new Map(result.compartments.map((c) => [c.id, c.level === "rottura"])), [result]);
  // Istanti a schermo in cui un'onda arriva allo scafo, e quanto scuote.
  const shocks = useMemo(
    () =>
      timeline.tracks
        .filter((t) => t.yield !== "none")
        .map((t) => ({ at: realToDisplay(timeline, t.tShock ?? t.tEnd), k: Math.min(1, Math.max(0.12, 9 / Math.max(6, t.slantPh))) })),
    [timeline],
  );
  const calm = useMemo(still, []);
  // Il modello esterno lascia libero il posto dei locali.
  const done = rooms.length;
  // Gli shader si compilano in disparte: mostrarli subito fermerebbe la scena per un secondo.
  const { gl, scene, camera } = useThree();
  const [compiled, setCompiled] = useState(false);
  const some = done > 0;
  useEffect(() => {
    const group = scene.getObjectByName("interni");
    if (!some || !group) return;
    let live = true;
    // Il programma dipende dalla destinazione: la scena si disegna in un buffer, non sulla tela.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const was = gl.getRenderTarget();
    gl.setRenderTarget(target);
    const wait = gl.compileAsync(group, camera, scene);
    gl.setRenderTarget(was);
    const end = () => {
      target.dispose();
      if (live) setCompiled(true);
    };
    wait.then(end, end);
    return () => {
      live = false;
    };
  }, [some, gl, scene, camera]);
  const ready = compiled && (visit ? some : done === plan.rooms.length);
  useEffect(() => {
    if (import.meta.env.DEV) (window as { __interni?: number }).__interni = plan.rooms.length - done + (compiled ? 0 : 1);
    if (!main) return;
    useVisit.getState().setBuilt(done < plan.rooms.length ? { done, of: plan.rooms.length } : null);
    return () => useVisit.getState().setBuilt(null);
  }, [done, plan, compiled, main]);
  useEffect(() => {
    if (!ready) return;
    const { tower: t, lobe } = plan;
    // In visita il vuoto comprende i fondi bombati; da fuori bucherebbe la carena alle estremità.
    const half = plan.half + (visit ? 0.5 * Math.max(plan.R(-plan.half), plan.R(plan.half)) : 0);
    damage.uCore.value.set(1, half, 0, 0);
    for (let i = 0; i < CORE_N; i++) damage.uCoreR.value[i] = plan.R(-half + (2 * half * i) / (CORE_N - 1));
    damage.uCoreT.value.set((t.x0 + t.x1) / 2, (t.x1 - t.x0) / 2 + 0.03, t.half + 0.03, t.roof + 0.22);
    if (lobe) damage.uCoreL.value.set(lobe.x0, lobe.x1, lobe.y, lobe.r + 0.03);
    else damage.uCoreL.value.set(1, 0, 0, 0);
    return () => {
      damage.uCore.value.x = 0;
    };
  }, [ready, plan, damage, visit]);
  const list = useMemo(
    () =>
      [...wounds]
        .filter((w) => w.hole > 0 || w.amp > 0.004)
        .sort((a, b) => b.hole - a.hole || b.amp - a.amp)
        .slice(0, MAX_PH_WOUNDS),
    [wounds],
  );

  const tornIn = useMemo(() => {
    const by: Record<number, Wound[]> = {};
    for (const w of list) if (w.hole > 0.12) (by[Math.max(0, plan.rooms.findIndex((r) => w.x <= r.x1))] ??= []).push(w);
    return by;
  }, [list, plan]);
  const jets = useMemo(() => {
    const out: Jet[] = [];
    for (const w of list) {
      const room = plan.rooms.findIndex((r) => w.x <= r.x1);
      if (w.hole > 0 && room >= 0) out.push({ from: [w.x, w.y, w.z], dir: [0, w.iny, w.inz], r0: w.hole * 0.8, r1: w.hole * 1.25, room, chargeId: w.chargeId, hole: true });
    }
    const first = timeline.tracks.find((t) => t.yield !== "none")?.id;
    result.compartments.forEach((c, i) => {
      if (!first || !["falle", "allagamento", "rottura"].includes(c.level)) return;
      const r = plan.rooms[i];
      LEAKS.slice(0, c.level === "falle" ? 2 : 4).forEach(([th, k, aim, along], j) => {
        const x = r.x0 + (r.x1 - r.x0) * k;
        const q = plan.R(x) - 0.12;
        const big = c.level === "falle" ? 1 : 1.7;
        out.push({ from: [x, Math.cos(th) * q, Math.sin(th) * q], dir: [along, Math.cos(aim), Math.sin(aim)], r0: 0.006 * big, r1: (0.05 + 0.02 * j) * big, room: i, chargeId: first, hole: false });
      });
    });
    return out;
  }, [list, plan, result, timeline]);
  const drive = useRef<((g: THREE.InstancedBufferGeometry) => void) | null>(null);

  useFrame(({ scene }, dt) => {
    const t = usePlayer.getState().t;
    const tReal = displayToReal(timeline, t);
    const h = hydroAt(timeline.hydro, tReal);
    const track = timeline.hydro;
    const fills = rowFills(track, result, tReal);
    const lost = (what: string) => track.losses.some((l) => l.what === what && tReal >= track.t0 + l.t);
    const power = !lost("corrente");
    const time = visualTime();

    // Scossa residua: 1 all'arrivo dell'onda, spenta in poco più di un secondo a schermo.
    let shake = 0;
    for (const s of shocks) if (t >= s.at) shake = Math.max(shake, s.k * Math.exp(-(t - s.at) / 0.55));
    readInstruments(common.uDial.value, { hydro: h, full: boat.speedSub * KN, power, motors: !lost("motori"), afloat: track.afloat && h.depth < track.surfacedDepth + 1 });
    if (shake > 0.01 && !calm) for (let i = 1; i < common.uDial.value.length; i++) common.uDial.value[i] += shake * 0.35 * Math.sin(time * 61 + i * 2.1);
    const minutes = 9 * 60 + 47 + tReal / 60;
    common.uClock.value.set((minutes / 720) % 1, (minutes / 60) % 1);

    // Lampade: sfarfallano con la scossa; senza corrente resta la luce d'emergenza.
    const dip = calm ? 0 : shake * (0.55 + 0.45 * Math.sin(time * 47) * Math.sin(time * 31 + 1.3));
    const a = (power ? 1 : 0) * Math.max(0, 1 - 1.15 * dip);
    const b = (power ? 1 : 0.2) * Math.max(0, 1 - 0.8 * dip);

    common.uCutSide.value = visit ? 0 : side.current;
    inside.value = visit ? 1 : 0;
    if (visit) {
      common.uKey.value.setRGB(0, 0, 0);
      common.uFill.value.setRGB(0, 0, 0);
    } else if (finish === "atlantico") {
      common.uFill.value.copy(look.uWaterCol.value).multiplyScalar(look.uAbove.value > 0.5 ? 1 : 0.75).addScalar(look.uAbove.value > 0.5 ? 0.25 : 0.015);
      common.uKey.value.setRGB(0.3, 0.38, 0.42).multiplyScalar(look.uAbove.value > 0.5 ? 1.6 : 0.55);
      common.uKeyDir.value.set(0.25, 0.55, side.current);
    } else {
      common.uFill.value.copy(DAY).multiplyScalar(0.27);
      common.uKey.value.copy(DAY).multiplyScalar(0.42);
      common.uKeyDir.value.set(0.35, 0.7, side.current);
    }

    common.uPhCount.value = list.length;
    list.forEach((w, i) => {
      const k = arrival(w.chargeId);
      common.uPhWounds.value[i].set(w.x, w.y, w.z, w.hole * k);
      common.uPhDents.value[i].set(w.dentR, w.amp * k, w.iny, w.inz);
      common.uPhPetals.value[i].set(w.petals ?? 6, w.phase ?? 0);
    });

    const slope = -Math.tan(h.pitch);
    const wet = h.depth > 1.5 || !track.afloat;
    const here = useVisit.getState().room;
    const state: { level: number; stir: number; glow: THREE.Color }[] = [];
    let dark = 0;
    scene.getObjectByName("interni")?.children.forEach((o) => {
      const i = o.userData.room as number | undefined;
      const own = o.userData.own as RoomUniforms | undefined;
      if (i === undefined || !own) return;
      const r = plan.rooms[i];
      const xm = (r.x0 + r.x1) / 2;
      const fill = fills[rows.findIndex((q) => q.id === r.id)] ?? 0;
      const R = plan.R(xm);
      const level = levelOfFill(fill) * R;
      own.uWater.value.set(level, slope, xm, fill > 0.002 ? 1 : 0);
      own.uRoomX.value.set(r.x0, r.x1, plan.bulkheads[i - 1]?.dish ?? 0, plan.bulkheads[i]?.dish ?? 0);
      const row = rows.findIndex((q) => q.id === r.id);
      const cl = row >= 0 && banks.has(r.id) ? chlorineAt(row, track, tReal) : 0;
      own.uGas.value.set(0.35 + 1.5 * cl, 0.45 * cl);
      // Dove la lamiera è sfondata saltano le lampade; l'acqua che sale le spegne.
      const flaps = o.getObjectByName("lembi");
      if (flaps) flaps.visible = (tornIn[i] ?? NONE).some((w) => arrival(w.chargeId) > 0.4);
      const drowned = THREE.MathUtils.smoothstep(level, R * 0.35, R * 0.8);
      const hit = broken.get(r.id) ? Math.max(0, ...list.map((w) => arrival(w.chargeId))) : 0;
      own.uLampA.value.copy(WARM).multiplyScalar(a * (1 - drowned) * (1 - hit));
      own.uLampB.value.copy(WARM).multiplyScalar(b * (1 - 0.85 * drowned) * (1 - 0.5 * hit));
      const lit = (own.uLampA.value.r + own.uLampB.value.r) / 2;
      const dim = 1 - THREE.MathUtils.smoothstep(lit, 0.06, 0.5);
      if (r.id === here || (here === TOWER && r.kind === "centrale")) dark = dim;
      // Al buio resta quanto basta per leggere le forme; nello spaccato di più, viene dal taglio.
      own.uAid.value.copy(DIM).multiplyScalar(visit ? 0.012 + 0.02 * dim : 0.02 + 0.2 * dim);
      own.uGlow.value.copy(WARM).multiplyScalar(0.45 * lit).add(own.uAid.value);
      // L'acqua è agitata finché ne entra: si legge dalla curva di riempimento.
      const ahead = row >= 0 ? (hydroAt(track, tReal + 4).fills[row] ?? 0) - fill : 0;
      const stir = THREE.MathUtils.clamp(ahead * 14, 0, 1);
      own.uStir.value = stir;
      state[i] = { level, stir, glow: own.uGlow.value };
    });
    // La torcia si accende e si spegne in mezzo secondo.
    common.uTorch.value += ((visit ? dark : 0) - common.uTorch.value) * Math.min(1, dt * 5);
    if (main) useVisit.getState().setTorch(common.uTorch.value > 0.5);

    drive.current = (g) => {
      const now = g.getAttribute("aNow") as THREE.InstancedBufferAttribute;
      const glow = g.getAttribute("aGlow") as THREE.InstancedBufferAttribute;
      jets.forEach((q, i) => {
        const s = state[q.room];
        const k = arrival(q.chargeId);
        const y = q.from[1];
        if (!s || !wet || k < 0.02 || y - s.level < 0.05) return void now.setXY(i, 0, 0);
        // Fino al pelo dell'acqua, o al fianco opposto.
        const R = plan.R(q.from[0]);
        const dl = Math.hypot(...q.dir);
        const [, dy, dz] = q.dir.map((v) => v / dl);
        const across = -2 * (q.from[1] * dy + q.from[2] * dz) / Math.max(0.2, dy * dy + dz * dz);
        const down = dy < -0.05 ? (y - s.level) / -dy : Infinity;
        const len = Math.min(Math.max(0.3, across - 0.15), down, 2.2 * R);
        // Uno squarcio getta finché il locale si riempie; un giunto trafila a lungo.
        now.setXY(i, len, k * (q.hole ? Math.min(1, s.stir * 1.6) : 0.85));
        glow.setXYZ(i, s.glow.r, s.glow.g, s.glow.b);
      });
      now.needsUpdate = true;
      glow.needsUpdate = true;
    };
  });

  return (
    <group name="interni" visible={ready}>
      {rooms.map((d) => (
        <Room key={`${boat.id}-${d.index}`} data={d} common={common} damage={damage} look={look} inside={inside} torn={tornIn[d.index] ?? NONE} frame={frame} />
      ))}
      {jets.length > 0 && <Jets jets={jets} common={common} damage={damage} look={look} inside={inside} at={drive} />}
    </group>
  );
}
