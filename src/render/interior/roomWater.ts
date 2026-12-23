import * as THREE from "three";
import { CORE_FUNCS, DAMAGE_COMMON, type DamageUniforms } from "@/render/hullMaterial";
import type { InteriorUniforms, RoomUniforms } from "@/render/interior/interiorMaterial";
import { MEDIUM_GLSL } from "@/render/interior/medium";
import { LOOK_GLSL, type Look } from "@/render/look";

/**
 * Pelo libero dell'acqua in un locale: un piano orizzontale nel mondo, tagliato sul corpo
 * resistente e sulle paratie bombate. Riflette le lampade dal volume di luce del locale; quello
 * che sta sotto lo scurisce lo shader degli arredi (medium.ts).
 */
export function surfaceGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 1, 1);
  return g;
}

export function surfaceMaterial(common: InteriorUniforms, room: RoomUniforms, damage: DamageUniforms, look: Look, inside: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...damage, ...look, ...common, ...room, uInside: inside } as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
${DAMAGE_COMMON}
uniform vec4 uWater;
uniform vec4 uRoomX;
varying vec3 vP;
varying vec3 vWorld;
void main() {
  float x = mix( uRoomX.x + min( uRoomX.z, 0.0 ), uRoomX.y + max( uRoomX.w, 0.0 ), position.x + 0.5 );
  vP = vec3( x, uWater.x + uWater.y * ( x - uWater.z ), position.y * 6.4 );
  vec4 w = uBoat * vec4( vP, 1.0 );
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,
    fragmentShader: /* glsl */ `
precision highp float;
precision highp sampler3D;
${DAMAGE_COMMON}
${LOOK_GLSL}
${CORE_FUNCS}
uniform vec3 uLampA, uLampB, uFill, uKey;
uniform float uCutSide, uInside, uStir;
uniform sampler3D uVolA, uVolB;
uniform vec3 uVolMin, uVolSize;
varying vec3 vP;
varying vec3 vWorld;
${MEDIUM_GLSL}
float ripple( vec2 q ) {
  float t = uLookTime;
  return lkNoise( vec3( q * 2.2 + vec2( t * 0.35, 0.0 ), t * 0.5 ) ) * 0.55
       + lkNoise( vec3( q * 6.5 - vec2( 0.0, t * 0.6 ), t * 0.9 + 7.0 ) ) * 0.3
       + lkNoise( vec3( q * 17.0 + t * 0.4, t * 1.6 ) ) * 0.12 * ( 0.4 + uStir );
}
void main() {
  if ( uWater.w < 0.5 ) discard;
  if ( uCutSide != 0.0 && vP.z * uCutSide > 0.03 ) discard;
  // Oltre il guscio o dietro una paratia bombata l'acqua è di un altro locale.
  if ( ! inHull( vP ) ) discard;
  float bow = 1.0 - min( 1.0, dot( vP.yz, vP.yz ) / 5.5 );
  if ( vP.x < uRoomX.x + uRoomX.z * bow || vP.x > uRoomX.y + uRoomX.w * bow ) discard;

  mat3 toBoat = mat3( uBoatInv );
  vec3 Vb = normalize( toBoat * ( cameraPosition - vWorld ) );
  float e = 0.03;
  float amp = 0.012 + 0.05 * uStir;
  float h0 = ripple( vP.xz );
  vec3 n = normalize( vec3( ( h0 - ripple( vP.xz + vec2( e, 0.0 ) ) ) * amp / e, 1.0, ( h0 - ripple( vP.xz + vec2( 0.0, e ) ) ) * amp / e ) );
  bool under = Vb.y < 0.0;
  if ( under ) n = -n;
  float nv = clamp( dot( n, Vb ), 0.0, 1.0 );
  float fres = 0.02 + 0.98 * pow( 1.0 - nv, 5.0 );
  // Da sotto, oltre l'angolo limite (48,6 gradi) la superficie fa da specchio.
  if ( under ) fres = mix( fres, 1.0, smoothstep( 0.70, 0.62, nv ) );
  vec3 r = reflect( -Vb, n );
  vec3 q = ( vP + vec3( 0.0, 0.06, 0.0 ) + r * 0.9 - uVolMin ) / uVolSize;
  vec4 A = texture( uVolA, q ), B = texture( uVolB, q );
  vec3 env = uLampA * ( A.w + 0.45 * length( A.xyz ) ) + uLampB * ( B.w + 0.45 * length( B.xyz ) );
  env = env * 0.7 + uAid * 0.8 + uFill * 0.5;
  // Riverbero delle lampade: la direzione della luce diretta letta sul pelo.
  vec3 q0 = ( vP + vec3( 0.0, 0.1, 0.0 ) - uVolMin ) / uVolSize;
  vec3 spec = vec3( 0.0 );
  for ( int i = 0; i < 2; i++ ) {
    vec3 D = i == 0 ? texture( uVolA, q0 ).xyz : texture( uVolB, q0 ).xyz;
    float l = length( D );
    if ( l < 1e-4 ) continue;
    float nh = max( 0.0, dot( n, normalize( D / l + Vb ) ) );
    spec += ( i == 0 ? uLampA : uLampB ) * l * pow( nh, 260.0 ) * 5.0;
  }
  float T = torchAt( vWorld, normalize( cameraPosition - vWorld ) );
  spec += TORCH * T * pow( nv, 220.0 ) * 6.0;
  // Velo di nafta: chiazze con riflessi appena iridati.
  float oil = smoothstep( 0.52, 0.72, lkFbm( vec3( vP.xz * 0.8, uLookTime * 0.02 ) ) );
  vec3 film = 0.5 + 0.5 * cos( 6.2831853 * ( nv * 1.6 + lkNoise( vec3( vP.xz * 2.4, 3.0 ) ) * 1.5 + vec3( 0.0, 0.33, 0.67 ) ) );
  float foam = uStir * smoothstep( 0.55, 0.85, lkNoise( vec3( vP.xz * 5.0, uLookTime * 0.9 ) ) * 0.6 + lkNoise( vec3( vP.xz * 24.0, uLookTime * 2.0 ) ) * 0.4 );
  vec3 light = uGlow + TORCH * T * 0.6;
  vec3 mirror = under ? mix( env, WATER_TINT * light * 2.0, 0.7 ) : env;
  vec3 c = mirror * fres + spec + mix( vec3( 0.0 ), film * env * 0.055, oil ) + vec3( 0.55, 0.6, 0.58 ) * light * foam * 0.5;
  float a = clamp( fres + 0.05 + oil * 0.1 + foam * 0.45, 0.0, 1.0 );
  c += WATER_TINT * light * ( 0.12 + 0.3 * oil );
  // Se l'occhio è sott'acqua, anche il pelo si vede attraverso l'acqua.
  if ( under ) { c = roomMedium( c / max( a, 0.02 ), vP - vec3( 0.0, 0.01, 0.0 ), T ) * a; }
  if ( ! ( dot( c, vec3( 1.0 ) ) < 1e4 ) ) c = vec3( 0.0 );
  if ( uInside < 0.5 && uWet > 0.5 && uAbove < 0.5 ) c = lkThroughWater( c / max( a, 0.02 ), vWorld - cameraPosition ) * a;
  gl_FragColor = vec4( max( c, vec3( 0.0 ) ), a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

/** Un getto: da un punto della lamiera verso l'interno. */
export type Jet = { from: [number, number, number]; dir: [number, number, number]; r0: number; r1: number; room: number; chargeId: string; hole: boolean };

const RADIAL = 14, ALONG = 20;

/** Getti d'acqua: a decine di metri di quota escono quasi dritti (√2gh ≈ 37 m/s a 70 m). */
export function jetGeometry(jets: Jet[]) {
  const g = new THREE.InstancedBufferGeometry();
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= ALONG; i++) for (let j = 0; j <= RADIAL; j++) pos.push(i / ALONG, j / RADIAL, 0);
  for (let i = 0; i < ALONG; i++) for (let j = 0; j < RADIAL; j++) {
    const a = i * (RADIAL + 1) + j, b = a + RADIAL + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const n = jets.length;
  const from = new Float32Array(n * 4), dir = new Float32Array(n * 4);
  jets.forEach((q, i) => {
    from.set([...q.from, q.r0], i * 4);
    dir.set([...q.dir, q.r1], i * 4);
  });
  g.setAttribute("aFrom", new THREE.InstancedBufferAttribute(from, 4));
  g.setAttribute("aDir", new THREE.InstancedBufferAttribute(dir, 4));
  // Lunghezza e apertura del momento.
  const now = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  now.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aNow", now);
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  glow.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aGlow", glow);
  g.instanceCount = n;
  return g;
}

export function jetMaterial(common: InteriorUniforms, damage: DamageUniforms, look: Look, inside: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...damage, ...look, ...common, uInside: inside } as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
${DAMAGE_COMMON}
attribute vec4 aFrom;
attribute vec4 aDir;
attribute vec2 aNow;
attribute vec3 aGlow;
varying vec3 vWorld;
varying vec3 vP;
varying vec3 vNb;
varying vec4 vJet;
varying vec3 vGlow;
void main() {
  float u = position.x, th = position.y * 6.2831853;
  vec3 d = normalize( aDir.xyz );
  vec3 s = normalize( cross( d, abs( d.x ) < 0.9 ? vec3( 1.0, 0.0, 0.0 ) : vec3( 0.0, 1.0, 0.0 ) ) );
  vec3 t = cross( d, s );
  float len = aNow.x;
  float r = mix( aFrom.w, aDir.w, pow( u, 0.8 ) ) * ( 0.35 + 0.65 * aNow.y );
  vec3 radial = s * cos( th ) + t * sin( th );
  vP = aFrom.xyz + d * len * u + radial * r;
  vP.y -= 0.02 * len * len * u * u;
  vNb = radial;
  vJet = vec4( u * len, position.y, aNow.y, aFrom.w );
  vGlow = aGlow;
  vec4 w = uBoat * vec4( vP, 1.0 );
  vWorld = w.xyz;
  gl_Position = aNow.y > 0.01 ? projectionMatrix * viewMatrix * w : vec4( 0.0, 0.0, 2.0, 1.0 );
}
`,
    fragmentShader: /* glsl */ `
precision highp float;
precision highp sampler3D;
${DAMAGE_COMMON}
${LOOK_GLSL}
uniform float uCutSide, uInside, uTorch;
varying vec3 vWorld;
varying vec3 vP;
varying vec3 vNb;
varying vec4 vJet;
varying vec3 vGlow;
const vec3 TORCH = vec3( 1.0, 0.9, 0.74 );
void main() {
  if ( uCutSide != 0.0 && vP.z * uCutSide > 0.6 ) discard;
  vec3 V = normalize( cameraPosition - vWorld );
  float edge = abs( dot( normalize( mat3( uBoat ) * vNb ), V ) );
  float big = smoothstep( 0.02, 0.3, vJet.w );
  float k = mix( 5.0, 1.4, big );
  float a1 = sin( vJet.y * 6.2831853 ), a2 = cos( vJet.y * 6.2831853 );
  float s = lkNoise( vec3( vJet.x * k - uLookTime * mix( 26.0, 13.0, big ), a1 * 2.6 + vP.x, a2 * 2.6 ) );
  float f = lkNoise( vec3( vJet.x * k * 3.0 - uLookTime * mix( 46.0, 24.0, big ), a1 * 7.0, a2 * 7.0 + vP.x ) );
  float body = smoothstep( 0.22, 0.75, s * 0.65 + f * 0.45 );
  float a = vJet.z * smoothstep( 0.05, 0.75, edge ) * ( 0.22 + 0.78 * body ) * mix( 0.85, 0.8, big );
  vec3 fwd = -vec3( viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2] );
  float dist = length( cameraPosition - vWorld );
  float torch = uTorch * smoothstep( 0.8, 0.97, dot( -V, fwd ) ) / ( 0.5 + dist * dist * 0.3 );
  vec3 c = vec3( 0.66, 0.74, 0.74 ) * ( 0.55 + 0.6 * body ) * ( vGlow * 2.1 + TORCH * torch );
  if ( uInside < 0.5 && uWet > 0.5 && uAbove < 0.5 ) c = lkThroughWater( c, vWorld - cameraPosition );
  gl_FragColor = vec4( c, clamp( a, 0.0, 1.0 ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}
