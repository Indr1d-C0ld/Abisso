import { useFrame } from "@react-three/fiber";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { BoatModel } from "@/components/abisso/BoatModel";
import { boatModelFor } from "@/components/abisso/boatModels";
import { Casing, Fittings } from "@/components/abisso/scene/Fittings";
import { buildOuter, buildPh, paint, plateTexture, type Wound } from "@/components/abisso/scene/hullMesh";
import { InteriorFit } from "@/components/abisso/scene/InteriorFit";
import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { visualTime } from "@/render/clock";
import { arrivalFn } from "@/render/effects/arrival";
import { HullConsequences } from "@/render/effects/Consequences";
import { Flooding } from "@/render/effects/Flooding";
import { whipAt } from "@/render/effects/whip";
import { Wreckage } from "@/render/effects/Wreckage";
import { applyBreachMask, applyDamageTime, createDamageUniforms, updateDamageUniforms } from "@/render/hullMaterial";
import { useLook } from "@/render/look";
import { usePlayer } from "@/render/player";
import { skinProbe, type SkinProbe } from "@/render/skinSurface";
import { steeringOf } from "@/render/steering";
import { swellHeight } from "@/render/water/sea";
import { KN } from "@/sim/crew";
import { crushAt, hydroAt } from "@/sim/hydrostatics";
import type { SimResult } from "@/sim/model";
import { FRAME_SPACING, petalCount, plateResponse } from "@/sim/plate";
import type { ResponseReport } from "@/sim/response";
import { stationRadii } from "@/sim/shape";
import { displayToReal, type Timeline } from "@/sim/timeline";
import type { InteriorView } from "@/state/store";

// Gli interni arredati si scaricano solo quando qualcuno li apre.
const Rooms = lazy(() => import("@/components/abisso/scene/Rooms"));

/**
 * Il centro delle ferite sta sullo scafo parametrico; il rivestimento Thrixel può essere
 * più basso o più stretto. Per ancorare i petali alla lamiera vera si cerca il punto del
 * rivestimento lungo la direzione verso l'interno (raggio da 4 m fuori).
 */
function onSkin(wounds: Wound[], probe: SkinProbe | null): Wound[] {
  if (!probe) return wounds;
  return wounds.map((w) => {
    if (w.hole <= 0) return w;
    const dir = new THREE.Vector3(0, w.iny, w.inz).normalize();
    const hit = probe(new THREE.Vector3(w.x, w.y, w.z).addScaledVector(dir, -4), dir, 9);
    return hit ? { ...w, x: hit.x, y: hit.y, z: hit.z } : w;
  });
}

export function Hull({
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
  main,
  children,
}: {
  boatId: string;
  era: SimInput["era"];
  finish: "controllo" | "atlantico";
  result: SimResult;
  xray: boolean;
  cut: boolean;
  interior: InteriorView;
  /** Rivestimento Thrixel al posto del fasciame parametrico (che resta per il clic). */
  skin: boolean;
  /** Con il mare acceso lo scafo emerso segue le onde lunghe. */
  afloat: boolean;
  onHit: (x: number, y: number, z: number) => void;
  /** Doppio clic: la camera si avvicina al punto. */
  onFocus: (x: number, y: number, z: number) => void;
  timeline: Timeline;
  report: ResponseReport;
  /** Falso nella seconda vista del confronto. */
  main: boolean;
  children?: ReactNode;
}) {
  const outer = useMemo(() => buildOuter(boatId), [boatId]);
  const intact = useMemo(() => buildOuter(boatId), [boatId]);
  const ph = useMemo(() => buildPh(boatId), [boatId]);
  const plate = useMemo(() => plateTexture(finish), [finish]);
  const damage = useMemo(() => createDamageUniforms(), []);
  const [wounds, setWounds] = useState<Wound[]>([]);
  const [phWounds, setPhWounds] = useState<Wound[]>([]);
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
    setPhWounds(paint(ph, result.charges, "ph").map((x, i) => ({ ...x, petals: petalCount(`${x.chargeId}-${i}`), phase: (i * 2.399963) % (2 * Math.PI) })));
    setWounds(w);
    updateDamageUniforms(damage, result.charges, w, finish);
    damage.uFrameS.value = FRAME_SPACING[boatNow.family].m;
  }, [outer, ph, result, damage, finish, boatId]);
  const clip = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.05)], []);
  const none = useMemo<THREE.Plane[]>(() => [], []);
  // Spaccato: si toglie il fianco dalla parte di chi guarda, e il piano si gira con la camera.
  const side = useRef<1 | -1>(1);
  const near = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.02)], []);
  const furnished = interior === "spaccato" || interior === "visita";
  const planes = cut ? clip : interior === "spaccato" ? near : none;
  const boat = boatById(boatId);
  const ghost = xray || interior === "schema";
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
  // Alle estremità lo scafo è stretto: il fondo buio degli squarci resta dentro la sezione.
  const within = useCallback(
    (x: number) => {
      const q = stationRadii(boat, x / boat.loa + 0.5);
      return { half: q.rx * 0.8, top: q.deck * 0.85, bottom: -q.ry * 0.8 };
    },
    [boat],
  );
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
  const steering = useMemo(() => (skinObj ? steeringOf(skinObj) : null), [skinObj]);
  useFrame(({ camera }) => {
    const tReal = displayToReal(timeline, usePlayer.getState().t);
    const z = camera.position.z;
    if (Math.abs(z) > 1.5) side.current = z > 0 ? 1 : -1;
    near[0].normal.z = -side.current;
    applyDamageTime(damage, arrival);
    damage.uLoa.value = boatById(boatId).loa;
    damage.uWhip.value = whipAt(report, timeline, tReal);
    damage.uCrush.value = crushAt(timeline.hydro, tReal);
    steering?.update(hydroAt(timeline.hydro, tReal), usePlayer.getState().t, boat.speedSub * KN);
    if (shards.current) shards.current.visible = interior !== "visita" && wounds.some((w) => arrival(w.chargeId) > 0.5);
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
      name="battello"
      onClick={(e) => {
        e.stopPropagation();
        if (interior === "visita") return;
        const p = local(e.point);
        onHit(p.x, p.y, p.z);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (interior === "visita") return;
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
          opacity={ghost ? (interior === "schema" ? 0.12 : 0.28) : 1}
          depthWrite={!ghost}
          side={THREE.DoubleSide}
          clippingPlanes={planes}
          visible={!showSkin}
        />
      </mesh>
      {!furnished && (ghost || cut || (open && !wantSkin)) && (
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
      {open && showSkin && !cut && !furnished && <mesh geometry={ph} dispose={null} material={phBreach} />}
      {wantSkin && (
        <Suspense fallback={null}>
          <BoatModel boatId={boat.id} era={era} damage={damage} look={look} planes={planes} onReady={onReady} />
        </Suspense>
      )}
      <group ref={shards}>
        <Wreckage hollow={furnished} within={within} wounds={wounds} planes={planes} probe={probeSkin} frame={FRAME_SPACING[boat.family].m} />
      </group>
      {interior === "schema" && <InteriorFit boatId={boat.id} result={result} planes={planes} timeline={timeline} />}
      {furnished && (
        <Suspense fallback={null}>
          <Rooms
            boat={boat}
            result={result}
            timeline={timeline}
            damage={damage}
            look={look}
            wounds={phWounds}
            arrival={arrival}
            visit={interior === "visita"}
            side={side}
            finish={finish}
            frame={FRAME_SPACING[boat.family].m}
            main={main}
            first={boat.compartments.findIndex((c) => c.id === "centrale")}
          />
        </Suspense>
      )}
      {(ghost || cut) && !furnished && <Flooding boat={boat} result={result} timeline={timeline} track={timeline.hydro} planes={planes} />}
      <HullConsequences result={result} timeline={timeline} wounds={petalWounds} loa={boat.loa} />
      {!showSkin && <Casing boatId={boat.id} finish={finish} planes={planes} />}
      {!showSkin && <Fittings boatId={boat.id} era={era} charges={result.charges} eraCut={planes} />}
      {children}
    </group>
  );
}
