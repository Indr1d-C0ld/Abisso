import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { severityAtPoint, type ChargeResult } from "@/sim/model";
import { outerPoint, stationRadii, towerBox } from "@/sim/shape";

/** Coperta, torre e appendici dello scafo di calcolo, visibili quando manca il modello 3D. */

export function Casing({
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

export function Fittings({ boatId, era, charges, eraCut }: { boatId: string; era: SimInput["era"]; charges: ChargeResult[]; eraCut: THREE.Plane[] }) {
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
