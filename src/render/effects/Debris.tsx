import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Boat } from "@/data/types";
import type { SimResult } from "@/sim/model";
import { fragmentAt, fragmentsOf, throwDistance, type Fragment } from "@/sim/debris";
import { hydroAt } from "@/sim/hydrostatics";
import { displayToReal, type Timeline } from "@/sim/timeline";
import { applyWeathering } from "@/render/hullMaterial";
import { useLook } from "@/render/look";
import { usePlayer } from "@/render/player";

/**
 * Detriti in acqua: lamiera del fasciame esterno che affonda e tavolato di coperta che
 * sale fino alla superficie. Posizioni da src/sim/debris.ts, funzione del solo tempo reale
 * dallo scoppio: scorrere la barra le ripercorre. Stanno nel mondo, non nel riferimento
 * del battello: se il battello scende o sale, loro restano dove l'acqua li porta.
 */
function Layer({
  frags,
  timeline,
  depth0,
  color,
  geo,
  metalness,
}: {
  frags: Fragment[];
  timeline: Timeline;
  depth0: number;
  color: string;
  geo: THREE.BufferGeometry;
  metalness: number;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const shock = useMemo(() => new Map(timeline.tracks.map((t) => [t.id, t.tShock ?? t.tEnd])), [timeline]);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const d = usePlayer.getState().t;
    const tReal = displayToReal(timeline, d);
    // Il battello resta al centro della scena: se cambia quota, l'acqua (e i detriti) si spostano.
    const shift = hydroAt(timeline.hydro, tReal).depth - depth0;
    frags.forEach((f, i) => {
      const tau = tReal - (shock.get(f.chargeId) ?? Infinity);
      if (tau < 0) {
        dummy.scale.setScalar(0);
      } else {
        const p = fragmentAt(f, tau, timeline.surfaceY);
        dummy.position.set(p[0], p[1] + shift, p[2]);
        // Finché non si è staccato, il pezzo è ancora fasciame: compare con il distacco.
        const free = THREE.MathUtils.smoothstep(throwDistance(f.v0, f.material, tau), 0.12, 0.4);
        dummy.scale.set(f.size * free, f.size * free, f.size * free * (0.5 + ((f.seed * 7) % 10) / 12));
        // Rotolamento legato al tempo a schermo, così non impazzisce nelle fasi accelerate.
        dummy.rotation.set(f.seed * 1.3 + d * (0.4 + (f.seed % 5) * 0.12), f.seed * 0.7 + d * 0.3, f.seed * 2.1 + d * 0.22);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  const look = useLook();
  const mat = useMemo(
    () => applyWeathering(new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.6, side: THREE.DoubleSide }), look, { scale: 3, rust: metalness > 0 ? 1.2 : 0 }),
    [color, metalness, look],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  if (!frags.length) return null;
  return (
    <instancedMesh ref={ref} args={[geo, undefined, frags.length]} frustumCulled={false}>
      <primitive object={mat} attach="material" />
    </instancedMesh>
  );
}

/** Scheggia di lamiera: foglio strappato e imbarcato, non un rettangolo. Lato circa 25 cm. */
function shard() {
  const g = new THREE.PlaneGeometry(0.3, 0.24, 3, 2);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const h = (k: number) => {
      const x = Math.sin(i * 91.7 + k * 37.3) * 43758.5453;
      return x - Math.floor(x) - 0.5;
    };
    const x = p.getX(i) + h(1) * 0.1;
    const y = p.getY(i) + h(2) * 0.1;
    p.setXYZ(i, x, y, x * x * 1.4 - y * 0.25 + h(3) * 0.03);
  }
  g.computeVertexNormals();
  return g;
}

export function Debris({ boat, result, timeline, depth0 }: { boat: Boat; result: SimResult; timeline: Timeline; depth0: number }) {
  const frags = useMemo(() => fragmentsOf(boat, result), [boat, result]);
  const steel = useMemo(() => frags.filter((f) => f.material.id === "acciaio"), [frags]);
  const wood = useMemo(() => frags.filter((f) => f.material.id === "legno"), [frags]);
  const plate = useMemo(() => shard(), []);
  const plank = useMemo(() => new THREE.BoxGeometry(0.75, 0.04, 0.11), []);
  useEffect(
    () => () => {
      plate.dispose();
      plank.dispose();
    },
    [plate, plank],
  );
  return (
    <group>
      <Layer frags={steel} timeline={timeline} depth0={depth0} color="#6b706e" geo={plate} metalness={0.6} />
      <Layer frags={wood} timeline={timeline} depth0={depth0} color="#8a6a44" geo={plank} metalness={0} />
    </group>
  );
}
