import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { visualTime } from "@/render/clock";
import { SEA_GLSL } from "@/render/water/sea";

/** Raggio della superficie disegnata: oltre c'è la foschia, uguale a quella del cielo. */
const RADIUS = 850;
const RINGS = 170;
const SPOKES = 288;

/** Disco con anelli fitti presso il battello e radi verso l'orizzonte. */
function seaGeometry() {
  const pos = new Float32Array((RINGS * SPOKES + 1) * 3);
  const idx: number[] = [];
  const grow = 5.2;
  for (let i = 1; i <= RINGS; i++) {
    const r = (RADIUS * (Math.exp((grow * i) / RINGS) - 1)) / (Math.exp(grow) - 1);
    for (let j = 0; j < SPOKES; j++) {
      const a = (2 * Math.PI * (j + (i % 2) / 2)) / SPOKES;
      const v = 1 + (i - 1) * SPOKES + j;
      pos[v * 3] = r * Math.cos(a);
      pos[v * 3 + 2] = r * Math.sin(a);
      const n = 1 + (i - 1) * SPOKES + ((j + 1) % SPOKES);
      if (i === 1) idx.push(0, n, v);
      else idx.push(v - SPOKES, n - SPOKES, v, n - SPOKES, n, v);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/**
 * Superficie del mare. Da sopra: acqua scura che riflette il cielo, più riflettente a
 * incidenza radente, con lo scafo immerso appena in trasparenza e schiuma dove l'acqua lo
 * bagna. Da sotto: dentro la finestra di Snell (48,6° dalla normale) si vede il cielo, fuori
 * c'è la riflessione totale; le onde ne increspano il bordo.
 *
 * La nafta fa parte dell'acqua: il velo smorza le increspature, scurisce e iridesce appena.
 */
export function SeaSurface({
  depth,
  water,
  density,
  loa,
  beam,
  pitch,
  halfHeight,
  oil,
}: {
  /** Quota viva dell'asse, m: la superficie sta a y = +quota. */
  depth: () => number;
  /** Colore dell'acqua sott'acqua (condiviso con lo sfondo). */
  water: THREE.Color;
  /** Densità viva della foschia sott'acqua. */
  density: () => number;
  loa: number;
  beam: number;
  /** Assetto vivo del battello, rad. */
  pitch: () => number;
  /** Mezza altezza dello scafo attorno all'asse, m. */
  halfHeight: number;
  /** Estensione della chiazza di nafta, 0–1. */
  oil: () => number;
}) {
  const geo = useMemo(() => seaGeometry(), []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uWater: { value: water },
          uDensity: { value: 0.01 },
          uHull: { value: new THREE.Vector4(0, 1, 1, 0) },
          uOil: { value: 0 },
        },
        vertexShader: /* glsl */ `
          ${SEA_GLSL}
          uniform float uTime;
          varying vec3 vWorld;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            w.y += seaWaves(w.xz, uTime, length(w.xz)).x;
            vWorld = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${SEA_GLSL}
          uniform float uTime;
          uniform vec3 uWater;
          uniform float uDensity;
          // Tratto di scafo che buca l'acqua: centro x, semilunghezza, semilarghezza, forza.
          uniform vec4 uHull;
          uniform float uOil;
          varying vec3 vWorld;
          void main() {
            vec2 p = vWorld.xz;
            float far = length(p);
            vec3 eye = vWorld - cameraPosition;
            float dist = length(eye);
            vec3 dir = eye / dist;
            // Chiazza: ellisse irregolare di circa 200 × 110 m.
            float slick = 0.0;
            if (uOil > 0.0) {
              float r = length(p / vec2(100.0, 55.0)) + (seaFbm(p * 0.035 + 3.0) - 0.5) * 0.7;
              slick = 1.0 - smoothstep(uOil * 0.6, uOil, r);
            }
            vec3 wv = seaWaves(p, uTime, dist);
            // Increspature sotto la scala delle onde, spente lontano e sotto la nafta.
            float fine = exp(-dist / 90.0) * (1.0 - 0.85 * slick);
            float n0 = 0.5;
            vec2 rip = vec2(0.0);
            if (fine > 0.015) {
              vec2 q = p * 0.85 + vec2(uTime * 0.55, uTime * 0.25);
              float e = 0.35;
              n0 = seaFbm(q);
              rip = vec2(seaFbm(q + vec2(e, 0.0)) - n0, seaFbm(q + vec2(0.0, e)) - n0) / e;
              // Increspature minute da vicino: senza, il primo piano sembra vetro.
              vec2 q2 = p * 3.4 - vec2(uTime * 0.9, uTime * 0.4);
              float m0 = seaNoise(q2);
              rip += vec2(seaNoise(q2 + vec2(0.4, 0.0)) - m0, seaNoise(q2 + vec2(0.0, 0.4)) - m0) * 1.9 * exp(-dist / 55.0);
            }
            vec3 N = normalize(vec3(-(wv.yz + rip * 0.44 * fine), 1.0).xzy);
            vec3 col;
            float alpha = 1.0;
            if (cameraPosition.y > vWorld.y) {
              float cosi = clamp(dot(-dir, N), 0.02, 1.0);
              // Mare mosso: a incidenza radente si vedono le facce inclinate verso di noi, che
              // riflettono meno e un cielo più alto di quello dello specchio piano.
              float fres = 0.02 + 0.60 * pow(1.0 - cosi, 4.0);
              vec3 R = reflect(dir, N);
              R = normalize(vec3(R.x, abs(R.y) + 0.16, R.z));
              // Creste controluce: l'acqua sottile lascia passare un po' di verde.
              vec3 body = SEA_DEEP + vec3(0.015, 0.070, 0.068) * smoothstep(-0.2, 0.45, wv.x) * (0.4 + 0.6 * cosi);
              col = mix(body, seaSkySoft(R), fres);
              col += vec3(1.0, 0.92, 0.78) * pow(max(dot(R, SUN), 0.0), 260.0) * 0.9 * (1.0 - slick);
              float crest = wv.x < 0.26 ? 0.0 : smoothstep(0.26, 0.42, wv.x) * smoothstep(0.55, 0.75, seaFbm(p * vec2(0.55, 1.5) + uTime * 0.15)) * exp(-dist / 220.0);
              // Schiuma lungo la linea d'acqua dello scafo a galla.
              float d = length((p - vec2(uHull.x, 0.0)) / uHull.yz);
              float lap = d > 1.8 || uHull.w <= 0.0 ? 0.0 : smoothstep(1.42, 1.02, d + (seaFbm(p * 0.9 + uTime * 0.15) - 0.5) * 0.7) * smoothstep(0.42, 0.62, seaFbm(p * 2.1 - uTime * 0.3));
              float foam = clamp(crest * 0.55 + lap * uHull.w * 0.7, 0.0, 1.0) * (1.0 - 0.7 * slick);
              col = mix(col, vec3(0.66, 0.71, 0.73), foam);
              if (slick > 0.0) {
                float film = seaFbm(p * 0.12 + uTime * 0.01) * 2.4 + slick;
                vec3 hue = 0.5 + 0.5 * cos(6.2831 * (film + vec3(0.0, 0.33, 0.67)));
                vec3 sheen = mix(vec3(dot(hue, vec3(0.333))), hue, 0.45);
                col = mix(col, col * 0.62 + sheen * 0.05 * (0.3 + fres), slick);
              }
              alpha = max(mix(0.80, 1.0, smoothstep(0.02, 0.35, fres)), max(foam, slick * 0.93));
              col = mix(col, HAZE, smoothstep(180.0, ${(RADIUS * 0.96).toFixed(1)}, dist));
            } else {
              float up = clamp(dot(dir, N), 0.0, 1.0);
              float window = smoothstep(0.63, 0.70, up);
              // Fuori dalla finestra il raggio esce quasi radente: si vede l'orizzonte.
              vec3 T = normalize(vec3(dir.x, 0.05 + 0.95 * window * dir.y, dir.z));
              vec3 sky = seaSky(T, uTime) * vec3(0.72, 1.0, 1.02) * 1.15;
              vec3 mirror = uWater * (0.55 + 0.9 * n0);
              col = mix(mirror, sky, window) * (1.0 - 0.75 * slick);
              float fog = 1.0 - exp(-uDensity * uDensity * dist * dist);
              col = mix(col, uWater, fog);
            }
            gl_FragColor = vec4(col, alpha);
          }`,
      }),
    [water],
  );
  useEffect(
    () => () => {
      geo.dispose();
      material.dispose();
    },
    [geo, material],
  );
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    const d = depth();
    material.uniforms.uTime.value = visualTime();
    material.uniforms.uDensity.value = density();
    material.uniforms.uOil.value = oil();
    // La schiuma sta solo dove lo scafo inclinato taglia la superficie: x sin θ + y cos θ = d
    // con y fra −h e +h.
    const a = pitch();
    const s = Math.sin(a);
    const c = Math.cos(a);
    const half = loa * 0.49;
    let x0 = -half;
    let x1 = half;
    if (Math.abs(s) > 0.02) {
      const u = (d - halfHeight * c) / s;
      const v = (d + halfHeight * c) / s;
      x0 = Math.max(-half, Math.min(u, v));
      x1 = Math.min(half, Math.max(u, v));
    } else if (d > halfHeight) x1 = x0;
    const span = Math.max(0, x1 - x0) / 2;
    material.uniforms.uHull.value.set(((x0 + x1) / 2) * c, Math.max(0.5, span * c), beam * 0.62, THREE.MathUtils.smoothstep(span, 0.5, 6));
    const m = ref.current;
    if (!m) return;
    m.position.y = d;
    // Da sotto è lo sfondo di bolle, raggi e particelle; da sopra le copre.
    m.renderOrder = camera.position.y > d ? 3 : -50;
  });
  return <mesh ref={ref} geometry={geo} material={material} frustumCulled={false} />;
}

/** Cielo: si vede solo con la camera sopra l'acqua; sotto l'orizzonte prosegue la foschia. */
export function Sky({ above }: { above: () => boolean }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: { uTime: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          ${SEA_GLSL}
          uniform float uTime;
          varying vec3 vDir;
          void main() { gl_FragColor = vec4(seaSky(normalize(vDir), uTime), 1.0); }`,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    const m = ref.current;
    if (!m) return;
    m.visible = above();
    m.position.copy(camera.position);
    material.uniforms.uTime.value = visualTime();
  });
  return (
    <mesh ref={ref} material={material} frustumCulled={false} renderOrder={-100} visible={false}>
      <sphereGeometry args={[400, 48, 32]} />
    </mesh>
  );
}
