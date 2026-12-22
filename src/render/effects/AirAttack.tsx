import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { AircraftId } from "@/data/types";
import { aircraftParts, bombParts, glazing, panelled } from "@/render/effects/aircraft";
import { usePlayer } from "@/render/player";
import { DROP_ALT_M, DROP_MPS, FALL_S } from "@/sim/fall";
import { hydroAt } from "@/sim/hydrostatics";
import { displayToReal, type ChargeTrack, type Timeline } from "@/sim/timeline";

/** Oltre questa distanza dal battello l'aereo non si disegna più, m. */
const GONE_M = 820;

/**
 * L'aereo passa sopra il punto di caduta nell'istante in cui la bomba tocca l'acqua: quota e
 * velocità da src/sim/fall.ts, quindi bombe e aereo restano coerenti. La cabrata dopo il
 * passaggio è resa.
 */
export function Aircraft({ timeline, kind }: { timeline: Timeline; kind: AircraftId }) {
  const first = timeline.tracks[0];
  const air = first?.air ?? null;
  const parts = useMemo(() => aircraftParts(kind), [kind]);
  const paintwork = useMemo(() => panelled(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05 })), []);
  useEffect(() => () => paintwork.dispose(), [paintwork]);
  const ref = useRef<THREE.Group>(null);
  const props = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const g = ref.current;
    if (!g || !air) return;
    const t = displayToReal(timeline, usePlayer.getState().t);
    const along = DROP_MPS * (t - FALL_S);
    const past = Math.max(0, along) / DROP_MPS;
    const climb = Math.min(60, 2.2 * past * past);
    const shift = hydroAt(timeline.hydro, t).depth - timeline.surfaceY;
    g.visible = Math.abs(along) < GONE_M;
    if (!g.visible) return;
    g.position.set(first.start[0] + air.dir[0] * along, first.start[1] + shift + DROP_ALT_M + 1.4 + climb, first.start[2] + air.dir[1] * along);
    g.rotation.set(0.02 * Math.sin(t * 1.3), Math.atan2(-air.dir[1], air.dir[0]), Math.min(0.16, 0.05 * past) + 0.008 * Math.sin(t * 2.1), "YZX");
    props.current.forEach((p, i) => p && (p.rotation.x = t * 23 + i));
  });
  if (!air) return null;
  return (
    <group ref={ref}>
      <mesh geometry={parts.body}>
        <primitive object={paintwork} attach="material" />
      </mesh>
      <mesh geometry={parts.glass}>
        <meshStandardMaterial map={glazing()} roughness={0.16} metalness={0.15} />
      </mesh>
      <mesh geometry={parts.marks}>
        <meshStandardMaterial vertexColors roughness={0.8} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      {parts.props.map((p, i) => (
        <group key={i} position={p.at}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <circleGeometry args={[p.r, 40]} />
            <meshBasicMaterial color="#20262a" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <mesh ref={(m) => void (props.current[i] = m)}>
            <boxGeometry args={[0.05, p.r * 2, 0.2]} />
            <meshBasicMaterial color="#1a1f22" transparent opacity={0.45} depthWrite={false} />
          </mesh>
          <mesh rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.2, 0.5, 18]} />
            <meshStandardMaterial color="#3a4144" roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function AirBomb({ weaponId, track, timeline }: { weaponId: string; track: ChargeTrack; timeline: Timeline }) {
  const parts = useMemo(() => bombParts(weaponId), [weaponId]);
  useEffect(() => () => [parts.body, parts.tail, parts.band].forEach((g) => g.dispose()), [parts]);
  const tail = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (tail.current) tail.current.visible = !parts.losesTail || displayToReal(timeline, usePlayer.getState().t) < track.air!.tSplash;
  });
  return (
    <group>
      <mesh geometry={parts.body}>
        <meshStandardMaterial color={parts.color} roughness={0.55} metalness={0.25} />
      </mesh>
      <mesh geometry={parts.band}>
        <meshStandardMaterial color={parts.bandColor} roughness={0.7} />
      </mesh>
      <mesh ref={tail} geometry={parts.tail}>
        <meshStandardMaterial color={parts.color} roughness={0.6} metalness={0.3} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
