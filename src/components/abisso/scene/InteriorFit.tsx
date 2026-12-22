import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clampT } from "@/components/abisso/scene/hullMesh";
import { boatById } from "@/data/boats";
import { usePlayer } from "@/render/player";
import { bulkheadLoads, bulkheadsOf } from "@/sim/bulkheads";
import { hydroAt } from "@/sim/hydrostatics";
import type { Level, SimResult } from "@/sim/model";
import { stationRadii } from "@/sim/shape";
import { displayToReal, type Timeline } from "@/sim/timeline";

function levelColor(level: Level) {
  if (level === "rottura") return "#2a1814";
  if (level === "allagamento") return "#b5523a";
  if (level === "falle") return "#d4783a";
  if (level === "scossa") return "#c6a15a";
  return "#7d877c";
}

const BULKHEAD_COLOR: Record<string, string> = { scarica: "#c6a15a", carica: "#d4783a", oltre: "#7a1f16", ignota: "#7f8fa6" };

export function InteriorFit({ boatId, result, planes, timeline }: { boatId: string; result: SimResult; planes: THREE.Plane[]; timeline: Timeline }) {
  const boat = boatById(boatId);
  const steel = { metalness: 0.35, roughness: 0.5, clippingPlanes: planes };
  // Paratie: colore dal carico che portano in quell'istante (src/sim/bulkheads.ts).
  const bulkheads = useMemo(() => bulkheadsOf(boat, result), [boat, result]);
  const discs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const tReal = displayToReal(timeline, usePlayer.getState().t);
    const h = hydroAt(timeline.hydro, tReal);
    const loads = bulkheadLoads(bulkheads, result, timeline.hydro, Math.min(tReal - timeline.hydro.t0, timeline.hydro.span), h.depth);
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
        const tubes = c.systems.some((s) => /tub/.test(s) && !/^(nessun|no) /.test(s));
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
