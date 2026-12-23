import { OrbitControls, useProgress } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CameraRig, CameraShare, EYE, GuidedCamera, type Focus } from "@/components/abisso/scene/cameras";
import { Hull } from "@/components/abisso/scene/Hull";
import { clampT } from "@/components/abisso/scene/hullMesh";
import { boatById } from "@/data/boats";
import type { AircraftId, SimInput } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { Aircraft } from "@/render/effects/AirAttack";
import { BubbleCloud, ChargeTrails, Flash, GasBubbles } from "@/render/effects/Burst";
import { Debris } from "@/render/effects/Debris";
import { oilSpread } from "@/render/effects/oil";
import { Plumes } from "@/render/effects/Plumes";
import { Charges, Jets, ShockFronts, SurfaceDome } from "@/render/effects/Reconstruction";
import { Environment } from "@/render/environment";
import { createLook, LookContext } from "@/render/look";
import { usePlayer } from "@/render/player";
import { PostFX } from "@/render/PostFX";
import { TOWER, useVisit } from "@/render/visit";
import { Atlantic } from "@/render/water/Atlantic";
import { hydroAt } from "@/sim/hydrostatics";
import type { HullProbe, SimResult } from "@/sim/model";
import { responseReport } from "@/sim/response";
import { stationRadii } from "@/sim/shape";
import type { InteriorView } from "@/state/store";
import { buildTimeline, displayToReal, samePhase, type Timeline } from "@/sim/timeline";

const Visit = lazy(() => import("@/components/abisso/scene/Visit"));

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

/** Avanza l'orologio della ricostruzione a ogni fotogramma. */
function PlayerClock() {
  useFrame((_, dt) => usePlayer.getState().tick(Math.min(dt, 0.1)));
  return null;
}

type ViewProps = {
  /** L'aereo del caso storico, se il caso lo nomina. */
  aircraft?: AircraftId;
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
  aircraft,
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
  interior: InteriorView;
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
  const visit = interior === "visita";
  const look = useMemo(() => createLook(), []);
  useLayoutEffect(() => {
    look.uWet.value = look.uGrit.value = atlantic ? 1 : 0;
    if (!atlantic) look.uAbove.value = 0;
  }, [look, atlantic]);
  const [focus, setFocus] = useState<Focus>(null);
  // Spaccato: scegliere un locale porta la camera davanti al suo fianco aperto.
  const goal = useVisit((s) => s.goal);
  const seen = useRef(goal?.n ?? 0);
  useEffect(() => {
    if (!goal || goal.n === seen.current || follow) return;
    seen.current = goal.n;
    if (interior !== "spaccato") return;
    usePlayer.getState().setGuided(false);
    const c = result.compartments.find((q) => q.id === (goal.id === TOWER ? "centrale" : goal.id));
    const hull = scene.getObjectByName("battello");
    if (!c || !hull) return;
    const tower = goal.id === TOWER;
    const x = tower ? (boat.towerAt - 0.5) * boat.loa : (c.x0 + c.x1) / 2;
    const y = tower ? boat.phDiameter / 2 + 0.9 : 0;
    const s = camera.position.z < 0 ? -1 : 1;
    const wide = Math.max(0.9, (camera as THREE.PerspectiveCamera).aspect);
    const d = tower ? 5.5 : Math.max(boat.phDiameter * 1.5, (c.x1 - c.x0) / (0.72 * wide));
    const at = hull.localToWorld(new THREE.Vector3(x, y - d * 0.06, 0));
    const from = hull.localToWorld(new THREE.Vector3(x + d * 0.1, y + d * 0.1, s * d));
    setFocus((f) => ({ x: at.x, y: at.y, z: at.z, n: (f?.n ?? 0) + 1, from: [from.x, from.y, from.z] }));
  }, [goal, interior, follow, result, boat, camera, scene]);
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
        <Atlantic depth={liveDepth} loa={boat.loa} beam={boat.beam} sea={sea} quality={quality} oil={oil} pitch={livePitch} halfHeight={mid.ry} inside={visit} />
      ) : (
        <>
          <hemisphereLight args={["#f7f4ee", "#9aa59c", 0.3]} />
          <directionalLight position={[40, 70, 30]} intensity={1.45} />
          <directionalLight position={[-28, 22, -24]} intensity={0.45} color="#f3ead8" />
          <directionalLight position={[0, -18, 20]} intensity={0.28} color="#d7c7a4" />
        </>
      )}
      <PostFX mode={finish} quality={quality} timeline={timeline} rooms={visit ? "visita" : interior === "spaccato" ? "spaccato" : null} />
      {!follow && <CameraRig cam={cam} loa={boat.loa} focus={focus} />}
      {!follow && <GuidedCamera timeline={timeline} loa={boat.loa} />}
      {visit && !follow && (
        <Suspense fallback={null}>
          <Visit boat={boat} timeline={timeline} />
        </Suspense>
      )}
      <CameraShare follow={follow} />
      <Hull boatId={boat.id} era={input.era} finish={finish} result={result} xray={xray} cut={cut} interior={interior} skin={skin} afloat={atlantic && sea} timeline={timeline} report={report} main={!follow} onHit={onHit} onFocus={(x, y, z) => setFocus((f) => ({ x, y, z, n: (f?.n ?? 0) + 1 }))}>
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
      {timeline.tracks[0]?.air && <Aircraft timeline={timeline} kind={aircraft ?? weaponById(input.weaponId).aircraft ?? "liberator"} />}
      {atlantic && sea && <Plumes timeline={timeline} weqKg={result.weq} quality={quality} />}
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
        enabled={!visit}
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
  aircraft,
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
  interior: InteriorView;
  cam: string;
  shot: number;
  finish: "controllo" | "atlantico";
  probe: HullProbe | null;
  selected: string | null;
  onHit: (x: number, y: number, z: number) => void;
  onMiss: () => void;
}) {
  return (
      <Canvas
        camera={{ position: [52, 23, 72], fov: 46, near: 0.2, far: 900 }}
        dpr={quality === "alta" ? [1, 2] : [1, 1.25]}
        frameloop={active ? "always" : "never"}
        shadows={quality === "alta" ? { type: THREE.PCFShadowMap } : false}
        gl={{ antialias: false, localClippingEnabled: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: true }}
        onCreated={({ camera }) => camera.lookAt(0, 0.4, 0)}
        onPointerMissed={() => onMiss()}
        // Toccare la vista restituisce la camera a chi guarda.
        onPointerDown={() => interior !== "visita" && usePlayer.getState().guided && usePlayer.getState().setGuided(false)}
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
          aircraft={aircraft}
          follow={follow}
          minDuration={minDuration}
          probe={probe}
          selected={selected}
          onHit={onHit}
        />
      </Canvas>
  );
}
