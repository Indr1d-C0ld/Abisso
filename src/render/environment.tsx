import { useEffect, useLayoutEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { SEA_GLSL } from "@/render/water/sea";
import type { Look } from "@/render/look";
import { noiseVolume } from "@/render/noiseVolume";

/**
 * Ambiente riflesso (illuminazione da immagine): ciò che metalli, vernici e vetri riflettono.
 * Si disegna una sfera procedurale e la si converte in mappa per i materiali PBR:
 *  - Controllo: studio neutro con due pannelli luminosi;
 *  - Atlantico sott'acqua: chiaro in alto (finestra di Snell), colore dell'acqua ai lati, buio
 *    in basso, attenuato con la quota;
 *  - Atlantico in aria: il cielo coperto sopra, il mare sotto.
 * Si rifà solo quando la situazione cambia davvero (quota a gradini, aria o acqua).
 */
export function Environment({ mode, look, depth }: { mode: "controllo" | "atlantico"; look: Look; depth: () => number }) {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    look.uNoise3.value = noiseVolume(gl);
  }, [gl, look]);
  const kit = useMemo(() => {
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uKind: { value: 0 }, uWater: { value: new THREE.Color() }, uLight: { value: 1 } },
      vertexShader: "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: /* glsl */ `
        ${SEA_GLSL}
        varying vec3 vD;
        uniform float uKind;
        uniform vec3 uWater;
        uniform float uLight;
        float panel( vec3 d, vec3 c, float w ) { return smoothstep( w, w + 0.12, dot( d, normalize( c ) ) ); }
        void main() {
          vec3 d = normalize( vD );
          vec3 c;
          if ( uKind < 0.5 ) {
            c = mix( vec3( 0.34, 0.33, 0.31 ), vec3( 0.78, 0.80, 0.80 ), smoothstep( -0.5, 0.9, d.y ) );
            c += vec3( 3.2 ) * panel( d, vec3( 0.4, 0.8, 0.5 ), 0.90 );
            c += vec3( 1.5, 1.4, 1.25 ) * panel( d, vec3( -0.8, 0.25, -0.5 ), 0.86 );
          } else if ( uKind < 1.5 ) {
            float up = smoothstep( 0.55, 0.78, d.y );
            c = uWater * mix( 0.35, 1.5, smoothstep( -0.8, 0.7, d.y ) );
            c += vec3( 0.55, 0.95, 0.98 ) * up * uLight * 1.5;
            c += vec3( 1.2, 1.9, 1.8 ) * uLight * pow( max( dot( d, normalize( vec3( 0.12, 0.95, 0.3 ) ) ), 0.0 ), 40.0 );
          } else {
            c = seaSky( d, 0.0 );
            if ( d.y < 0.0 ) c = mix( HAZE * 0.6, vec3( 0.05, 0.10, 0.12 ), smoothstep( 0.0, 0.35, -d.y ) );
            c *= 1.25;
          }
          gl_FragColor = vec4( c, 1.0 );
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), material);
    const world = new THREE.Scene();
    world.add(mesh);
    return { material, mesh, world, pmrem: new THREE.PMREMGenerator(gl) };
  }, [gl]);
  const state = useMemo(() => ({ key: "", target: null as THREE.WebGLRenderTarget | null }), []);
  useEffect(
    () => () => {
      scene.environment = null;
      state.target?.dispose();
      state.target = null;
      state.key = "";
      kit.pmrem.dispose();
      kit.material.dispose();
      kit.mesh.geometry.dispose();
    },
    [kit, scene, state],
  );
  useFrame(() => {
    const d = depth();
    const above = look.uAbove.value > 0.5;
    const step = Math.round(Math.log2(1 + Math.max(0, d)) * 3);
    const key = mode === "controllo" ? "studio" : above ? "aria" : `acqua${step}`;
    if (key === state.key) return;
    state.key = key;
    const u = kit.material.uniforms;
    u.uKind.value = mode === "controllo" ? 0 : above ? 2 : 1;
    (u.uWater.value as THREE.Color).copy(look.uWaterCol.value);
    u.uLight.value = Math.exp(-Math.max(0, d) / 45);
    const next = kit.pmrem.fromScene(kit.world, 0.02);
    scene.environment = next.texture;
    scene.environmentIntensity = mode === "controllo" ? 0.55 : above ? 0.95 : 0.85 + 1.6 * (1 - Math.exp(-Math.max(0, d) / 80)); // in fondo si legge ancora
    state.target?.dispose();
    state.target = next;
  }, -0.4);
  return null;
}
