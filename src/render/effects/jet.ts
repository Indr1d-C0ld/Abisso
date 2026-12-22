import * as THREE from "three";
import { LOOK_GLSL, type Look } from "@/render/look";

/** Profilo del getto, alto 1: imbuto alla base, colonna, testa arrotondata. Raggi relativi. */
export function jetGeometry() {
  const p = [[1, 0], [0.62, 0.07], [0.4, 0.18], [0.3, 0.36], [0.27, 0.6], [0.31, 0.78], [0.42, 0.89], [0.4, 0.95], [0.22, 0.99], [0, 1]];
  return new THREE.LatheGeometry(new THREE.SplineCurve(p.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(48), 40);
}

/** Acqua e schiuma del getto: la forma è resa, lunghezza e direzione vengono dal calcolo. */
export function jetMaterial(look: Look, seed: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: { ...look, uSeed: { value: seed }, uAlpha: { value: 1 }, uT: { value: 0 }, uLen: { value: 1 } },
    vertexShader: /* glsl */ `
      ${LOOK_GLSL}
      uniform float uSeed;
      uniform float uT;
      uniform float uLen;
      varying vec3 vW;
      varying vec3 vO;
      varying vec3 vN;
      void main() {
        vO = position;
        vec3 q = vec3( position.x * 2.5, position.y * uLen * 0.9 - uT * 2.0, position.z * 2.5 ) + uSeed;
        float n = lkFbm( q ) - 0.5;
        vec3 p = position;
        p.xz *= 1.0 + 1.3 * n;
        vec4 w = modelMatrix * vec4( p, 1.0 );
        vW = w.xyz;
        vN = normalize( mat3( modelMatrix ) * vec3( normal.x, normal.y * 0.3, normal.z ) );
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${LOOK_GLSL}
      uniform float uSeed;
      uniform float uAlpha;
      uniform float uT;
      uniform float uLen;
      varying vec3 vW;
      varying vec3 vO;
      varying vec3 vN;
      void main() {
        vec3 V = normalize( cameraPosition - vW );
        float facing = abs( dot( normalize( vN ), V ) );
        // Filamenti lunghi nel verso del moto, grana fine sopra.
        float streak = lkFbm( vec3( vO.x * 5.0, vO.y * uLen * 0.7 - uT * 3.0, vO.z * 5.0 ) + uSeed );
        float grain = lkNoise( vec3( vO.x * 14.0, vO.y * uLen * 4.0 - uT * 5.0, vO.z * 14.0 ) + uSeed );
        float foam = smoothstep( 0.34, 0.72, streak * 0.75 + grain * 0.3 );
        float shade = 0.62 + 0.38 * clamp( vN.y * 0.5 + 0.5, 0.0, 1.0 );
        vec3 white = ( uWet > 0.5 ? uWaterCol * 1.2 + vec3( 0.30, 0.42, 0.43 ) : vec3( 0.62, 0.70, 0.71 ) ) * shade;
        vec3 c = mix( white * 0.45, white, foam );
        // I bordi si sfrangiano e la base si perde nella schiuma della bolla.
        float a = smoothstep( 0.05, 0.60, facing ) * mix( 0.30, 0.92, foam ) * smoothstep( 0.0, 0.16, vO.y );
        if ( uWet > 0.5 && uAbove < 0.5 ) c = lkThroughWater( c, vW - cameraPosition );
        gl_FragColor = vec4( c, a * uAlpha );
      }`,
  });
}
