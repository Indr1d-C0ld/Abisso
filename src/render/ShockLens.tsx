import { forwardRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Effect } from "postprocessing";
import * as THREE from "three";
import { useLook } from "@/render/look";
import { usePlayer } from "@/render/player";
import { SOUND_MPS } from "@/sim/model";
import { displayToReal, realToDisplay, type Timeline } from "@/sim/timeline";

const MAX = 4;

/**
 * Fronte d'urto come lente: l'acqua compressa ha un indice di rifrazione più alto, e il
 * bordo del fronte piega l'immagine che gli sta dietro. È un effetto sullo schermo: anello di
 * distorsione alla posizione e al raggio veri, intensità di resa. Aggiunge lo scossone di
 * quando l'onda arriva sullo scafo (spento con il movimento ridotto).
 */
class ShockLensEffect extends Effect {
  constructor() {
    super(
      "ShockLens",
      /* glsl */ `
      uniform vec4 uRing[${MAX}];
      uniform float uPower[${MAX}];
      uniform vec2 uShake;
      void mainUv( inout vec2 uv ) {
        vec2 a = vec2( aspect, 1.0 );
        for ( int i = 0; i < ${MAX}; i++ ) {
          if ( uPower[i] <= 0.0 ) continue;
          vec2 d = ( uv - uRing[i].xy ) * a;
          float r = length( d );
          float w = uRing[i].w;
          float x = ( r - uRing[i].z ) / w;
          uv -= ( d / max( r, 1e-4 ) ) / a * exp( -x * x ) * x * uPower[i];
        }
        uv = ( uv - 0.5 ) * ( 1.0 - 2.0 * max( abs( uShake.x ), abs( uShake.y ) ) ) + 0.5 + uShake;
      }
      void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) { outputColor = inputColor; }`,
      {
        uniforms: new Map<string, THREE.Uniform>([
          ["uRing", new THREE.Uniform(Array.from({ length: MAX }, () => new THREE.Vector4(0.5, 0.5, 0, 0.05)))],
          ["uPower", new THREE.Uniform(new Array(MAX).fill(0))],
          ["uShake", new THREE.Uniform(new THREE.Vector2())],
        ]),
      },
    );
  }
}

export const ShockLens = forwardRef<ShockLensEffect, { timeline: Timeline }>(function ShockLens({ timeline }, ref) {
  const effect = useMemo(() => new ShockLensEffect(), []);
  const plan = useMemo(() => {
    const live = timeline.tracks.filter((t) => t.yield === "full").sort((a, b) => a.slantPh - b.slantPh).slice(0, MAX);
    return live.map((tr) => ({ tr, hit: tr.tShock === null ? null : realToDisplay(timeline, tr.tShock) }));
  }, [timeline]);
  const look = useLook();
  const calm = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    const d = usePlayer.getState().t;
    const t = displayToReal(timeline, d);
    const rings = effect.uniforms.get("uRing")!.value as THREE.Vector4[];
    const power = effect.uniforms.get("uPower")!.value as number[];
    const cam = camera as THREE.PerspectiveCamera;
    const k = 1 / (2 * Math.tan((cam.fov * Math.PI) / 360));
    let shake = 0;
    for (let i = 0; i < MAX; i++) {
      power[i] = 0;
      const p = plan[i];
      if (!p) continue;
      if (p.hit !== null) {
        const s = (d - p.hit) / 0.7;
        if (s > 0 && s < 1) shake = Math.max(shake, Math.pow(1 - s, 2) * Math.min(1, 14 / Math.max(4, p.tr.slantPh)));
      }
      const r = (t - p.tr.tEnd) * SOUND_MPS;
      // Da fuori il fronte resta sotto la superficie: non deve piegare cielo e orizzonte.
      if (r <= 0.3 || r > 70 || look.uAbove.value > 0.5) continue;
      v.set(...p.tr.end);
      const dist = v.distanceTo(camera.position);
      if (dist <= r * 1.02) continue; // la camera è dentro il fronte
      v.project(camera);
      if (v.z > 1) continue;
      // Raggio apparente di una sfera: tangente, non semplice proiezione.
      const radius = (k * r) / Math.sqrt(dist * dist - r * r);
      rings[i].set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, radius, 0.018 + 0.05 * radius);
      power[i] = (0.05 * Math.min(1, r / 2)) / (1 + r / 14);
    }
    const sh = effect.uniforms.get("uShake")!.value as THREE.Vector2;
    if (calm || shake === 0) sh.set(0, 0);
    else sh.set(Math.sin(d * 71) * 0.0065 * shake, Math.cos(d * 89) * 0.0065 * shake);
  });
  return <primitive ref={ref} object={effect} dispose={null} />;
});
