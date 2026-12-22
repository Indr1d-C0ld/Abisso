/**
 * Mare e cielo dell'Atlantico: costanti e GLSL condivisi fra superficie, cielo e scafo a
 * galla. È resa, non oceanografia: mare lungo e moderato (altezza d'onda circa un metro)
 * sotto un cielo coperto. L'unica fisica è la dispersione in acqua profonda, ω² = g k.
 */

export type Wave = { len: number; amp: number; dir: number; phase: number };

/** Dalla più lunga alla più corta: lunghezza e ampiezza in m, direzione in rad. */
export const WAVES: Wave[] = [
  { len: 71, amp: 0.2, dir: 0.5, phase: 0.0 },
  { len: 43, amp: 0.12, dir: 0.15, phase: 1.7 },
  { len: 26, amp: 0.075, dir: 0.95, phase: 4.1 },
  { len: 14.5, amp: 0.055, dir: 0.3, phase: 2.6 },
  { len: 8.2, amp: 0.03, dir: -0.35, phase: 5.2 },
  { len: 4.7, amp: 0.016, dir: 0.8, phase: 0.9 },
];

export const waveK = (w: Wave) => (2 * Math.PI) / w.len;
export const waveOmega = (w: Wave) => Math.sqrt(9.81 * waveK(w));

/** Altezza del mare lungo (le tre onde maggiori) in un punto: muove lo scafo a galla. */
export function swellHeight(x: number, z: number, t: number) {
  let h = 0;
  for (const w of WAVES.slice(0, 3)) {
    h += w.amp * Math.sin(waveK(w) * (Math.cos(w.dir) * x + Math.sin(w.dir) * z) - waveOmega(w) * t + w.phase);
  }
  return h;
}

const f = (v: number) => {
  const s = v.toFixed(5);
  return s.includes(".") ? s : `${s}.0`;
};

/** Direzione del sole velato (verso il sole), unitaria. */
export const SUN: [number, number, number] = [-0.512, 0.512, 0.69];

export const SEA_GLSL = /* glsl */ `
const vec3 SUN = vec3(${SUN.map(f).join(", ")});
const vec3 HAZE = vec3(0.50, 0.565, 0.60);
vec2 seaGrad(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  float a = 6.2831853 * fract((p.x + p.y) * p.x * 7.13);
  return vec2(cos(a), sin(a));
}
// Rumore a gradiente (0–1): quello a valori lasciava vedere la griglia.
float seaNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n = mix(mix(dot(seaGrad(i), f), dot(seaGrad(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
                mix(dot(seaGrad(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(seaGrad(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y);
  return 0.5 + 0.72 * n;
}
float seaFbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * seaNoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
  return s;
}
// Quota e pendenze (dh/dx, dh/dz) delle onde; quelle corte svaniscono con la distanza.
vec3 seaWaves(vec2 p, float t, float dist) {
  vec3 o = vec3(0.0);
  float ph, a;
${WAVES.map((w) => {
  const k = waveK(w);
  return `  a = ${f(w.amp)} * exp(-dist / ${f(w.len * 14)});
  ph = ${f(k)} * dot(p, vec2(${f(Math.cos(w.dir))}, ${f(Math.sin(w.dir))})) - ${f(waveOmega(w))} * t + ${f(w.phase)};
  o += vec3(a * sin(ph), a * ${f(k)} * cos(ph) * vec2(${f(Math.cos(w.dir))}, ${f(Math.sin(w.dir))}));`;
}).join("\n")}
  return o;
}
const vec3 SEA_DEEP = vec3(0.010, 0.046, 0.060);
// Cielo come lo rende un mare mosso: solo il gradiente e le masse grandi, niente nuvole nitide.
vec3 seaSkySoft(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(HAZE * 0.92, vec3(0.19, 0.25, 0.30), pow(h, 0.42));
  return c * (0.82 + 0.36 * seaNoise(d.xz / (h + 0.3) * 0.8));
}
// Cielo coperto con squarci chiari: foschia all'orizzonte, più scuro in alto.
vec3 seaSky(vec3 d, float t) {
  float h = max(d.y, 0.0);
  vec3 c = mix(HAZE, vec3(0.20, 0.27, 0.33), pow(h, 0.5));
  vec2 q = d.xz / (h + 0.16);
  float cl = seaFbm(q * 0.9 + vec2(t * 0.004, 0.0));
  float cl2 = seaFbm(q * 2.3 + 7.0 + vec2(t * 0.006, 0.0));
  float cover = smoothstep(0.32, 0.72, cl * 0.75 + cl2 * 0.3);
  vec3 cloud = mix(vec3(0.64, 0.67, 0.68), vec3(0.23, 0.28, 0.32), smoothstep(0.42, 0.82, cl2 * 0.7 + cl * 0.55));
  c = mix(c, cloud, cover * smoothstep(0.004, 0.11, h) * 0.9);
  // Sotto l'orizzonte prosegue il mare: foschia subito sotto la riga, poi acqua scura.
  if (d.y < 0.0) return mix(HAZE, SEA_DEEP, smoothstep(0.06, 0.25, -d.y));
  float s = max(dot(d, SUN), 0.0);
  return c + vec3(0.42, 0.38, 0.30) * (0.35 * pow(s, 7.0) + 0.5 * pow(s, 90.0));
}
`;
