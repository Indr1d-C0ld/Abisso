import * as THREE from "three";
import { LOOK_CAUSTICS, LOOK_FOG, LOOK_GLSL, type Look } from "@/render/look";
import { PLATING_COLOR, PLATING_GLSL, PLATING_WET } from "@/render/plating";
import { OUTER_FACTOR, type ChargeResult } from "@/sim/model";

/**
 * Danno sullo scafo calcolato nello shader, per pixel.
 *
 * La gravità è la stessa di `severityAtPoint(..., "outer")` in src/sim/model.ts:
 * per ogni carica che scoppia, u = distanza / max(0,45, rSplit · OUTER_FACTOR), effetto
 * `effectFromU(u)`, ×0,35 per l'urto senza bolla; si tiene il massimo. Se cambia lì,
 * va cambiata qui (GLSL `effectFromU`) e in tests/render.test.ts.
 *
 * Squarci e ammaccature arrivano dalle "ferite" calcolate da `stamp()` sullo scafo
 * parametrico, così rivestimento e geometria del calcolo restano coerenti.
 */

export const MAX_CHARGES = 32;
export const MAX_WOUNDS = 32;

export type Wound = {
  /** Carica che l'ha prodotta (per la comparsa nel tempo). */
  chargeId?: string;
  x: number;
  y: number;
  z: number;
  hole: number;
  dentR: number;
  amp: number;
  iny: number;
  inz: number;
  /** Freccia permanente fra le ordinate (Nurick–Martin), m. */
  dish?: number;
  /** Numero di petali dello squarcio. */
  petals?: number;
  /** Fase angolare dei petali, rad. */
  phase?: number;
};

export type DamageUniforms = {
  uCharges: { value: THREE.Vector4[] };
  uChargeK: { value: number[] };
  uChargeCount: { value: number };
  uWounds: { value: THREE.Vector4[] };
  uWoundsB: { value: THREE.Vector4[] };
  /** (freccia fra le ordinate, petali, fase, 0). */
  uWoundsC: { value: THREE.Vector4[] };
  uWoundCount: { value: number };
  /** Passo delle ordinate, m. */
  uFrameS: { value: number };
  /** 0 = Controllo (scala analitica della legenda), 1 = Atlantico (resa realistica). */
  uMode: { value: number };
  /** Spostamento verticale della frusta alle estremità, m (già moltiplicato per seno e smorzamento). */
  uWhip: { value: number };
  uLoa: { value: number };
  /**
   * Posa del battello (assetto della Fase 4) e sua inversa. Le ferite sono nel riferimento
   * del battello: lo shader torna lì, deforma e poi riapplica la posa.
   */
  uBoat: { value: THREE.Matrix4 };
  uBoatInv: { value: THREE.Matrix4 };
  /** Implosione del corpo resistente, 0–1 (Fase 4). */
  uCrush: { value: number };
  /**
   * Vuoto per gli interni arredati: il modello esterno ha facce anche dove stanno i locali.
   * uCore = (acceso, semilunghezza del corpo resistente, 0, 0), raggi a passo costante da poppa,
   * torretta (centro, semiasse, mezza larghezza, cielo), lobo inferiore del XXI (x0, x1, y, r).
   */
  uCore: { value: THREE.Vector4 };
  uCoreR: { value: Float32Array };
  uCoreT: { value: THREE.Vector4 };
  uCoreL: { value: THREE.Vector4 };
};

export const CORE_N = 41;

export function createDamageUniforms(): DamageUniforms {
  return {
    uCharges: { value: Array.from({ length: MAX_CHARGES }, () => new THREE.Vector4()) },
    uChargeK: { value: new Array(MAX_CHARGES).fill(0) },
    uChargeCount: { value: 0 },
    uWounds: { value: Array.from({ length: MAX_WOUNDS }, () => new THREE.Vector4()) },
    uWoundsB: { value: Array.from({ length: MAX_WOUNDS }, () => new THREE.Vector4()) },
    uWoundsC: { value: Array.from({ length: MAX_WOUNDS }, () => new THREE.Vector4()) },
    uWoundCount: { value: 0 },
    uFrameS: { value: 0.6 },
    uMode: { value: 0 },
    uWhip: { value: 0 },
    uLoa: { value: 67 },
    uBoat: { value: new THREE.Matrix4() },
    uBoatInv: { value: new THREE.Matrix4() },
    uCrush: { value: 0 },
    uCore: { value: new THREE.Vector4() },
    uCoreR: { value: new Float32Array(CORE_N) },
    uCoreT: { value: new THREE.Vector4() },
    uCoreL: { value: new THREE.Vector4() },
  };
}

/** Raggio sul fasciame esterno e peso della carica, come in severityAtPoint. */
export function chargeTerms(c: ChargeResult) {
  if (c.yield === "none") return null;
  return { radius: Math.max(0.45, c.rSplit * OUTER_FACTOR), k: c.yield === "mechanical" ? 0.35 : 1 };
}

type DamageMeta = {
  chargeIds: string[];
  baseK: number[];
  woundCharge: (string | undefined)[];
  baseHole: number[];
  baseAmp: number[];
  baseDish: number[];
};
const META = new WeakMap<DamageUniforms, DamageMeta>();

export function updateDamageUniforms(
  u: DamageUniforms,
  charges: ChargeResult[],
  wounds: Wound[],
  mode: "controllo" | "atlantico",
) {
  const meta: DamageMeta = { chargeIds: [], baseK: [], woundCharge: [], baseHole: [], baseAmp: [], baseDish: [] };
  let n = 0;
  for (const c of charges) {
    const t = chargeTerms(c);
    if (!t || n >= MAX_CHARGES) continue;
    u.uCharges.value[n].set(c.x, c.y, c.z, t.radius);
    u.uChargeK.value[n] = t.k;
    meta.chargeIds.push(c.id);
    meta.baseK.push(t.k);
    n++;
  }
  u.uChargeCount.value = n;
  let m = 0;
  for (const w of wounds) {
    if (m >= MAX_WOUNDS) break;
    u.uWounds.value[m].set(w.x, w.y, w.z, w.hole);
    u.uWoundsB.value[m].set(w.dentR, w.amp, w.iny, w.inz);
    u.uWoundsC.value[m].set(w.dish ?? 0, w.petals ?? 0, w.phase ?? 0, 0);
    meta.baseDish.push(w.dish ?? 0);
    meta.woundCharge.push(w.chargeId);
    meta.baseHole.push(w.hole);
    meta.baseAmp.push(w.amp);
    m++;
  }
  u.uWoundCount.value = m;
  u.uMode.value = mode === "atlantico" ? 1 : 0;
  META.set(u, meta);
}

/**
 * Comparsa nel tempo: `arrival(chargeId)` in [0, 1] scala la gravità di quella carica,
 * l'ampiezza delle ammaccature e apre lo squarcio (raggio da 0 al valore pieno).
 * Con arrival sempre 1 si torna allo stato finale calcolato.
 */
export function applyDamageTime(u: DamageUniforms, arrival: (chargeId: string) => number) {
  const meta = META.get(u);
  if (!meta) return;
  meta.chargeIds.forEach((id, i) => {
    u.uChargeK.value[i] = meta.baseK[i] * arrival(id);
  });
  meta.woundCharge.forEach((id, i) => {
    const a = id ? arrival(id) : 1;
    u.uWounds.value[i].w = meta.baseHole[i] * THREE.MathUtils.smoothstep(a, 0.2, 1);
    u.uWoundsB.value[i].y = meta.baseAmp[i] * a;
    u.uWoundsC.value[i].x = meta.baseDish[i] * a;
  });
}

/** Uniform del danno e deformazioni d'insieme (colpo di frusta, implosione): anche per gli interni. */
export const DAMAGE_COMMON = /* glsl */ `
#define MAX_CHARGES ${MAX_CHARGES}
#define MAX_WOUNDS ${MAX_WOUNDS}
uniform vec4 uCharges[MAX_CHARGES];
uniform float uChargeK[MAX_CHARGES];
uniform int uChargeCount;
uniform vec4 uWounds[MAX_WOUNDS];
uniform vec4 uWoundsB[MAX_WOUNDS];
uniform vec4 uWoundsC[MAX_WOUNDS];
uniform int uWoundCount;
uniform float uFrameS;
uniform float uMode;
uniform float uWhip;
uniform float uLoa;
uniform mat4 uBoat;
uniform mat4 uBoatInv;
uniform float uCrush;
varying vec3 vDmgWorld;
// Primo modo libero–libero (src/sim/response.ts), normalizzato a 1 alle estremità.
float whipMode( float xi ) {
  float b = 4.730040745 * clamp( xi, 0.0, 1.0 );
  return 0.5 * ( cosh( b ) + cos( b ) - 0.982502215 * ( sinh( b ) + sin( b ) ) );
}
// Implosione: la sezione si ovalizza e cede fra le ordinate (instabilità generale), verso
// l'asse. Forma di resa, non calcolata: ovalizzazione n = 2 simmetrica (niente flessione
// apparente dello scafo), sette campate lungo lo scafo, estremità più rigide.
vec3 crushOffset( vec3 p ) {
  if ( uCrush <= 0.0 ) return vec3( 0.0 );
  float r = length( p.yz );
  if ( r < 0.05 ) return vec3( 0.0 );
  float th = atan( p.y, p.z );
  float lobe = 0.3 + 0.7 * max( 0.0, cos( 2.0 * th ) );
  float xi = p.x / uLoa + 0.5;
  float bay = sin( 3.14159265 * xi * 7.0 );
  float env = smoothstep( 0.03, 0.15, xi ) * smoothstep( 0.03, 0.15, 1.0 - xi );
  float d = uCrush * 0.5 * min( r, 2.4 ) * lobe * ( 0.4 + 0.6 * bay * bay ) * env;
  return vec3( 0.0, -p.y / r * d, -p.z / r * d );
}
`;

const VERTEX_PROJECT = /* glsl */ `
vec4 dmgWorld = uBoatInv * modelMatrix * vec4( transformed, 1.0 );
// Ammaccature: stesso profilo di stamp() (u², verso l'asse del battello).
vec3 dmgP = dmgWorld.xyz;
for ( int i = 0; i < MAX_WOUNDS; i++ ) {
  if ( i >= uWoundCount ) break;
  float d = distance( dmgP, uWounds[i].xyz );
  float r = uWoundsB[i].x;
  if ( d < r ) {
    float u = 1.0 - d / r;
    dmgWorld.yz += uWoundsB[i].zw * uWoundsB[i].y * u * u;
    // Cuscini fra le ordinate: la lamiera rientra fra un anello e l'altro (Nurick–Martin),
    // le ordinate restano. Profilo sin² lungo lo scafo, inviluppo radiale u.
    float fr = sin( 3.14159265 * dmgP.x / uFrameS );
    dmgWorld.yz += uWoundsB[i].zw * uWoundsC[i].x * u * fr * fr;
  }
}
dmgWorld.y += uWhip * whipMode( dmgP.x / uLoa + 0.5 );
dmgWorld.xyz += crushOffset( dmgP );
vDmgWorld = dmgP;
vPlate = dmgP;
vPlateN = normalize( mat3( uBoatInv ) * mat3( modelMatrix ) * objectNormal );
dmgWorld = uBoat * dmgWorld;
vLookWorld = dmgWorld.xyz;
#ifdef USE_FOG
  vFogDepth = - ( viewMatrix * dmgWorld ).z;
#endif
vec4 mvPosition = viewMatrix * dmgWorld;
gl_Position = projectionMatrix * mvPosition;
`;

/** Copia GLSL di effectFromU() in src/sim/model.ts (tests/render.test.ts la confronta). */
export const GLSL_EFFECT_FROM_U = /* glsl */ `
float effectFromU( float u ) {
  if ( u <= 0.0 ) return 1.0;
  if ( u < 1.0 ) return 1.0 - 0.08 * u;
  if ( u < 2.0 ) return 0.92 - 0.34 * ( u - 1.0 );
  if ( u < 4.0 ) return 0.58 - 0.19 * ( u - 2.0 );
  if ( u < 7.0 ) return 0.2 * ( 1.0 - ( u - 4.0 ) / 3.0 );
  return 0.0;
}
`;

const FRAGMENT_FUNCS = /* glsl */ `
float dmgHash( vec3 p ) {
  p = fract( p * 0.3183099 + 0.1 );
  p *= 17.0;
  return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float dmgNoise( vec3 x ) {
  vec3 i = floor( x );
  vec3 f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( dmgHash( i + vec3( 0, 0, 0 ) ), dmgHash( i + vec3( 1, 0, 0 ) ), f.x ),
                   mix( dmgHash( i + vec3( 0, 1, 0 ) ), dmgHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( dmgHash( i + vec3( 0, 0, 1 ) ), dmgHash( i + vec3( 1, 0, 1 ) ), f.x ),
                   mix( dmgHash( i + vec3( 0, 1, 1 ) ), dmgHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
${GLSL_EFFECT_FROM_U}
float dmgSeverity( vec3 p ) {
  float m = 0.0;
  for ( int i = 0; i < MAX_CHARGES; i++ ) {
    if ( i >= uChargeCount ) break;
    float s = effectFromU( distance( p, uCharges[i].xyz ) / uCharges[i].w ) * uChargeK[i];
    m = max( m, s );
  }
  return m;
}
// Vicinanza allo scoppio, 0–1: la vernice salta dove l'onda è ancora forte, non ovunque arrivi
// un danno (la gravità del modello si estende molto più in là).
float dmgNear( vec3 p ) {
  float m = 0.0;
  for ( int i = 0; i < MAX_CHARGES; i++ ) {
    if ( i >= uChargeCount ) break;
    m = max( m, ( 1.0 - smoothstep( 0.22, 1.0, distance( p, uCharges[i].xyz ) / uCharges[i].w ) ) * uChargeK[i] );
  }
  return m;
}
// Scala della legenda, con le stesse soglie di levelOf(): 0,1 · 0,28 · 0,55 · 0,85.
vec3 dmgLegend( float s ) {
  vec3 c0 = vec3( 0.77, 0.80, 0.72 );
  vec3 c1 = vec3( 0.88, 0.77, 0.42 );
  vec3 c2 = vec3( 0.83, 0.47, 0.23 );
  vec3 c3 = vec3( 0.71, 0.32, 0.23 );
  vec3 c4 = vec3( 0.16, 0.09, 0.08 );
  if ( s < 0.1 ) return mix( c0, c1, s / 0.1 );
  if ( s < 0.28 ) return mix( c1, c2, ( s - 0.1 ) / 0.18 );
  if ( s < 0.55 ) return mix( c2, c3, ( s - 0.28 ) / 0.27 );
  if ( s < 0.85 ) return mix( c3, c4, ( s - 0.55 ) / 0.3 );
  return c4;
}
`;

/**
 * Contorno dello squarcio, uguale qui e nella geometria dei petali (Petals.tsx): raggio in
 * funzione dell'angolo, con le lacerazioni fra un petalo e l'altro. `holeEdge` è la copia
 * in TypeScript; tests/render.test.ts le confronta.
 */
export function holeEdge(th: number, petals: number, phase: number) {
  const lobes = petals > 0.5 ? 0.2 * Math.pow(0.5 + 0.5 * Math.cos(petals * th + phase), 3) - 0.05 : 0;
  return 1 + lobes + 0.045 * Math.sin(7 * th + phase * 3.1) + 0.035 * Math.sin(13 * th - phase * 5.3) + 0.022 * Math.sin(29 * th + phase * 1.7);
}

export const GLSL_HOLE_EDGE = /* glsl */ `
float holeEdge( float th, float petals, float phase ) {
  float lobes = petals > 0.5 ? 0.2 * pow( 0.5 + 0.5 * cos( petals * th + phase ), 3.0 ) - 0.05 : 0.0;
  return 1.0 + lobes + 0.045 * sin( 7.0 * th + phase * 3.1 ) + 0.035 * sin( 13.0 * th - phase * 5.3 ) + 0.022 * sin( 29.0 * th + phase * 1.7 );
}
`;

/** Prima di tutto: gravità, squarci, ammaccature. Lascia dmgSev, dmgRim, dmgLip, dmgH. */
const FRAGMENT_COLOR = /* glsl */ `
float dmgSev = dmgSeverity( vDmgWorld );
float dmgRim = 0.0;
float dmgLip = 0.0;
float dmgCrack = 0.0;
// Rilievo delle ammaccature, m (negativo = rientra): la geometria si sposta già nel vertice,
// ma le normali no; senza questo la lamiera ammaccata resterebbe liscia alla luce.
float dmgH = 0.0;
for ( int i = 0; i < MAX_WOUNDS; i++ ) {
  if ( i >= uWoundCount ) break;
  vec3 v = vDmgWorld - uWounds[i].xyz;
  vec3 nIn = vec3( 0.0, uWoundsB[i].z, uWoundsB[i].w );
  float dentR = uWoundsB[i].x;
  float d3 = length( v );
  if ( d3 < dentR ) {
    float u = 1.0 - d3 / dentR;
    float fr = sin( 3.14159265 * vDmgWorld.x / uFrameS );
    dmgH -= uWoundsB[i].y * u * u + uWoundsC[i].x * u * fr * fr;
    // Pieghe a raggiera, dove la lamiera si è accorciata.
    float th0 = atan( dot( v, vec3( 0.0, nIn.z, -nIn.y ) ), v.x );
    dmgH -= 0.05 * uWoundsB[i].y * u * ( 0.5 + 0.5 * sin( th0 * 9.0 + lkNoise( vDmgWorld * 1.1 ) * 5.0 ) );
  }
  float h = uWounds[i].w;
  if ( h <= 0.0 ) continue;
  float depth = dot( v, nIn );
  if ( abs( depth ) > 1.6 + h ) continue;
  float t2 = dot( v, vec3( 0.0, nIn.z, -nIn.y ) );
  float lateral = length( vec2( v.x, t2 ) );
  float th = atan( t2, v.x );
  float edge = h * holeEdge( th, uWoundsC[i].y, uWoundsC[i].z );
  if ( lateral < edge ) discard;
  dmgRim = max( dmgRim, 1.0 - smoothstep( edge, edge + h * 0.75 + 0.15, lateral ) );
  dmgLip = max( dmgLip, 1.0 - smoothstep( edge, edge + 0.018 + h * 0.022, lateral ) );
  // Il labbro si piega verso l'interno prima di strapparsi.
  float roll = 1.0 - smoothstep( edge, edge + h * 0.42, lateral );
  dmgH -= roll * roll * h * 0.22;
  // Cricche: poche, sottili, dalle radici degli strappi verso fuori.
  float spokes = abs( sin( th * uWoundsC[i].y * 0.5 + uWoundsC[i].z * 0.5 + ( lkNoise( vDmgWorld * 3.0 ) - 0.5 ) * 0.5 ) );
  float reach = 1.0 - smoothstep( edge, edge + h * ( 0.5 + 0.5 * lkNoise( vec3( th * 3.0, 1.0, 2.0 ) ) ), lateral );
  dmgCrack = max( dmgCrack, ( 1.0 - smoothstep( 0.0, 0.028 + fwidth( spokes ), spokes ) ) * reach );
}
Plating plt = plating( vPlate, vPlateN );
float dmgBare = 0.0;
float dmgPrimer = 0.0;
${PLATING_COLOR}
if ( uMode < 0.5 ) {
  // Controllo: la tinta è l'indice di gravità, leggibile come la legenda.
  float w = smoothstep( 0.06, 0.22, dmgSev ) * 0.88;
  diffuseColor.rgb = mix( diffuseColor.rgb, dmgLegend( dmgSev ) * ( 1.0 - 0.2 * plt.seam ), w );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.1, 0.07, 0.06 ), max( dmgRim * dmgRim * 0.7, dmgCrack ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.95, 0.9, 0.8 ), dmgLip * 0.7 );
} else {
  // Atlantico. Sott'acqua non brucia niente: l'urto fa saltare la vernice a scaglie, prima fino
  // al minio poi fino all'acciaio, e dove la lamiera ha ceduto resta la linea delle ordinate.
  float flakes = lkFbm( vDmgWorld * 1.7 ) * 0.66 + lkFbm( vDmgWorld * 8.0 ) * 0.34;
  float onFrame = 1.0 - abs( sin( 3.14159265 * vDmgWorld.x / uFrameS ) );
  // Poche scaglie dove ci sono solo falle, larghe chiazze vicino alla rottura.
  float near = dmgNear( vDmgWorld );
  float shock = 0.16 * smoothstep( 0.24, 0.6, dmgSev ) + 0.62 * near * near + 0.12 * onFrame * near + dmgRim * 0.30 + plt.seam * 0.10 * near;
  float cut = 0.80 - shock * 0.36;
  dmgPrimer = smoothstep( cut - 0.028, cut - 0.016, flakes ) * step( 0.18, dmgSev );
  dmgBare = smoothstep( cut + 0.012, cut + 0.028, flakes ) * step( 0.18, dmgSev );
  if ( uKind > 1.5 && uKind < 2.5 ) { dmgPrimer = 0.0; dmgBare *= 0.0; diffuseColor.rgb *= 1.0 - 0.25 * smoothstep( 0.3, 0.9, dmgSev ); }
  vec3 primer = vec3( 0.235, 0.070, 0.040 ) * ( 0.75 + 0.5 * flakes );
  vec3 steel = mix( vec3( 0.235, 0.24, 0.24 ), vec3( 0.21, 0.115, 0.062 ), smoothstep( 0.42, 0.62, lkFbm( vDmgWorld * 3.1 + 9.0 ) ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, primer, dmgPrimer );
  diffuseColor.rgb = mix( diffuseColor.rgb, steel, dmgBare );
  // Ombra sottile sotto il bordo della scaglia: la vernice ha uno spessore.
  diffuseColor.rgb *= 1.0 - 0.45 * smoothstep( cut - 0.040, cut - 0.028, flakes ) * ( 1.0 - dmgPrimer ) * step( 0.18, dmgSev );
  // Residui dell'esplosivo: un alone scuro, solo attorno allo squarcio.
  float soot = dmgRim * dmgRim * ( 0.45 + 0.55 * lkFbm( vDmgWorld * 1.3 + 5.0 ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.22 + vec3( 0.006 ), soot * 0.9 );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.012 ), dmgCrack * 0.95 );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.60, 0.59, 0.56 ), dmgLip * 0.9 );
}
${PLATING_WET}
`;

const FRAGMENT_NORMAL = /* glsl */ `
{
  // Lamiera spiegazzata dove il danno cresce: onde larghe e pieghe, non rumore fine.
  float crumple = smoothstep( 0.3, 0.85, dmgSev );
  float folds = ( lkFbm( vDmgWorld * vec3( 0.9, 1.3, 1.3 ) ) - 0.5 ) * 0.10 * crumple + ( lkNoise( vDmgWorld * 4.5 ) - 0.5 ) * 0.022 * ( crumple * 0.6 + dmgRim );
  float scale = uMode < 0.5 ? 0.7 : 1.0;
  float h = plt.height + ( dmgH + folds ) * scale - ( dmgPrimer + dmgBare ) * 0.0016 - dmgCrack * 0.01;
  normal = plBump( normal, h, -vViewPosition );
}
`;

const FRAGMENT_ROUGH = /* glsl */ `
if ( uKind < 1.5 || uKind > 2.5 ) roughnessFactor = clamp( roughnessFactor * ( 0.86 + 0.34 * plt.grime ), 0.24, 0.95 );
if ( uGrit > 0.5 ) {
  roughnessFactor = mix( roughnessFactor, 0.93, plt.rust );
  roughnessFactor = mix( roughnessFactor, 0.55, plt.slime * 0.6 );
}
roughnessFactor = mix( roughnessFactor, 0.80, dmgPrimer );
roughnessFactor = mix( roughnessFactor, 0.55, dmgBare );
roughnessFactor = mix( roughnessFactor, 0.90, dmgRim * dmgRim * 0.8 );
roughnessFactor = mix( roughnessFactor, 0.28, dmgLip );
roughnessFactor = mix( roughnessFactor, 0.16, plWet * 0.85 );
`;

const FRAGMENT_METAL = /* glsl */ `
if ( uKind > 0.5 && ( uKind < 1.5 || uKind > 2.5 ) ) metalnessFactor *= 0.35; // vernice, non metallo nudo
metalnessFactor = mix( metalnessFactor, 0.0, max( plt.rust * uGrit, dmgPrimer ) );
metalnessFactor = mix( metalnessFactor, 0.62, dmgBare * ( 1.0 - dmgRim ) );
metalnessFactor = mix( metalnessFactor, 0.90, dmgLip );
`;

/** Che cosa riveste un materiale: decide lamiere, legno o semplice sporco. */
export type SurfaceKind = 0 | 1 | 2 | 3;

export type Surface = {
  kind: SurfaceKind;
  /** Galleggiamento nel riferimento del battello, m (y). */
  waterline: number;
  /** Quota del ponte, m (y). */
  deckY: number;
};

/** Toglie dal modello esterno ciò che cade dentro il corpo resistente o la torretta. */
export const CORE_FUNCS = /* glsl */ `
uniform vec4 uCore;
uniform float uCoreR[${CORE_N}];
uniform vec4 uCoreT;
uniform vec4 uCoreL;
bool inHull( vec3 p ) {
  if ( abs( p.x ) < uCore.y ) {
    float s = ( p.x + uCore.y ) / ( 2.0 * uCore.y ) * ${(CORE_N - 1).toFixed(1)};
    int i = int( s );
    float r = mix( uCoreR[i], uCoreR[ min( i + 1, ${CORE_N - 1} ) ], fract( s ) ) + 0.03;
    if ( dot( p.yz, p.yz ) < r * r ) return true;
  }
  if ( p.x > uCoreL.x && p.x < uCoreL.y && length( vec2( p.y - uCoreL.z, p.z ) ) < uCoreL.w ) return true;
  return false;
}
bool inCore( vec3 p ) {
  if ( uCore.x < 0.5 ) return false;
  if ( inHull( p ) ) return true;
  vec2 t = vec2( ( p.x - uCoreT.x ) / uCoreT.y, p.z / uCoreT.z );
  return uCoreT.w > 0.0 && p.y > 0.0 && p.y < uCoreT.w && dot( t, t ) < 1.02;
}
`;

const VARYINGS = /* glsl */ `
varying vec3 vPlate;
varying vec3 vPlateN;
varying vec3 vLookWorld;
`;

/** Applica dettaglio, acqua e danno a un MeshStandardMaterial (lo modifica: passare un clone). */
export function applyDamage(mat: THREE.MeshStandardMaterial, uniforms: DamageUniforms, look: Look, surface: Surface) {
  const own = { uKind: { value: surface.kind }, uWaterline: { value: surface.waterline }, uDeckY: { value: surface.deckY } };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, look, own);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${DAMAGE_COMMON}\n${VARYINGS}`)
      .replace("#include <project_vertex>", VERTEX_PROJECT)
      .replace("#include <fog_vertex>", "");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${DAMAGE_COMMON}\n${VARYINGS}\n${LOOK_GLSL}\n${PLATING_GLSL}\n${GLSL_HOLE_EDGE}\n${FRAGMENT_FUNCS}\n${CORE_FUNCS}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nif ( inCore( vDmgWorld ) ) discard;\n${FRAGMENT_COLOR}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${FRAGMENT_ROUGH}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${FRAGMENT_METAL}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${FRAGMENT_NORMAL}`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${LOOK_CAUSTICS}`)
      .replace("#include <fog_fragment>", LOOK_FOG);
  };
  mat.customProgramCacheKey = () => "abisso-damage-v7";
  mat.needsUpdate = true;
  return mat;
}

/**
 * Solo dettaglio, acqua e caustiche, senza danno: armi, detriti, petali e pezzi strutturali.
 * Le coordinate sono quelle dell'oggetto, moltiplicate per `scale` (gli ordigni sono piccoli:
 * graffi e ruggine vanno infittiti).
 */
export function applyWeathering(mat: THREE.MeshStandardMaterial, look: Look, opt: { scale?: number; rust?: number } = {}) {
  const own = {
    uKind: { value: 0 },
    uWaterline: { value: -1e3 },
    uDeckY: { value: 0 },
    uFrameS: { value: 0.6 },
    uObjScale: { value: opt.scale ?? 1 },
    uRust: { value: opt.rust ?? 1 },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look, own);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VARYINGS}\nuniform float uObjScale;`)
      .replace(
        "#include <project_vertex>",
        `vec4 lkLocal = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          lkLocal = instanceMatrix * lkLocal;
          vPlate = ( transformed + instanceMatrix[3].xyz * 0.37 ) * uObjScale;
        #else
          vPlate = transformed * uObjScale;
        #endif
        vPlateN = objectNormal;
        vLookWorld = ( modelMatrix * lkLocal ).xyz;
        #include <project_vertex>`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uFrameS;\nuniform float uRust;\n${VARYINGS}\n${LOOK_GLSL}\n${PLATING_GLSL}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        Plating plt = plating( vPlate, vPlateN );
        plt.rust = clamp( plt.rust * uRust, 0.0, 1.0 );
        ${PLATING_COLOR}
        // Vernici nere generate: un ordigno era grigio scuro, non un buco nell'immagine.
        diffuseColor.rgb = max( diffuseColor.rgb, vec3( 0.050, 0.056, 0.056 ) * ( 0.8 + 0.5 * plt.grime ) );
        ${PLATING_WET}
        // Graffi: tratti sottili fino al metallo.
        float scr = smoothstep( 0.80, 0.86, lkNoise( vPlate * vec3( 3.0, 38.0, 5.0 ) ) ) * smoothstep( 0.45, 0.65, lkNoise( vPlate * 2.1 + 3.0 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.41, 0.39 ), scr * 0.55 * uGrit );`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp( roughnessFactor * ( 0.85 + 0.35 * plt.grime ), 0.2, 0.95 );
        roughnessFactor = mix( roughnessFactor, 0.93, plt.rust * uGrit );
        roughnessFactor = mix( roughnessFactor, 0.35, scr );
        roughnessFactor = mix( roughnessFactor, 0.18, plWet * 0.85 );`,
      )
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix( metalnessFactor, 0.0, plt.rust * uGrit );")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = plBump( normal, plt.height / uObjScaleF + scr * -0.0004, -vViewPosition );")
      .replace("uniform float uRust;", "uniform float uRust;\nuniform float uObjScale;\n#define uObjScaleF uObjScale")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${LOOK_CAUSTICS}`)
      .replace("#include <fog_fragment>", LOOK_FOG);
  };
  mat.customProgramCacheKey = () => "abisso-weather-v1";
  mat.needsUpdate = true;
  return mat;
}

/**
 * Maschera per il corpo resistente sotto il rivestimento: si vede solo dietro gli squarci
 * (entro 1,3 volte il raggio dello squarcio, il massimo del bordo strappato). Il modello generato non è sempre più largo
 * del cilindro del Druckkörper: senza maschera il cilindro sporgerebbe dai fianchi.
 */
export function applyBreachMask(mat: THREE.MeshStandardMaterial, uniforms: DamageUniforms, look: Look) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, look);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${DAMAGE_COMMON}\n${VARYINGS}`)
      .replace("#include <fog_vertex>", "")
      .replace(
        "#include <project_vertex>",
        `vec4 bw = uBoatInv * modelMatrix * vec4( transformed, 1.0 );
        vDmgWorld = bw.xyz;
        bw.y += uWhip * whipMode( bw.x / uLoa + 0.5 );
        bw.xyz += crushOffset( vDmgWorld );
        bw = uBoat * bw;
        vLookWorld = bw.xyz;
        #ifdef USE_FOG
          vFogDepth = - ( viewMatrix * bw ).z;
        #endif
        vec4 mvPosition = viewMatrix * bw;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${DAMAGE_COMMON}\n${VARYINGS}\n${LOOK_GLSL}\n${FRAGMENT_FUNCS}`)
      .replace("#include <fog_fragment>", LOOK_FOG)
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        {
          bool near = false;
          for ( int i = 0; i < MAX_WOUNDS; i++ ) {
            if ( i >= uWoundCount ) break;
            float h = uWounds[i].w;
            if ( h > 0.0 && distance( vDmgWorld, uWounds[i].xyz ) < h * 1.3 ) near = true;
          }
          if ( !near ) discard;
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        // Corpo resistente visto dallo squarcio: acciaio ossidato, cordoni ad anello a ogni
        // ordinata, colature. La luce ci arriva poco: più si va dentro, più è cupo.
        if ( uMode > 0.5 ) {
          float g = lkFbm( vDmgWorld * 1.8 );
          float ring = abs( fract( vDmgWorld.x / uFrameS ) - 0.5 ) * uFrameS;
          diffuseColor.rgb = mix( vec3( 0.20, 0.19, 0.18 ), vec3( 0.27, 0.125, 0.055 ), smoothstep( 0.42, 0.68, g ) );
          diffuseColor.rgb *= 0.55 + 0.45 * smoothstep( 0.0, 0.05, ring );
          diffuseColor.rgb *= 0.42;
        }`,
      );
  };
  mat.customProgramCacheKey = () => "abisso-breach-v6";
  mat.needsUpdate = true;
  return mat;
}
