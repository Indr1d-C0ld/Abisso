import { L, LOCALE } from "@/i18n/lang";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Component, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { Environment } from "@/render/environment";
import { createDamageUniforms } from "@/render/hullMaterial";
import { createLook, LookContext, useLook } from "@/render/look";
import { weathered } from "@/render/weathered";
import * as THREE from "three";
import { BoatModel } from "@/components/abisso/BoatModel";
import { BOAT_MODELS, type BoatModelDef } from "@/components/abisso/boatModels";
import { CHARGE_MODELS, type ChargeModelId } from "@/components/abisso/chargeModels";
import { BOATS } from "@/data/boats";
import type { Era, Family } from "@/data/types";
import { outerPoint } from "@/sim/shape";

type Entry =
  | { kind: "boat"; id: string; family: Family; era: Era; label: string; size: number }
  | { kind: "charge"; id: ChargeModelId; label: string; size: number };

const BOAT_FOR_FAMILY: Record<Family, string> = { II: "ii-b", VII: "vii-c", IX: "ix-c", XB: "xb", XXI: "xxi" };

const ENTRIES: Entry[] = [
  ...(Object.keys(BOAT_MODELS) as Family[]).flatMap((f) => {
    const boat = BOATS.find((b) => b.id === BOAT_FOR_FAMILY[f])!;
    const m = BOAT_MODELS[f];
    const one = (era: Era, def: BoatModelDef) => ({
      kind: "boat" as const,
      id: era === "1944" ? `${boat.id}@1944` : boat.id,
      family: f,
      era,
      label: `${def.label} · ${def.config}`,
      size: boat.loa,
    });
    return m.late ? [one("1941", m.base), one("1944", m.late)] : [one("1941", m.base)];
  }),
  ...(Object.keys(CHARGE_MODELS) as ChargeModelId[]).map((id) => ({
    kind: "charge" as const,
    id,
    label: CHARGE_MODELS[id].label,
    size: id === "mk10" ? 5 : 1.6,
  })),
];

/** Scafo di calcolo in fil di ferro: sezioni ogni 1/24 della lunghezza e quattro linee d'acqua. */
function CalcHull({ boatId }: { boatId: string }) {
  const geo = useMemo(() => {
    const boat = BOATS.find((b) => b.id === boatId)!;
    const pts: number[] = [];
    const push = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    for (let i = 1; i < 24; i++) {
      const t = i / 24;
      for (let k = 0; k < 32; k++) push(outerPoint(boat, t, (k / 32) * Math.PI * 2), outerPoint(boat, t, ((k + 1) / 32) * Math.PI * 2));
    }
    for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
      for (let i = 0; i < 60; i++) push(outerPoint(boat, i / 60, a), outerPoint(boat, (i + 1) / 60, a));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [boatId]);
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color="#c6a15a" transparent opacity={0.75} depthTest={false} />
    </lineSegments>
  );
}

function ChargePreview({ id }: { id: ChargeModelId }) {
  const { scene } = useGLTF(CHARGE_MODELS[id].url);
  const look = useLook();
  const obj = useMemo(() => {
    const c = weathered(scene, look);
    const center = new THREE.Box3().setFromObject(c).getCenter(new THREE.Vector3());
    c.position.sub(center);
    return c;
  }, [scene, look]);
  return <primitive object={obj} />;
}

function Dimensions({ entry }: { entry: Entry }) {
  if (entry.kind === "charge") return null;
  const boat = BOATS.find((b) => b.id === entry.id.split("@")[0])!;
  return (
    <p className="note">
      {L(<>Catalogo: {boat.loa.toLocaleString(LOCALE)} m × {boat.beam.toLocaleString(LOCALE)} m, pescaggio{" "}
      {boat.draft.toLocaleString(LOCALE)} m. In ottone lo scafo parametrico su cui gira il calcolo del danno.</>, <>Catalogue: {boat.loa.toLocaleString(LOCALE)} m × {boat.beam.toLocaleString(LOCALE)} m, draught {boat.draft.toLocaleString(LOCALE)} m. In brass, the parametric hull on which the damage is calculated.</>)}
    </p>
  );
}

/** Riposiziona la camera quando cambia il modello, senza ricreare il Canvas (e il contesto WebGL). */
function FitCamera({ size }: { size: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  useEffect(() => {
    camera.position.set(size * 0.55, size * 0.28, size * 0.75);
    camera.near = size / 500;
    camera.far = size * 20;
    camera.updateProjectionMatrix();
    if (controls) {
      controls.target.set(0, 0, 0);
      controls.update();
    } else camera.lookAt(0, 0, 0);
  }, [camera, controls, size]);
  return null;
}

class GlBoundary extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  render() {
    return this.state.bad ? <p className="note">{L("Vista 3D non disponibile in questo browser.", "3D view not available in this browser.")}</p> : this.props.children;
  }
}

export function ModelGallery() {
  const [key, setKey] = useState(`${ENTRIES[1].kind}:${ENTRIES[1].id}`);
  const [overlay, setOverlay] = useState(false);
  const entry = ENTRIES.find((e) => `${e.kind}:${e.id}` === key) ?? ENTRIES[0];
  const d = entry.size;
  // Stessi materiali dello Studio, senza danno né acqua.
  const look = useMemo(() => {
    const l = createLook();
    l.uGrit.value = 1;
    return l;
  }, []);
  const damage = useMemo(() => createDamageUniforms(), []);
  return (
    <section className="gallery">
      <div className="gallery-bar">
        <label className="field">
          <span>{L("Modello", "Model")}</span>
          <select className="select" value={key} onChange={(e) => setKey(e.target.value)}>
            <optgroup label={L("Battelli", "Boats")}>
              {ENTRIES.filter((e) => e.kind === "boat").map((e) => (
                <option key={e.id} value={`boat:${e.id}`}>{e.label}</option>
              ))}
            </optgroup>
            <optgroup label={L("Ordigni", "Weapons")}>
              {ENTRIES.filter((e) => e.kind === "charge").map((e) => (
                <option key={e.id} value={`charge:${e.id}`}>{e.label}</option>
              ))}
            </optgroup>
          </select>
        </label>
        {entry.kind === "boat" && (
          <button type="button" className="chip" data-on={overlay} onClick={() => setOverlay(!overlay)}>
            {L("Scafo di calcolo", "Calculation hull")}
          </button>
        )}
      </div>
      <div className="gallery-view">
        <GlBoundary>
          <Canvas camera={{ fov: 38 }} dpr={[1, 1.6]}>
            <FitCamera size={d} />
            <color attach="background" args={["#1a2420"]} />
            <LookContext.Provider value={look}>
            <Environment mode="controllo" look={look} depth={() => 0} />
            <directionalLight position={[d, d * 1.5, d * 0.8]} intensity={1.9} />
            <directionalLight position={[-d, d * 0.4, -d]} intensity={0.7} />
            <Suspense fallback={null}>
              {entry.kind === "boat" ? <BoatModel boatId={entry.id.split("@")[0]} era={entry.era} damage={damage} look={look} /> : <ChargePreview id={entry.id} />}
            </Suspense>
            {entry.kind === "boat" && overlay && <CalcHull boatId={entry.id.split("@")[0]} />}
            </LookContext.Provider>
            <OrbitControls makeDefault enableDamping />
          </Canvas>
        </GlBoundary>
      </div>
      <Dimensions entry={entry} />
    </section>
  );
}
