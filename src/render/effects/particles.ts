import * as THREE from "three";
import { LOOK_GLSL, type Look } from "@/render/look";

/**
 * Particelle con dimensione e opacità proprie. Due aspetti:
 *  - "aria": bollicine, con il bordo che riflette e il punto di luce in alto;
 *  - "nafta": sbuffi scuri e morbidi che si allargano salendo.
 * Attributi: position, aSize (m), aAlpha (0–1), aSeed.
 */
export function particleMaterial(kind: "aria" | "nafta", look: Look) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...look, uPx: { value: 800 } },
    vertexShader: /* glsl */ `
      uniform float uWet;
      uniform float uSurfaceY;
      attribute float aSize;
      attribute float aAlpha;
      attribute float aSeed;
      uniform float uPx;
      varying float vA;
      varying float vSeed;
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4( position, 1.0 );
        vec4 mv = viewMatrix * w;
        vW = w.xyz;
        vSeed = aSeed;
        float px = aSize * uPx / max( 0.05, -mv.z );
        // Sotto il pixel si mantiene la luce, non la dimensione.
        vA = aAlpha * min( 1.0, px / 1.4 );
        gl_PointSize = clamp( px, 1.4, 260.0 );
        gl_Position = projectionMatrix * mv;
        // Bollicine e nafta stanno nell'acqua: sopra la superficie non c'è niente da vedere.
        bool dry = uWet > 0.5 && w.y > uSurfaceY - 0.1;
        if ( aAlpha <= 0.002 || dry ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      ${LOOK_GLSL}
      varying float vA;
      varying float vSeed;
      varying vec3 vW;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r = length( q );
        if ( r > 1.0 ) discard;
        vec3 c;
        float a;
        ${
          kind === "aria"
            ? `float rim = smoothstep( 0.45, 0.95, r ) * smoothstep( 1.0, 0.92, r );
        float spot = smoothstep( 0.42, 0.0, length( q - vec2( -0.22, -0.42 ) ) );
        c = mix( vec3( 0.42, 0.66, 0.68 ), vec3( 0.92, 1.0, 1.0 ), rim * 0.7 + spot );
        a = 0.16 + 0.55 * rim + 0.75 * spot;`
            : `float n = lkFbm( vec3( q * 1.7 + vSeed * 31.0, vSeed * 9.0 + uLookTime * 0.12 ) );
        float body = smoothstep( 1.0, 0.15, r + ( n - 0.5 ) * 1.1 );
        c = mix( vec3( 0.030, 0.020, 0.012 ), vec3( 0.095, 0.062, 0.030 ), n );
        a = body * 0.55;`
        }
        if ( uWet > 0.5 && uAbove < 0.5 ) c = lkThroughWater( c, vW - cameraPosition );
        gl_FragColor = vec4( c, a * vA );
      }`,
  });
}

/** Pixel per metro a un metro di distanza: serve a gl_PointSize. */
export function pointScale(camera: THREE.Camera, height: number, dpr: number) {
  const fov = (camera as THREE.PerspectiveCamera).fov ?? 46;
  return (height * dpr) / (2 * Math.tan((fov * Math.PI) / 360));
}

export function particleGeometry(count: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(count), 1));
  g.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(count), 1));
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) seed[i] = hash(i + 0.5);
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  return g;
}

export function hash(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
