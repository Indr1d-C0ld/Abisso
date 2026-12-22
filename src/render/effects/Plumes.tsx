import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { jetsOf } from "@/render/effects/plumeJets";
import { hash, pointScale } from "@/render/effects/particles";
import { LOOK_GLSL, useLook, type Look } from "@/render/look";
import { usePlayer } from "@/render/player";
import { displayToReal, type Timeline } from "@/sim/timeline";

/**
 * Colonne d'acqua degli scoppi vicini alla superficie, e spruzzi delle bombe che entrano in
 * mare. Quando il rapporto profondità / raggio della bolla è sotto PLUME_RATIO la fonte [M86]
 * parla di pennacchi e colonne, non più di una cupola. La velocità iniziale è quella della
 * cupola (Mellor, eq. 15); forma, freno dell'aria e durata sono resa.
 */
const COUNT = { alta: 9000, media: 3200 } as const;
const MAX_PLUMES = 10;

function plumeMaterial(look: Look) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...look, uTau: { value: -1 }, uV: { value: 30 }, uR: { value: 6 }, uLife: { value: 6 }, uPx: { value: 800 } },
    vertexShader: /* glsl */ `
      uniform float uTau;
      uniform float uV;
      uniform float uR;
      uniform float uLife;
      uniform float uPx;
      uniform float uSurfaceY;
      uniform float uAbove;
      attribute vec4 aH;
      varying float vA;
      varying float vSeed;
      varying float vUp;
      varying float vAge;
      varying float vSun;
      void main() {
        float t = uTau - aH.w * 0.22;
        // La maggior parte dell'acqua sale al centro; il bordo parte più lento e più inclinato.
        float rr = pow( aH.x, 0.72 );
        float th = aH.y * 6.2831853;
        // Getti separati: ognuno ha la sua altezza, e in mezzo resta aria.
        float jet = floor( aH.y * 11.0 );
        float own = fract( sin( jet * 91.7 + uR * 37.1 + modelMatrix[3].x ) * 4375.5 );
        th = ( jet + 0.5 + ( fract( aH.y * 11.0 ) - 0.5 ) * mix( 1.5, 0.55, aH.z ) ) / 11.0 * 6.2831853;
        float finger = 0.42 + 0.85 * own;
        float v = uV * exp( -1.9 * rr * rr ) * ( 0.10 + 0.95 * pow( aH.z, 0.8 ) ) * mix( 1.0, finger, smoothstep( 0.1, 0.5, rr ) );
        float lean = 0.03 + 0.34 * rr;
        float T = mix( 0.95, 1.9, fract( aH.z * 7.31 + aH.x ) );
        float e = 1.0 - exp( -max( t, 0.0 ) / T );
        float y = v * T * e - 9.81 * T * ( t - T * e );
        float out_ = rr * uR * ( 0.55 + 0.25 * e ) + v * lean * T * e;
        vec3 p = vec3( cos( th ) * out_ + 0.9 * t, uSurfaceY + y, sin( th ) * out_ + 0.35 * t );
        vec4 mv = viewMatrix * vec4( p + modelMatrix[3].xyz, 1.0 );
        // Tante gocce fini, poche masse grandi; la nebbia cresce col tempo.
        float size = uR * mix( 0.045, 0.30, aH.w * aH.w * aH.w ) * ( 0.7 + 0.8 * sqrt( max( t, 0.0 ) ) );
        vSun = 0.5 + 0.5 * dot( normalize( vec2( cos( th ), sin( th ) ) ), normalize( vec2( 0.55, 0.75 ) ) ) * min( 1.0, rr * 1.8 );
        gl_PointSize = clamp( size * uPx / max( 0.1, -mv.z ), 1.5, 420.0 );
        gl_Position = projectionMatrix * mv;
        vSeed = aH.w * 17.0 + aH.y * 5.0;
        vUp = clamp( y / max( 1.0, uV * 0.9 ), 0.0, 1.0 );
        vAge = t;
        vA = smoothstep( 0.0, 0.06, t ) * ( 1.0 - smoothstep( uLife * 0.45, uLife, t ) ) * mix( 1.0, 0.42, aH.w * aH.w );
        if ( t <= 0.0 || y < -0.3 || uAbove < 0.5 || vA < 0.004 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      ${LOOK_GLSL}
      varying float vA;
      varying float vSeed;
      varying float vUp;
      varying float vAge;
      varying float vSun;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r = length( q );
        if ( r > 1.0 ) discard;
        float n = lkFbm( vec3( q * 2.3 + vSeed, vSeed + vAge * 0.5 ) );
        float body = smoothstep( 1.0, 0.25, r + ( n - 0.5 ) * 1.25 );
        // Luce dall'alto a sinistra, come il sole della scena: il lato in ombra è grigio azzurro.
        float lit = clamp( 0.10 + 0.62 * vSun - 0.22 * q.y + 0.6 * ( n - 0.5 ) + 0.18 * vUp, 0.0, 1.0 );
        vec3 c = mix( vec3( 0.20, 0.28, 0.32 ), vec3( 0.92, 0.95, 0.96 ), lit );
        gl_FragColor = vec4( c, body * vA * 0.62 );
      }`,
  });
}

export function Plumes({ timeline, weqKg, quality }: { timeline: Timeline; weqKg: number; quality: "alta" | "media" }) {
  const look = useLook();
  const { size, viewport } = useThree();
  const jets = useMemo(() => jetsOf(timeline, weqKg).slice(0, MAX_PLUMES * 2), [timeline, weqKg]);
  const geos = useMemo(() => {
    const make = (count: number, salt: number) => {
      const g = new THREE.BufferGeometry();
      const h = new Float32Array(count * 4);
      for (let i = 0; i < h.length; i++) h[i] = hash(i * 1.37 + salt);
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      g.setAttribute("aH", new THREE.BufferAttribute(h, 4));
      return g;
    };
    return jets.map((j, i) => make(Math.round(COUNT[quality] * j.grains), i * 13.7));
  }, [jets, quality]);
  const mats = useMemo(() => jets.map(() => plumeMaterial(look)), [jets, look]);
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  const refs = useRef<(THREE.Object3D | null)[]>([]);
  useFrame(({ camera }) => {
    const t = displayToReal(timeline, usePlayer.getState().t);
    const px = pointScale(camera, size.height, viewport.dpr);
    jets.forEach((j, i) => {
      const p = refs.current[i];
      if (!p) return;
      const tau = t - j.t0;
      p.visible = tau > 0 && tau < j.life + 0.3;
      if (!p.visible) return;
      const u = mats[i].uniforms;
      u.uTau.value = tau;
      u.uV.value = j.v;
      u.uR.value = j.r;
      u.uLife.value = j.life;
      u.uPx.value = px;
    });
  });
  return (
    <group>
      {jets.map((j, i) => (
        // Il vertice calcola la posizione attorno all'origine: il gruppo la porta sul punto.
        <points key={i} ref={(o) => void (refs.current[i] = o)} geometry={geos[i]} material={mats[i]} position={[j.x, 0, j.z]} frustumCulled={false} visible={false} renderOrder={9} />
      ))}
    </group>
  );
}
