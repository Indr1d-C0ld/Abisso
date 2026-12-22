import { L, LOCALE } from "@/i18n/lang";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ChargeModel } from "@/components/abisso/ChargeModel";
import { chargeModelFor } from "@/components/abisso/chargeModels";
import { coleMPa, LEVEL_THRESHOLDS, n, SOUND_MPS, uOfEffect, type SimResult } from "@/sim/model";
import type { ResponseReport } from "@/sim/response";
import {
  bubbleRise,
  chargeState,
  displayToReal,
  type Timeline,
} from "@/sim/timeline";
import { visualTime } from "@/render/clock";
import { AirBomb } from "@/render/effects/AirAttack";
import { orientBomb } from "@/render/effects/aircraft";
import { jetGeometry, jetMaterial } from "@/render/effects/jet";
import { PLUME_RATIO } from "@/render/effects/plumeJets";
import { useLook } from "@/render/look";
import { usePlayer } from "@/render/player";
import { SEA_GLSL } from "@/render/water/sea";
import { hydroAt } from "@/sim/hydrostatics";

/**
 * Effetti della ricostruzione nel tempo. Tutto è guidato dalla linea del tempo
 * (src/sim/timeline.ts) e dall'orologio del lettore: nessuna durata inventata qui, salvo
 * le durate a schermo del lampo (0,45 s) dichiarate sotto.
 */

const YIELD_COLOR = { full: "#b5523a", mechanical: "#c6a15a", none: "#8a8070" } as const;

const realNow = (tl: Timeline) => displayToReal(tl, usePlayer.getState().t);

const ISO_COLOR: Record<string, string> = { rottura: "#2a1814", allagamento: "#b5523a", falle: "#d4783a", scossa: "#c6a15a" };
const ISO_OPACITY = [0.2, 0.12, 0.08, 0.05];

/** Cariche in discesa con deriva e rotazione; lo scoppio pieno le consuma. */
export function Charges({
  timeline,
  result,
  weaponId,
  spheres,
}: {
  timeline: Timeline;
  result: SimResult;
  weaponId: string;
  spheres: boolean;
}) {
  const model = chargeModelFor(weaponId);
  const look = useLook();
  const refs = useRef<(THREE.Group | null)[]>([]);
  const rings = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = realNow(timeline);
    // Il punto di scoppio resta nell'acqua: se il battello cambia quota, si allontana.
    const shift = hydroAt(timeline.hydro, t).depth - timeline.surfaceY;
    timeline.tracks.forEach((tr, i) => {
      const g = refs.current[i];
      if (!g) return;
      const s = chargeState(tr, t);
      g.position.set(...s.pos);
      g.visible = s.visible;
      if (tr.air) orientBomb(g, tr, t, i);
      // Rotolamento lento durante la discesa (resa).
      else g.rotation.set(t * 0.35 + i, t * 0.2, t * 0.27 + i * 0.5);
      const ring = rings.current[i];
      if (ring) {
        ring.visible = s.arrived && look.uAbove.value < 0.5;
        ring.position.y = tr.end[1] + shift;
      }
    });
  });
  const drawn = useMemo(() => {
    const live = result.charges.filter((c) => c.yield === "full").sort((a, b) => a.slantPh - b.slantPh);
    return live.length > 6 ? live.slice(0, 4) : live;
  }, [result]);
  return (
    <group>
      {timeline.tracks.map((tr, i) => {
        const sphere = (
          <mesh>
            <sphereGeometry args={[tr.yield === "none" ? 0.28 : 0.55, 12, 10]} />
            <meshStandardMaterial color={YIELD_COLOR[tr.yield]} roughness={0.45} />
          </mesh>
        );
        return (
          <group key={tr.id}>
            <group ref={(g) => void (refs.current[i] = g)}>
              {tr.air ? (
                <AirBomb weaponId={weaponId} track={tr} timeline={timeline} />
              ) : model ? (
                <Suspense fallback={sphere}>
                  <ChargeModel model={model} chargeId={tr.id} position={[0, 0, 0]} />
                </Suspense>
              ) : (
                sphere
              )}
            </group>
            {/* Anello dell'esito, al punto di scoppio, dopo l'arrivo. */}
            <group ref={(g) => void (rings.current[i] = g)} position={tr.end} visible={false}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.62, 0.035, 8, 40]} />
                <meshBasicMaterial color={YIELD_COLOR[tr.yield]} />
              </mesh>
            </group>
          </group>
        );
      })}
      {/* Isosuperfici del campo di gravità sul Druckkörper: una sfera per soglia, raggio
          u(s) · rSplit, con u inversa della curva degli effetti. */}
      {spheres &&
        drawn.map((c, ci) =>
          LEVEL_THRESHOLDS.map((th, k) => {
            const r = Math.max(0.8, c.rSplit * uOfEffect(th.s));
            return (
              <group key={`${c.id}-${th.level}`} position={[c.x, c.y, c.z]}>
                <mesh renderOrder={5 + k}>
                  <sphereGeometry args={[r, 40, 24]} />
                  <meshBasicMaterial color={ISO_COLOR[th.level]} transparent opacity={ISO_OPACITY[k]} depthWrite={false} side={THREE.DoubleSide} />
                </mesh>
                {[
                  [Math.PI / 2, 0, 0],
                  [0, 0, 0],
                ].map((rot, j) => (
                  <mesh key={j} rotation={rot as [number, number, number]}>
                    <torusGeometry args={[r, 0.04, 6, 96]} />
                    <meshBasicMaterial color={ISO_COLOR[th.level]} transparent opacity={0.85} />
                  </mesh>
                ))}
                {ci === 0 && (
                  <Html position={[0, r, 0]} center distanceFactor={60} className="wave-tag" zIndexRange={[5, 0]}>
                    {th.label} · {n(r, 1)} m
                  </Html>
                )}
              </group>
            );
          }),
        )}
    </group>
  );
}

/**
 * Fronti d'urto: raggio = 1 490 m/s × tempo dallo scoppio, nel tempo reale. Il segmento
 * "onda" della linea del tempo li rallenta di centinaia di volte.
 */
export function ShockFronts({
  timeline,
  result,
  subtle,
  hit,
}: {
  timeline: Timeline;
  result: SimResult;
  subtle: boolean;
  /** Punto del Druckkörper più vicino allo scoppio principale, per l'etichetta. */
  hit: [number, number, number] | null;
}) {
  const live = timeline.tracks.filter((t) => t.yield === "full").slice(0, 8);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const tag = useRef<HTMLDivElement>(null);
  const reach = result.wave.reachM;
  // In Atlantico il fronte è acqua compressa: trasparente, brilla solo di taglio sul bordo. La
  // piega dell'immagine la fa ShockLens.
  const rim = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uReach: { value: 1 } },
        vertexShader:
          "varying vec3 vN; varying vec3 vV; varying float vR; void main() { vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = normalize( -mv.xyz ); vR = length( modelMatrix[0].xyz ); gl_Position = projectionMatrix * mv; }",
        fragmentShader:
          "uniform float uReach; varying vec3 vN; varying vec3 vV; varying float vR; void main() { float f = 1.0 - abs( dot( vN, vV ) ); float a = ( 0.55 * pow( f, 7.0 ) + 0.03 * f ) * pow( max( 0.0, 1.0 - vR / uReach ), 0.8 ); gl_FragColor = vec4( vec3( 0.75, 1.0, 1.0 ) * a, 1.0 ); }",
      }),
    [],
  );
  useEffect(() => () => rim.dispose(), [rim]);
  useEffect(() => {
    rim.uniforms.uReach.value = reach;
  }, [rim, reach]);
  const primary = useMemo(() => [...live].sort((a, b) => a.slantPh - b.slantPh)[0] ?? null, [live]);
  useFrame(() => {
    const t = realNow(timeline);
    live.forEach((tr, i) => {
      const m = refs.current[i];
      if (!m) return;
      const r = (t - tr.tEnd) * SOUND_MPS;
      m.visible = r > 0 && r < reach;
      if (!m.visible) return;
      m.scale.setScalar(Math.max(0.3, r));
      const u = r / reach;
      if (!subtle) (m.material as THREE.MeshBasicMaterial).opacity = 0.45 * Math.pow(1 - u, 0.55);
    });
    if (tag.current && primary) {
      const r = (t - primary.tEnd) * SOUND_MPS;
      const show = r > 0 && r < reach;
      tag.current.style.opacity = show ? "1" : "0";
      if (show) {
        const ms = (r / SOUND_MPS) * 1000;
        const p = coleMPa(result.weq, r);
        tag.current.textContent =
          r < 1
            ? L("Campo vicino: Cole non vale sotto il metro", "Near field: Cole does not hold below one metre")
            : `${ms.toLocaleString(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} ms · ${p.toLocaleString(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MPa${r >= primary.slantPh ? L(" · sul cilindro", " · on the cylinder") : ""}`;
      }
    }
  });
  return (
    <group>
      {live.map((tr, i) => (
        <mesh key={tr.id} ref={(m) => void (refs.current[i] = m)} position={tr.end} visible={false}>
          <sphereGeometry args={[1, subtle ? 128 : 28, subtle ? 96 : 18]} />
          {subtle ? (
            <primitive object={rim} attach="material" />
          ) : (
            <meshBasicMaterial color="#c6a15a" wireframe transparent depthWrite={false} />
          )}
        </mesh>
      ))}
      {hit && primary && (
        <Html position={[hit[0], hit[1] + 1.2, hit[2]]} center sprite distanceFactor={55} style={{ pointerEvents: "none" }}>
          <div className="wave-tag" ref={tag} style={{ opacity: 0 }} />
        </Html>
      )}
    </group>
  );
}

/**
 * Getto della bolla al primo collasso, nella direzione del vettore di anisotropia
 * (galleggiamento + scafo + superficie, Supponen et al. 2016). Verso lo scafo arriva fino
 * alla lamiera; verso l'alto o il basso si allunga di un raggio e mezzo.
 */
export function Jets({ timeline, report }: { timeline: Timeline; report: ResponseReport }) {
  const items = useMemo(
    () =>
      report.charges
        .filter((r) => r.bubble.zetaMag >= 1e-3 || r.bubble.regime.startsWith("scafo"))
        .map((r) => {
          const tr = timeline.tracks.find((t) => t.id === r.id)!;
          const z = r.bubble.zeta;
          const m = Math.hypot(...z) || 1;
          const dir = new THREE.Vector3(z[0] / m, z[1] / m, z[2] / m);
          const toHull = r.bubble.regime.startsWith("scafo");
          return { r, tr, dir, toHull };
        })
        // Una bolla che ha già sfogato in aria non collassa e non fa getto.
        .filter((x) => !x.tr.vents),
    [timeline, report],
  );
  const look = useLook();
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const geo = useMemo(() => jetGeometry(), []);
  const mats = useMemo(() => items.map((_, i) => jetMaterial(look, 5.1 * i + 2.3)), [items, look]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  useFrame(() => {
    const t = realNow(timeline);
    items.forEach(({ r, tr, dir, toHull }, i) => {
      const g = refs.current[i];
      if (!g) return;
      const tc = tr.tEnd + tr.periodS;
      const span = 0.18 * tr.periodS;
      const k = (t - (tc - 0.05 * tr.periodS)) / span;
      g.visible = k > 0 && k < 1.6 && look.uAbove.value < 0.5;
      if (!g.visible) return;
      const origin = new THREE.Vector3(tr.end[0], tr.end[1] + bubbleRise(tr, t - tr.tEnd), tr.end[2]);
      const full = toHull ? origin.distanceTo(new THREE.Vector3(...r.hullPoint)) : 1.5 * tr.bubbleR;
      const len = Math.max(0.2, full * Math.min(1, k));
      g.position.copy(origin);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const wide = Math.max(0.16, tr.bubbleR * 0.2);
      g.scale.set(wide, len, wide);
      const u = mats[i].uniforms;
      u.uLen.value = len / wide;
      u.uT.value = visualTime();
      u.uAlpha.value = Math.min(1, k * 5) * Math.max(0, 1 - Math.max(0, k - 1) / 0.6);
    });
  });
  return (
    <group>
      {items.map(({ r }, i) => (
        <mesh key={r.id} ref={(m) => void (refs.current[i] = m)} geometry={geo} material={mats[i]} visible={false} renderOrder={8} />
      ))}
    </group>
  );
}

/** Raggio disegnato della cupola: oltre, il profilo di Mellor vale meno di un decimo. */
function domeRadius(depth: number) {
  return Math.min(160, Math.max(12, depth * 2.8));
}

/**
 * Cupola di spruzzo in superficie (Mellor 1986, eq. 15): velocità iniziale 2 P_m / (ρ c)
 * sulla verticale, profilo radiale (1 + (r/d)²)^−1,07, poi caduta balistica. Parte quando
 * l'onda d'urto raggiunge la superficie. Solo se il tipo di eruzione è visibile.
 */
export function SurfaceDome({ timeline, report, surfaceY }: { timeline: Timeline; report: ResponseReport; surfaceY: number }) {
  const s = report.surface;
  const track = useMemo(() => {
    const live = timeline.tracks.filter((t) => t.yield === "full");
    return live.length ? live.reduce((a, b) => (a.end[1] > b.end[1] ? a : b)) : null;
  }, [timeline]);
  const depth = track ? surfaceY - track.end[1] : 0;
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uH: { value: 0 }, uD: { value: Math.max(1, depth) }, uR: { value: domeRadius(depth) }, uTau: { value: 0 }, uAbove: { value: 0 } },
        vertexShader: /* glsl */ `
          ${SEA_GLSL}
          uniform float uH;
          uniform float uD;
          uniform float uTau;
          uniform float uAbove;
          varying float vLift;
          varying vec2 vP;
          void main() {
            float r = length(position.xy);
            float prof = pow(1.0 + (r / uD) * (r / uD), -1.07);
            vP = position.xy;
            // L'acqua proiettata si rompe: getti di altezza diversa attorno al profilo medio.
            float jet = mix(1.0, 0.55 + 0.9 * seaFbm(position.xy * 0.55), uAbove);
            vLift = uH * prof;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, vLift * jet * uAbove, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${SEA_GLSL}
          uniform float uR;
          uniform float uTau;
          uniform float uAbove;
          varying float vLift;
          varying vec2 vP;
          void main() {
            // Spruzzo, non un disco: grana che si dirada verso il bordo e col passare del tempo.
            float r = length(vP) / uR;
            float grain = seaFbm(vP * 1.1 + vec2(0.0, uTau * 1.5)) * 0.65 + seaFbm(vP * 4.0) * 0.35;
            float cover = smoothstep(0.6, 3.0, vLift) * (1.0 - smoothstep(0.35, 0.95, r));
            float a = smoothstep(0.62 - 0.42 * cover, 0.80 - 0.32 * cover, grain) * cover;
            if (a < 0.01) discard;
            // Da sotto se ne vede solo la schiuma, attraverso la superficie.
            vec3 col = mix(vec3(0.42, 0.52, 0.56), vec3(0.78, 0.84, 0.86), grain);
            gl_FragColor = vec4(mix(vec3(0.45, 0.72, 0.75), col, uAbove), a * mix(0.34, 0.62, uAbove));
          }`,
      }),
    [depth],
  );
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    if (!s || !track || !ref.current) return;
    const tau = realNow(timeline) - (track.tEnd + depth / SOUND_MPS);
    const h = tau > 0 ? Math.max(0, s.domeMps * tau - 4.905 * tau * tau) : 0;
    material.uniforms.uH.value = h;
    material.uniforms.uTau.value = tau;
    material.uniforms.uAbove.value = camera.position.y > surfaceY ? 1 : 0;
    ref.current.visible = h > 0.01;
  });
  // Vicino alla superficie l'acqua non fa più una cupola: ci pensano le colonne (Plumes).
  if (!s || !s.visible || !track || s.ratio <= PLUME_RATIO) return null;
  const R = domeRadius(depth);
  return (
    <mesh ref={ref} position={[track.end[0], surfaceY + 0.05, track.end[2]]} rotation={[-Math.PI / 2, 0, 0]} material={material} visible={false}>
      <ringGeometry args={[0.01, R, 128, 48]} />
    </mesh>
  );
}
