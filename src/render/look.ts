import { createContext, useContext } from "react";
import * as THREE from "three";

/**
 * Stato della luce condiviso dai materiali di una scena: ora, quota della superficie, colore e
 * densità dell'acqua. Uno per vista (il confronto ne ha due). Lo aggiorna l'ambiente a ogni
 * fotogramma; scafi, armi e detriti lo leggono negli shader.
 */
export type Look = {
  uLookTime: { value: number };
  /** Quota della superficie nel mondo, m (y). */
  uSurfaceY: { value: number };
  /** 1 se la camera è sopra l'acqua. */
  uAbove: { value: number };
  /** 1 nella resa Atlantico, 0 in Controllo: acceso solo dove c'è acqua. */
  uWet: { value: number };
  /** 1 = ruggine, sporco e graffi (Atlantico e Archivio); 0 = superficie pulita (Controllo). */
  uGrit: { value: number };
  uWaterCol: { value: THREE.Color };
  uWaterDens: { value: number };
  /** 1 qualità alta, 0 media: spegne caustiche e grana fine. */
  uHigh: { value: number };
  /** Cubo di rumore precalcolato (noiseVolume.ts); lo riempie <Environment>. */
  uNoise3: { value: THREE.Data3DTexture | null };
};

export function createLook(): Look {
  return {
    uLookTime: { value: 0 },
    uSurfaceY: { value: 1000 },
    uAbove: { value: 0 },
    uWet: { value: 0 },
    uGrit: { value: 0 },
    uWaterCol: { value: new THREE.Color(0.05, 0.2, 0.25) },
    uWaterDens: { value: 0.01 },
    uHigh: { value: 1 },
    uNoise3: { value: null },
  };
}

export const LookContext = createContext<Look | null>(null);

export function useLook(): Look {
  const l = useContext(LookContext);
  if (!l) throw new Error("useLook fuori da una scena");
  return l;
}

/** Dichiarazioni e rumore, senza dipendenze: vanno dopo `#include <common>`. */
export const LOOK_GLSL = /* glsl */ `
uniform float uLookTime;
uniform float uSurfaceY;
uniform float uAbove;
uniform float uWet;
uniform float uGrit;
uniform vec3 uWaterCol;
uniform float uWaterDens;
uniform float uHigh;
uniform highp sampler3D uNoise3;
float lkHash( vec3 p ) {
  p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
  p += dot( p, p.yxz + 33.33 );
  return fract( ( p.x + p.y ) * p.z );
}
// Letture dal cubo di rumore (noiseVolume.ts), 0–1.
float lkNoise( vec3 x ) { return clamp( texture( uNoise3, x / 32.0 ).r, 0.0, 1.0 ); }
// Le masse grandi dal canale a periodo lungo, il dettaglio da quello a ottave.
float lkFbm( vec3 p ) { return clamp( texture( uNoise3, p / 32.0 ).r * 0.52 + texture( uNoise3, p * 0.2587 + 0.37 ).g * 0.48, 0.0, 1.0 ); }
// Caustiche: reticolo luminoso proiettato dalla superficie lungo la luce, che si sfoca e
// svanisce con la quota. Pattern iterativo classico, due scale sovrapposte.
float lkCaustic( vec2 p, float t ) {
  mat2 m = mat2( 1.36, -0.85, 0.85, 1.36 );
  float c = 1.0;
  vec2 q = p;
  float w = 1.0;
  for ( int n = 0; n < 4; n++ ) {
    float tt = t * ( 1.0 - 3.2 / float( n + 1 ) );
    q = p + vec2( cos( tt - q.x ) + sin( tt + q.y ), sin( tt - q.y ) + cos( tt + q.x ) );
    c += w / length( vec2( p.x / ( sin( q.x + tt ) / 0.005 ), p.y / ( cos( q.y + tt ) / 0.005 ) ) );
    p = m * p * 0.62;
  }
  c = 1.17 - pow( c / 4.0, 1.4 );
  return clamp( pow( abs( c ), 8.0 ), 0.0, 1.6 );
}
// Acqua fra l'occhio e il punto: il rosso si spegne per primo, poi resta il colore dell'acqua,
// più chiaro guardando in su e più cupo guardando in giù.
vec3 lkWaterDir( vec3 d ) {
  float up = d.y * 0.5 + 0.5;
  return uWaterCol * mix( 0.42, 1.55, smoothstep( 0.05, 0.98, up ) );
}
vec3 lkThroughWater( vec3 c, vec3 eyeToPoint ) {
  float dist = length( eyeToPoint );
  // Come la foschia: a camera lontana l'acqua si dirada, perché lo scafo resti leggibile.
  float thin = uWaterDens / 0.0105;
  vec3 absorbed = c * exp( -dist * thin * vec3( 0.024, 0.0050, 0.0036 ) );
  float f = 1.0 - exp( -uWaterDens * uWaterDens * dist * dist * 0.62 );
  return mix( absorbed, lkWaterDir( eyeToPoint / max( dist, 1e-3 ) ), f );
}
`;

/**
 * Sostituisce la nebbia di three nei materiali della scena: in Atlantico e sott'acqua usa
 * `lkThroughWater`, altrimenti lascia quella standard. Vuole `vLookWorld` (posizione nel mondo).
 */
export const LOOK_FOG = /* glsl */ `
if ( uWet > 0.5 && uAbove < 0.5 ) {
  gl_FragColor.rgb = lkThroughWater( gl_FragColor.rgb, vLookWorld - cameraPosition );
} else {
  #include <fog_fragment>
}
`;

/**
 * Luce della superficie sul punto: caustiche sopra, attenuate con la quota e con la normale.
 * Si somma alla luce diretta come aumento locale (in media non schiarisce la scena).
 */
export const LOOK_CAUSTICS = /* glsl */ `
if ( uWet > 0.5 && uHigh > 0.5 ) {
  float below = uSurfaceY - vLookWorld.y;
  float lit = exp( -max( below, 0.0 ) / 26.0 ) * step( 0.0, below );
  if ( lit > 0.02 ) {
    vec3 wn = inverseTransformDirection( normal, viewMatrix );
    float face = clamp( wn.y * 0.8 + 0.28, 0.0, 1.0 );
    // Le caustiche vengono dal sole inclinato: si proiettano lungo il raggio, non in verticale.
    vec2 q = vLookWorld.xz + vLookWorld.y * vec2( 0.42, -0.28 );
    float blur = smoothstep( 4.0, 45.0, below );
    float c = lkCaustic( mod( q * 0.55, 6.2831853 ) - 250.0, uLookTime * 0.55 );
    c = mix( c, 0.22, blur * 0.75 ) - 0.16;
    reflectedLight.directDiffuse += diffuseColor.rgb * c * face * lit * vec3( 0.62, 1.0, 0.98 ) * 1.25;
  }
}
`;
