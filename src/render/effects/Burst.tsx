import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { visualTime } from "@/render/clock";
import { hash, particleGeometry, particleMaterial, pointScale } from "@/render/effects/particles";
import { LOOK_GLSL, useLook, type Look } from "@/render/look";
import { usePlayer } from "@/render/player";
import { hydroAt } from "@/sim/hydrostatics";
import { bubbleRadius, bubbleRise, chargeState, displayToReal, realToDisplay, type ChargeTrack, type Timeline } from "@/sim/timeline";

/** Durata del lampo a schermo, s: qualunque sia il rallentamento, deve potersi vedere. */
export const FLASH_SCREEN_S = 0.6;
const MAX_LIVE = 8;

const now = (tl: Timeline) => displayToReal(tl, usePlayer.getState().t);
const shiftOf = (tl: Timeline, t: number) => hydroAt(tl.hydro, t).depth - tl.surfaceY;
const bursts = (tl: Timeline) => tl.tracks.filter((t) => t.yield === "full");

/**
 * Lampo: nucleo incandescente che si raffredda dal bianco al rosso, frastagliato, e una luce
 * vera che illumina lo scafo. Una sola luce per tutta la scena, spostata sullo scoppio in
 * corso (cambiare il numero di luci farebbe ricompilare ogni materiale).
 */
export function Flash({ timeline }: { timeline: Timeline }) {
  const look = useLook();
  const live = useMemo(() => bursts(timeline), [timeline]);
  const at = useMemo(() => live.map((t) => realToDisplay(timeline, t.tEnd)), [live, timeline]);
  const light = useRef<THREE.PointLight>(null);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const mats = useMemo(
    () =>
      live.slice(0, MAX_LIVE).map(
        () =>
          new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: { ...look, uK: { value: 0 } },
            vertexShader: "varying vec2 vQ; void main() { vQ = position.xy; vec4 c = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); float s = length( modelMatrix[0].xyz ); gl_Position = projectionMatrix * ( c + vec4( position.xy * s, 0.0, 0.0 ) ); }",
            fragmentShader: /* glsl */ `
              ${LOOK_GLSL}
              varying vec2 vQ;
              uniform float uK;
              void main() {
                float r = length( vQ );
                float th = atan( vQ.y, vQ.x );
                float n = lkFbm( vec3( cos( th ) * 1.6, sin( th ) * 1.6, uK * 2.0 ) );
                float core = smoothstep( 0.42 + 0.22 * n, 0.05, r );
                float halo = exp( -r * r * 5.0 );
                vec3 hot = mix( vec3( 7.0, 7.2, 7.5 ), mix( vec3( 7.0, 3.6, 1.1 ), vec3( 2.4, 0.5, 0.12 ), smoothstep( 0.35, 0.9, uK ) ), smoothstep( 0.05, 0.4, uK ) );
                float fade = pow( 1.0 - uK, 1.6 );
                gl_FragColor = vec4( hot * core * fade + vec3( 0.55, 1.0, 1.0 ) * halo * fade * 0.8, 1.0 ) * smoothstep( 1.0, 0.75, r );
              }`,
          }),
      ),
    [live, look],
  );
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  useFrame(() => {
    const d = usePlayer.getState().t;
    let best = 0;
    mats.forEach((mat, i) => {
      const m = refs.current[i];
      const tr = live[i];
      if (!m) return;
      const k = (d - at[i]) / FLASH_SCREEN_S;
      m.visible = k >= 0 && k < 1 && look.uAbove.value < 0.5;
      if (!m.visible) return;
      mat.uniforms.uK.value = k;
      m.scale.setScalar(Math.max(3, tr.bubbleR * 1.6) * (0.55 + 0.7 * Math.sqrt(k)));
      const power = Math.pow(1 - k, 2.2);
      if (power > best && light.current) {
        best = power;
        light.current.position.set(...tr.end);
        light.current.color.setRGB(1, 0.62 + 0.36 * power, 0.32 + 0.6 * power);
      }
    });
    if (light.current) light.current.intensity = best * 5200;
  });
  return (
    <group>
      <pointLight ref={light} intensity={0} decay={1.9} distance={90} />
      {mats.map((m, i) => (
        <mesh key={live[i].id} ref={(o) => void (refs.current[i] = o)} position={live[i].end} material={m} visible={false} renderOrder={12}>
          <planeGeometry args={[2, 2]} />
        </mesh>
      ))}
    </group>
  );
}

function gasMaterial(look: Look, seed: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: { ...look, uSeed: { value: seed }, uRough: { value: 0.04 }, uFoam: { value: 0 }, uHeat: { value: 0 }, uAlpha: { value: 1 }, uT: { value: 0 } },
    vertexShader: /* glsl */ `
      ${LOOK_GLSL}
      uniform float uSeed;
      uniform float uRough;
      uniform float uT;
      varying vec3 vW;
      varying vec3 vO;
      varying float vRidge;
      void main() {
        // Instabilità di Rayleigh–Taylor: liscia quando la bolla è grande, a dita quando rimbalza.
        vec3 q = position * 2.1 + uSeed;
        float n = lkFbm( q + vec3( 0.0, uT * 0.25, 0.0 ) ) - 0.5;
        float f = lkNoise( position * 7.0 + uSeed + uT * 0.35 ) - 0.5;
        float big = lkNoise( position * 1.1 + uSeed * 2.0 + uT * 0.15 ) - 0.5;
        vRidge = n + f * 0.5;
        vec3 p = position * ( 1.0 + uRough * ( n * 2.0 + f * 0.7 ) + 0.10 * big );
        vO = position;
        vec4 w = modelMatrix * vec4( p, 1.0 );
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${LOOK_GLSL}
      uniform float uSeed;
      uniform float uRough;
      uniform float uFoam;
      uniform float uHeat;
      uniform float uAlpha;
      uniform float uT;
      varying vec3 vW;
      varying vec3 vO;
      varying float vRidge;
      void main() {
        // Il gas che buca la superficie è uscito: fuori dall'acqua non c'è più una bolla.
        if ( uWet > 0.5 && vW.y > uSurfaceY - 0.15 ) discard;
        vec3 V = normalize( cameraPosition - vW );
        vec3 N = normalize( cross( dFdx( vW ), dFdy( vW ) ) );
        if ( dot( N, V ) < 0.0 ) N = -N;
        // La faccetta si addolcisce con la normale della sfera, più il tremolio fine.
        vec3 ripple = vec3( lkNoise( vO * 15.0 + uT * 0.5 ), lkNoise( vO * 15.0 + 7.0 ), lkNoise( vO * 15.0 + 13.0 - uT * 0.5 ) ) - 0.5;
        N = normalize( mix( N, normalize( vO ), 0.45 ) + ripple * ( 0.55 + uRough * 1.5 ) );
        float facing = clamp( dot( N, V ), 0.0, 1.0 );
        // Dall'acqua verso il gas oltre 48,6° la riflessione è totale: il bordo è uno specchio.
        float mirror = smoothstep( 0.72, 0.50, facing );
        vec3 R = reflect( -V, N );
        vec3 env = uWet > 0.5 ? lkWaterDir( R ) * 1.25 + vec3( 0.32, 0.55, 0.56 ) * smoothstep( 0.55, 0.95, R.y ) * exp( -( uSurfaceY - vW.y ) / 45.0 )
                              : mix( vec3( 0.42, 0.45, 0.45 ), vec3( 0.95 ), smoothstep( -0.4, 0.9, R.y ) );
        // Dentro: prodotti dell'esplosione, scuri per il carbonio, e vapore.
        vec3 gas = mix( vec3( 0.050, 0.055, 0.055 ), vec3( 0.16, 0.19, 0.19 ), lkFbm( vO * 2.4 + uSeed + uT * 0.12 ) );
        float froth = lkFbm( vO * 6.0 + uSeed + vec3( 0.0, uT * 0.4, 0.0 ) );
        float foam = smoothstep( 0.60 - 0.26 * uFoam, 0.86 - 0.16 * uFoam, froth + vRidge * 0.35 );
        vec3 white = ( uWet > 0.5 ? uWaterCol * 1.2 + vec3( 0.30, 0.42, 0.43 ) : vec3( 0.86 ) ) * ( 0.55 + 0.55 * clamp( N.y * 0.5 + 0.5, 0.0, 1.0 ) );
        vec3 c = mix( gas, env, mirror );
        c = mix( c, white, foam * 0.85 );
        c += vec3( 5.0, 1.7, 0.35 ) * uHeat * ( 0.35 + 0.65 * facing ) * ( 0.35 + 0.9 * lkFbm( vO * 1.6 + uSeed ) );
        float spec = pow( max( dot( R, normalize( vec3( 0.12, 0.95, 0.3 ) ) ), 0.0 ), 90.0 );
        c += vec3( 0.9, 1.0, 1.0 ) * spec * ( uWet > 0.5 ? exp( -( uSurfaceY - vW.y ) / 35.0 ) : 0.8 );
        float a = mix( 0.62, 0.94, mirror );
        a = max( a, foam * 0.92 );
        a = max( a, uHeat );
        if ( uWet > 0.5 && uAbove < 0.5 ) c = lkThroughWater( c, vW - cameraPosition );
        gl_FragColor = vec4( c, a * uAlpha );
      }`,
  });
}

/**
 * Bolla di gas: raggio, periodi e risalita dal modello (src/sim/timeline.ts); la superficie è
 * resa. Grande e quasi liscia al massimo, ruvida e schiumosa quando si contrae e rimbalza;
 * dopo ogni ciclo resta meno gas compatto e più nuvola di bollicine.
 */
export function GasBubbles({ timeline }: { timeline: Timeline }) {
  const look = useLook();
  const live = useMemo(() => bursts(timeline).filter((t) => t.bubbleR > 0).slice(0, MAX_LIVE), [timeline]);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const mats = useMemo(() => live.map((_, i) => gasMaterial(look, 3.7 * i + 1.3)), [live, look]);
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, live.length > 3 ? 24 : 48), [live.length]);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(() => {
    const t = now(timeline);
    live.forEach((tr, i) => {
      const m = refs.current[i];
      if (!m) return;
      const tau = t - tr.tEnd;
      const r = bubbleRadius(tr, tau);
      // Da fuori la superficie increspata nasconde la bolla: si vedono solo le colonne.
      m.visible = r > 0 && look.uAbove.value < 0.5;
      if (!m.visible) return;
      m.scale.setScalar(r);
      m.position.set(tr.end[0], tr.end[1] + bubbleRise(tr, tau), tr.end[2]);
      const u = mats[i].uniforms;
      const small = 1 - THREE.MathUtils.clamp(r / tr.bubbleR, 0, 1);
      const cycle = tau / Math.max(0.01, tr.periodS);
      u.uRough.value = 0.022 + 0.30 * Math.pow(small, 1.5) * (cycle > 0.4 ? 1 : 0.4) + 0.045 * Math.min(2, cycle);
      u.uFoam.value = THREE.MathUtils.clamp(0.16 * cycle + (cycle > 0.4 ? small * 0.7 : 0), 0, 1.2);
      u.uHeat.value = Math.exp(-tau / (0.022 * Math.max(0.2, tr.periodS)));
      u.uAlpha.value = 1 - THREE.MathUtils.smoothstep(cycle, 1.6, 2.5) * 0.75;
      u.uT.value = visualTime();
    });
  });
  return (
    <group>
      {live.map((tr, i) => (
        <mesh key={tr.id} ref={(m) => void (refs.current[i] = m)} geometry={geo} material={mats[i]} visible={false} renderOrder={6} />
      ))}
    </group>
  );
}

const CLOUD = 1500;

/**
 * Nuvola di bollicine: nasce quando la bolla si contrae, si allarga e sale alla velocità dei
 * grappoli piccoli (0,3–0,6 m/s, resa) finché si disperde.
 */
export function BubbleCloud({ timeline }: { timeline: Timeline }) {
  const look = useLook();
  const { size, viewport } = useThree();
  const live = useMemo(() => bursts(timeline).filter((t) => t.bubbleR > 0).slice(0, 5), [timeline]);
  const geo = useMemo(() => particleGeometry(CLOUD * Math.max(1, live.length)), [live.length]);
  const mat = useMemo(() => particleMaterial("aria", look), [look]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  const ref = useRef<THREE.Points>(null);
  useFrame(({ camera }) => {
    const t = now(timeline);
    const any = live.some((tr) => t > tr.tEnd + tr.periodS * 0.75 && t < tr.tEnd + 40);
    const seen = any && look.uAbove.value < 0.5;
    if (ref.current) ref.current.visible = seen;
    if (!seen) return;
    mat.uniforms.uPx.value = pointScale(camera, size.height, viewport.dpr);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const sz = geo.getAttribute("aSize") as THREE.BufferAttribute;
    const al = geo.getAttribute("aAlpha") as THREE.BufferAttribute;
    const shift = shiftOf(timeline, t);
    live.forEach((tr, k) => {
      const tau = t - tr.tEnd;
      const R = tr.bubbleR;
      for (let i = 0; i < CLOUD; i++) {
        const j = k * CLOUD + i;
        const h1 = hash(j);
        const h2 = hash(j + 0.31);
        const h3 = hash(j + 0.67);
        const birth = tr.periodS * (0.78 + 1.3 * h3 * h3);
        const age = tau - birth;
        if (age <= 0 || age > 40) {
          al.setX(j, 0);
          continue;
        }
        const th = h1 * Math.PI * 2;
        const cz = h2 * 2 - 1;
        const s = Math.sqrt(1 - cz * cz);
        const spread = R * (0.32 + 0.75 * (1 - Math.exp(-age * 1.7))) * Math.cbrt(hash(j + 0.93)) + 0.12 * Math.sqrt(age);
        const rise = bubbleRise(tr, birth) + age * (0.3 + 0.3 * h1);
        const wob = 0.05 * Math.sin(age * 5 + j);
        pos.setXYZ(j, tr.end[0] + s * Math.cos(th) * spread + wob, Math.min(timeline.surfaceY - 0.05, tr.end[1] + rise + cz * spread * 0.8) + shift, tr.end[2] + s * Math.sin(th) * spread);
        sz.setX(j, 0.018 + 0.13 * Math.pow(hash(j + 0.17), 5));
        al.setX(j, Math.min(1, age * 14) * Math.exp(-age / (5 + 9 * h2)));
      }
    });
    pos.needsUpdate = sz.needsUpdate = al.needsUpdate = true;
  });
  if (!live.length) return null;
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} visible={false} renderOrder={7} />;
}

const TRAIL = 90;

/** Scia delle cariche in discesa: l'aria intrappolata nel bidone si stacca e risale. */
export function ChargeTrails({ timeline }: { timeline: Timeline }) {
  const look = useLook();
  const { size, viewport } = useThree();
  const live = useMemo(() => timeline.tracks.slice(0, 24), [timeline]);
  const geo = useMemo(() => particleGeometry(TRAIL * live.length), [live.length]);
  const mat = useMemo(() => particleMaterial("aria", look), [look]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  const ref = useRef<THREE.Points>(null);
  useFrame(({ camera }) => {
    const t = now(timeline);
    const on = live.some((tr) => t < tr.tEnd + 2.5);
    const seen = on && look.uAbove.value < 0.5;
    if (ref.current) ref.current.visible = seen && t > 0;
    if (!seen) return;
    mat.uniforms.uPx.value = pointScale(camera, size.height, viewport.dpr);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const sz = geo.getAttribute("aSize") as THREE.BufferAttribute;
    const al = geo.getAttribute("aAlpha") as THREE.BufferAttribute;
    const LIFE = 2.6;
    live.forEach((tr: ChargeTrack, k) => {
      for (let i = 0; i < TRAIL; i++) {
        const j = k * TRAIL + i;
        const age = ((t / LIFE + hash(j)) % 1) * LIFE;
        const born = t - age;
        if (born < (tr.air?.tSplash ?? 0) || born > tr.tEnd) {
          al.setX(j, 0);
          continue;
        }
        const p = chargeState(tr, born).pos;
        const w = 0.1 + 0.11 * age;
        const a = hash(j + 0.4) * 6.283 + age * 2.4;
        pos.setXYZ(j, p[0] + Math.cos(a) * w, Math.min(timeline.surfaceY, p[1] + 0.25 + age * (0.35 + 0.3 * hash(j + 0.7))), p[2] + Math.sin(a) * w);
        sz.setX(j, 0.012 + 0.05 * Math.pow(hash(j + 0.2), 3));
        al.setX(j, Math.min(1, age * 6) * Math.pow(1 - age / LIFE, 1.3));
      }
    });
    pos.needsUpdate = sz.needsUpdate = al.needsUpdate = true;
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} visible={false} renderOrder={7} />;
}
