import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Wound } from "@/render/hullMaterial";
import type { SimResult } from "@/sim/model";
import { displayToReal, type Timeline } from "@/sim/timeline";
import { hydroAt, implosionPhase, IMPLOSION_BUBBLE_S, IMPLOSION_S } from "@/sim/hydrostatics";
import { hash, particleGeometry, particleMaterial, pointScale } from "@/render/effects/particles";
import { useLook } from "@/render/look";
import { usePlayer } from "@/render/player";

/**
 * Pennacchio di particelle deterministico nel tempo a schermo (si può scorrere la barra):
 * ogni particella nasce da una sorgente, sale lungo la verticale del mondo (espressa nel
 * riferimento del battello inclinato) e svanisce. Velocità e cadenza sono resa.
 */
function Stream({
  kind,
  sources,
  count,
  size,
  rise,
  life,
  spread,
  opacity,
  intensity,
  pitch,
}: {
  kind: "aria" | "nafta";
  sources: THREE.Vector3[];
  count: number;
  /** Diametro massimo, m. */
  size: number;
  /** m per secondo a schermo. */
  rise: number;
  /** Vita in secondi a schermo. */
  life: number;
  spread: number;
  opacity: number;
  intensity: () => number;
  pitch: () => number;
}) {
  const look = useLook();
  const { size: view, viewport } = useThree();
  const geo = useMemo(() => particleGeometry(count), [count]);
  const mat = useMemo(() => particleMaterial(kind, look), [kind, look]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  const pts = useRef<THREE.Points>(null);
  useFrame(({ camera }) => {
    const k = Math.min(1, intensity());
    if (pts.current) pts.current.visible = k > 0.01 && sources.length > 0;
    if (!pts.current?.visible) return;
    mat.uniforms.uPx.value = pointScale(camera, view.height, viewport.dpr);
    const t = usePlayer.getState().t;
    const p = pitch();
    const ux = Math.sin(p);
    const uy = Math.cos(p);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const sz = geo.getAttribute("aSize") as THREE.BufferAttribute;
    const al = geo.getAttribute("aAlpha") as THREE.BufferAttribute;
    const live = Math.max(1, Math.round(count * k));
    for (let i = 0; i < count; i++) {
      if (i >= live) {
        al.setX(i, 0);
        continue;
      }
      const src = sources[i % sources.length];
      const f = (t / life + hash(i)) % 1;
      const age = f * life;
      const h = age * rise * (0.7 + 0.6 * hash(i + 7));
      const a = hash(i + 3) * Math.PI * 2 + age * 1.7;
      const wob = spread * (0.12 + f);
      pos.setXYZ(i, src.x + ux * h + Math.cos(a) * wob, src.y + uy * h, src.z + Math.sin(a) * wob);
      // Le bollicine nascono piccole e di taglie diverse; la nafta si apre in sbuffi.
      sz.setX(i, kind === "aria" ? size * (0.12 + 0.88 * Math.pow(hash(i + 11), 4)) : size * (0.18 + 0.82 * Math.sqrt(f)) * (0.7 + 0.6 * hash(i + 11)));
      al.setX(i, opacity * Math.min(1, f * 9) * Math.pow(1 - f, kind === "aria" ? 0.8 : 1.4));
    }
    pos.needsUpdate = sz.needsUpdate = al.needsUpdate = true;
  });
  return <points ref={pts} geometry={geo} material={mat} visible={false} frustumCulled={false} renderOrder={7} />;
}

/** Punto della ferita appena fuori dal fasciame. */
function outside(w: Wound, d = 0.15) {
  const n = new THREE.Vector3(0, w.iny, w.inz).normalize();
  return new THREE.Vector3(w.x, w.y, w.z).addScaledVector(n, -d);
}

/**
 * Conseguenze nel riferimento del battello (dentro il gruppo che porta l'assetto):
 * aria che sfiata dalle falle alte dei locali che si allagano, nafta dalle casse esterne
 * lesionate, nube di bolle all'implosione.
 */
export function HullConsequences({
  result,
  timeline,
  wounds,
  loa,
}: {
  result: SimResult;
  timeline: Timeline;
  wounds: Wound[];
  loa: number;
}) {
  const hydro = timeline.hydro;
  const flood = timeline.segments.find((s) => s.id === "allagamento");
  const tReal = () => displayToReal(timeline, usePlayer.getState().t);
  const pitch = () => hydroAt(hydro, tReal()).pitch;
  // Sfiati: falle nella metà alta, solo se c'è acqua che entra.
  const vents = useMemo(() => wounds.filter((w) => w.hole > 0 && w.y > 0.2).slice(0, 6).map((w) => outside(w)), [wounds]);
  const oil = useMemo(
    () => (result.oilSlick ? [...wounds].sort((a, b) => b.amp - a.amp).slice(0, 4).map((w) => outside(w, 0.3)) : []),
    [wounds, result.oilSlick],
  );
  const burst = useMemo(() => {
    const out: THREE.Vector3[] = [];
    for (let i = 0; i < 14; i++) out.push(new THREE.Vector3((hash(i) - 0.5) * 0.7 * loa, (hash(i + 5) - 0.3) * 2.5, (hash(i + 9) - 0.5) * 3));
    return out;
  }, [loa]);
  const ventK = () => {
    if (!flood) return 0;
    const t = tReal();
    if (t < flood.t0 || t > flood.t1) return 0;
    // L'aria esce finché il locale si riempie: forte all'inizio, poi cala.
    const u = (t - flood.t0) / Math.max(1, flood.t1 - flood.t0);
    return 1 - 0.75 * u;
  };
  const oilK = () => {
    const first = timeline.tracks.find((t) => t.tShock !== null)?.tShock ?? null;
    if (first === null) return 0;
    const t = tReal();
    return t > first + 0.5 ? Math.min(1, (t - first) / 4) : 0;
  };
  // Aria liberata dal cedimento: piena per la durata del collasso, poi cala.
  const burstK = () => {
    const u = implosionPhase(hydro, tReal());
    return u < 0 ? 0 : Math.max(0, 1 - Math.max(0, u - 1) / (IMPLOSION_BUBBLE_S / IMPLOSION_S + 2));
  };
  return (
    <group>
      <Stream kind="aria" sources={vents} count={900} size={0.16} rise={2.4} life={2.4} spread={0.45} opacity={0.95} intensity={ventK} pitch={pitch} />
      <Stream kind="nafta" sources={oil} count={130} size={1.5} rise={0.8} life={7} spread={1.1} opacity={0.42} intensity={oilK} pitch={pitch} />
      <Stream kind="aria" sources={burst} count={2600} size={0.45} rise={5} life={1.6} spread={2.4} opacity={1} intensity={burstK} pitch={pitch} />
    </group>
  );
}
