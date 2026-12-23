import * as THREE from "three";
import { DAMAGE_COMMON, GLSL_HOLE_EDGE, type DamageUniforms } from "@/render/hullMaterial";
import { atlasTexture } from "@/render/interior/atlas";
import type { LightVolume } from "@/render/interior/light";
import { MEDIUM_GLSL } from "@/render/interior/medium";
import { LOOK_GLSL, type Look } from "@/render/look";

/** Ferite del corpo resistente che gli interni sanno mostrare. */
export const MAX_PH_WOUNDS = 6;
export const DIALS = 16;

/** Uniform comuni a tutti i locali di un battello: vista, luci, strumenti, ferite. */
export type InteriorUniforms = {
  uAtlas: { value: THREE.Texture };
  uDial: { value: Float32Array };
  /** Lancette dell'orologio: ore e minuti, in giri. */
  uClock: { value: THREE.Vector2 };
  /** Spaccato: lato tolto (−1 sinistra, +1 dritta), 0 a scafo chiuso. */
  uCutSide: { value: number };
  /** Luce che entra dal taglio: direzione nel mondo, colore; e la luce di fondo. */
  uKeyDir: { value: THREE.Vector3 };
  uKey: { value: THREE.Color };
  uFill: { value: THREE.Color };
  uDamp: { value: number };
  /** Torcia di chi visita, 0–1: si accende quando manca la luce. */
  uTorch: { value: number };
  uPhWounds: { value: THREE.Vector4[] };
  /** Raggio dell'ammaccatura, freccia attuale, direzione verso l'asse (y, z). */
  uPhDents: { value: THREE.Vector4[] };
  uPhPetals: { value: THREE.Vector2[] };
  uPhCount: { value: number };
};

export function createInteriorUniforms(): InteriorUniforms {
  const v4 = () => Array.from({ length: MAX_PH_WOUNDS }, () => new THREE.Vector4());
  return {
    uAtlas: { value: atlasTexture() },
    uDial: { value: new Float32Array(DIALS) },
    uClock: { value: new THREE.Vector2(0.4, 0.2) },
    uCutSide: { value: 0 },
    uKeyDir: { value: new THREE.Vector3(0, 1, 0) },
    uKey: { value: new THREE.Color(0, 0, 0) },
    uFill: { value: new THREE.Color(0, 0, 0) },
    uDamp: { value: 0 },
    uTorch: { value: 0 },
    uPhWounds: { value: v4() },
    uPhDents: { value: v4() },
    uPhPetals: { value: Array.from({ length: MAX_PH_WOUNDS }, () => new THREE.Vector2()) },
    uPhCount: { value: 0 },
  };
}

/** Luce, acqua e lampade di un locale. */
export type RoomUniforms = {
  uVolA: { value: THREE.Data3DTexture };
  uVolB: { value: THREE.Data3DTexture };
  uVolO: { value: THREE.Data3DTexture };
  uVolMin: { value: THREE.Vector3 };
  uVolSize: { value: THREE.Vector3 };
  /** Pelo dell'acqua: quota alla mezzeria del locale, pendenza, ascissa; w = 1 se c'è acqua. */
  uWater: { value: THREE.Vector4 };
  /** Estremi del locale e bombatura delle paratie. */
  uRoomX: { value: THREE.Vector4 };
  /** Cloro: spessore dello strato, densità. */
  uGas: { value: THREE.Vector2 };
  /** Luce media (per acqua e gas) e luce minima di lettura. */
  uGlow: { value: THREE.Color };
  uAid: { value: THREE.Color };
  /** Quanto è agitata l'acqua, 0–1. */
  uStir: { value: number };
  /** Colore per intensità dei due gruppi di lampade. */
  uLampA: { value: THREE.Color };
  uLampB: { value: THREE.Color };
};

const vertexShader = /* glsl */ `
attribute vec4 aMat;
attribute vec3 aColor;
${DAMAGE_COMMON}
#define MAX_PH ${MAX_PH_WOUNDS}
uniform vec4 uPhDents[MAX_PH];
uniform vec4 uPhWounds[MAX_PH];
uniform int uPhCount;
uniform float uCutSide;
varying vec3 vP;
varying vec3 vN;
varying vec3 vWorld;
varying vec3 vCol;
varying vec2 vUv2;
flat varying vec4 vMat;
varying float vDent;
void main() {
  vP = position;
  vN = normal;
  vUv2 = uv;
  vMat = vec4( floor( aMat.x + 0.5 ), floor( aMat.y + 0.5 ) - 1.0, floor( aMat.z + 0.5 ), floor( aMat.w + 0.5 ) );
  vCol = pow( aColor, vec3( 2.2 ) );
  vec3 p = position;
  vDent = 0.0;
  // La lamiera rientra, e chi le sta addosso si sposta con lei; più dentro, gli arredi si scuotono.
  for ( int i = 0; i < MAX_PH; i++ ) {
    if ( i >= uPhCount ) break;
    float d = distance( position, uPhWounds[i].xyz );
    float r = uPhDents[i].x;
    if ( d < r ) {
      float u = 1.0 - d / r;
      p.yz += uPhDents[i].zw * uPhDents[i].y * u * u;
      vDent = max( vDent, u * min( 1.0, uPhDents[i].y * 4.0 ) );
    }
  }
  p.y += uWhip * whipMode( position.x / uLoa + 0.5 );
  p += crushOffset( position );
  vec4 w = uBoat * vec4( p, 1.0 );
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
  // Spaccato: gli arredi del lato di chi guarda si tolgono interi (tutti i vertici in un punto).
  if ( uCutSide * vMat.y > 0.5 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
}
`;

const fragmentShader = /* glsl */ `
precision highp float;
precision highp sampler3D;
${DAMAGE_COMMON}
${LOOK_GLSL}
${GLSL_HOLE_EDGE}
#define MAX_PH ${MAX_PH_WOUNDS}
uniform vec4 uPhDents[MAX_PH];
uniform vec4 uPhWounds[MAX_PH];
uniform vec2 uPhPetals[MAX_PH];
uniform int uPhCount;
uniform sampler2D uAtlas;
uniform float uDial[${DIALS}];
uniform vec2 uClock;
uniform vec3 uLampA, uLampB, uKeyDir, uKey, uFill;
uniform float uCutSide, uDamp, uInside;
uniform sampler3D uVolA, uVolB, uVolO;
uniform vec3 uVolMin, uVolSize;
${MEDIUM_GLSL}
varying vec3 vP;
varying vec3 vN;
varying vec3 vWorld;
varying vec3 vCol;
varying vec2 vUv2;
flat varying vec4 vMat;
varying float vDent;

float needle( vec2 p, float a, float len, float w ) {
  vec2 d = vec2( sin( a ), cos( a ) );
  float along = dot( p, d );
  float side = abs( dot( p, vec2( d.y, -d.x ) ) );
  float half_ = w * ( 1.0 - 0.75 * clamp( along / len, 0.0, 1.0 ) );
  return ( 1.0 - smoothstep( half_, half_ + 0.02, side ) ) * step( -len * 0.22, along ) * step( along, len );
}

vec3 bump( vec3 n, float h, float k ) {
  vec3 dpx = dFdx( vP ), dpy = dFdy( vP );
  vec3 r1 = cross( dpy, n ), r2 = cross( n, dpx );
  float det = dot( dpx, r1 );
  // Sulle pieghe la normale interpolata può stare nel piano della faccia: il divisore non va a zero.
  float area = length( cross( dpx, dpy ) );
  if ( area < 1e-12 ) return n;
  vec3 g = ( det < 0.0 ? -1.0 : 1.0 ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 );
  return normalize( max( abs( det ), 0.35 * area ) * n - k * g );
}

void main() {
  float m = vMat.x;
  bool shell = m == 15.0;
  // Taglio sul piano di mezzeria: guscio, paratie e fondi spariscono dal lato di chi guarda.
  if ( uCutSide != 0.0 ) {
    if ( ( shell || m == 5.0 || m == 19.0 || m == 20.0 ) && vP.z * uCutSide > 0.03 ) discard;
  } else if ( m == 16.0 ) discard;

  vec3 n = normalize( vN );
  bool back = !gl_FrontFacing;
  if ( back ) n = -n;
  vec3 V = normalize( cameraPosition - vWorld );
  mat3 toBoat = mat3( uBoatInv );
  vec3 Vb = normalize( toBoat * V );

  // Mai una normale che guarda dall'altra parte: sui pezzi curvi a poche facce succede sui bordi.
  n = normalize( n + Vb * max( 0.0, 0.03 - dot( n, Vb ) ) );

  // Squarcio nel corpo resistente.
  float torn = 0.0, rim = 0.0;
  for ( int i = 0; i < MAX_PH; i++ ) {
    if ( i >= uPhCount ) break;
    float hole = uPhWounds[i].w;
    vec3 v = vP - uPhWounds[i].xyz;
    vec2 inN = uPhDents[i].zw;
    float t2 = dot( v, vec3( 0.0, inN.y, -inN.x ) );
    float lateral = length( vec2( v.x, t2 ) );
    if ( hole > 0.0 && abs( dot( v.yz, inN ) ) < 0.5 + hole ) {
      float edge = hole * holeEdge( atan( t2, v.x ), uPhPetals[i].x, uPhPetals[i].y );
      if ( shell && lateral < edge ) discard;
      // Acciaio vivo: solo il labbro della lamiera, non ciò che le sta davanti.
      if ( shell ) rim = max( rim, 1.0 - smoothstep( edge, edge + 0.05, lateral ) );
      torn = max( torn, 1.0 - smoothstep( edge, edge * 1.9 + 0.2, lateral ) );
    }
  }

  float px = length( fwidth( vP ) );
  float fine = 1.0 - smoothstep( 0.004, 0.03, px );
  float n1 = lkFbm( vP * 1.3 + 3.0 );
  float n2 = lkFbm( vP * 9.0 );
  float n3 = fine > 0.0 ? lkNoise( vP * 70.0 ) : 0.5;
  vec3 col = vCol;
  float rough = 0.5, metal = 0.0, h = 0.0, clear = 0.0;
  vec3 emit = vec3( 0.0 );

  if ( m == 20.0 ) {
    torn = rim = 0.0;
    col *= 0.75 + 0.5 * n2; metal = smoothstep( 0.12, 0.4, vCol.g ) * 0.9;
    rough = 0.42 + 0.3 * n2; h = n2 * 0.002;
  } else if ( m == 0.0 || shell ) {
    // Smalto dato a pennello su acciaio: mai del tutto liscio, sporco dove passano le mani.
    float wear = smoothstep( 0.56, 0.78, n1 * 0.6 + n2 * 0.4 );
    col *= 0.86 + 0.2 * n1;
    col = mix( col, col * vec3( 0.66, 0.58, 0.46 ), wear * 0.38 );
    rough = 0.42 + 0.18 * n2;
    h = ( n2 * 0.6 + n3 * 0.25 ) * 0.0011;
    if ( shell ) {
      float run = lkNoise( vec3( vP.x * 7.0, vP.y * 0.7, vP.z * 0.7 ) );
      col = mix( col, col * vec3( 0.72, 0.6, 0.44 ), smoothstep( 0.6, 0.85, run ) * 0.4 );
      float seam = abs( fract( vP.x / 2.4 + 0.18 ) - 0.5 ) * 2.4;
      h += ( 1.0 - smoothstep( 0.0, 0.012, seam ) ) * 0.004;
      rough -= 0.1 * uDamp;
      if ( back ) { col = vec3( 0.035, 0.028, 0.025 ) * ( 0.7 + 0.6 * n1 ); rough = 0.8; }
    }
  } else if ( m == 1.0 ) {
    col *= 0.8 + 0.3 * n2;
    metal = 1.0; rough = 0.24 + 0.24 * n2; h = n3 * 0.0004;
    col = mix( col, vec3( 0.11, 0.055, 0.03 ), smoothstep( 0.68, 0.86, n1 ) * 0.35 );
  } else if ( m == 2.0 || m == 17.0 ) {
    metal = 1.0; rough = 0.24 + 0.26 * n2;
    col *= mix( vec3( 1.0 ), vec3( 0.52, 0.5, 0.42 ), smoothstep( 0.42, 0.75, n1 ) * 0.6 );
  } else if ( m == 3.0 ) {
    // Venatura lungo il pezzo, verniciata a coppale.
    vec3 g = vec3( vUv2.x * 1.4, vUv2.y * 26.0, dot( vP, vec3( 0.7, 0.3, 0.9 ) ) * 0.6 );
    float ring = lkNoise( g );
    float line = lkNoise( vec3( vUv2.x * 5.0, vUv2.y * 150.0, 2.0 ) );
    float cath = sin( ( vUv2.y * 40.0 + ring * 5.0 + lkNoise( vec3( vUv2.x * 0.9, vUv2.y * 3.0, 1.0 ) ) * 14.0 ) );
    col *= 0.7 + 0.34 * ring + 0.12 * cath * fine + 0.16 * ( line - 0.5 ) * fine;
    col = mix( col, col * vec3( 1.12, 0.92, 0.7 ), n1 );
    rough = 0.36; clear = 0.55; h = line * 0.0003 * fine;
  } else if ( m == 19.0 ) {
    // Tramezzo: doghe verticali di compensato impiallacciato, con il giunto in ombra.
    float board = vP.z * 5.2 + 0.5;
    float bi = floor( board ), bf = abs( fract( board ) - 0.5 );
    float gap = smoothstep( 0.472, 0.49, bf );
    float ring = lkNoise( vec3( vP.y * 1.3 + bi * 3.7, vP.z * 26.0, bi ) );
    float line = lkNoise( vec3( vP.y * 4.0, vP.z * 150.0, bi * 2.0 ) );
    float cath = sin( vP.z * 60.0 + ring * 5.0 + lkNoise( vec3( vP.y * 0.9 + bi, vP.z * 3.0, 1.0 ) ) * 14.0 );
    col *= ( 0.68 + 0.34 * ring + 0.1 * cath * fine + 0.14 * ( line - 0.5 ) * fine ) * ( 0.86 + 0.28 * fract( sin( bi * 12.99 ) * 43758.5 ) );
    col *= 1.0 - 0.75 * gap;
    rough = 0.36; clear = 0.55 * ( 1.0 - gap ); h = -gap * 0.0016 + line * 0.0003 * fine;
  } else if ( m == 4.0 ) {
    col *= 0.8 + 0.3 * n1 + 0.2 * ( n3 - 0.5 );
    col = mix( col, col * 1.5 + 0.012, smoothstep( 0.42, 0.0, abs( vP.z ) ) * 0.35 * n2 );
    rough = 0.38 + 0.25 * n2; clear = 0.15;
  } else if ( m == 5.0 ) {
    // Lamiera a losanghe.
    vec2 q = vP.xz * 24.0;
    vec2 c = fract( q ) - 0.5;
    vec2 id = floor( q );
    float alt = mod( id.x + id.y, 2.0 );
    vec2 e = alt < 0.5 ? vec2( c.x + c.y, c.x - c.y ) : vec2( c.x - c.y, c.x + c.y );
    float d = length( e * vec2( 0.75, 2.6 ) );
    float up = ( 1.0 - smoothstep( 0.32, 0.46, d ) ) * step( 0.5, n.y );
    h = up * 0.0028 * fine; metal = 0.85;
    col *= 0.45 + 0.5 * up * fine + 0.25 * n1; rough = 0.34 + 0.3 * n2 - 0.1 * up;
    col = mix( col, vec3( 0.02, 0.016, 0.012 ), smoothstep( 0.55, 0.75, n1 ) * 0.6 );
  } else if ( m == 6.0 ) {
    // Traliccio a quadretti bianchi e blu.
    vec2 q = fract( vUv2 / 0.05 );
    float a = step( 0.5, q.x ), b = step( 0.5, q.y );
    float k = ( a + b ) * 0.5;
    vec3 blue = vec3( 0.05, 0.095, 0.24 );
    col = mix( mix( col, blue, 0.12 + 0.72 * k ), mix( col, blue, 0.45 ), 1.0 - fine );
    col *= 0.78 + 0.3 * n2; rough = 0.95;
    h = ( n2 * 0.006 + lkNoise( vP * 5.0 ) * 0.012 ) * 0.5;
  } else if ( m == 7.0 ) {
    col *= 0.75 + 0.45 * n2; rough = 0.42 + 0.2 * n2; h = ( lkNoise( vP * 26.0 ) + n3 * 0.4 ) * 0.0012; clear = 0.12;
  } else if ( m == 8.0 ) {
    col = texture2D( uAtlas, vUv2 ).rgb;
    float ch = vMat.z;
    if ( ch > 0.5 ) {
      vec2 p = ( fract( vUv2 * 8.0 ) - 0.5 ) / 0.49;
      float ang = ch < 31.5 ? uDial[ int( ch ) ] : mix( -2.2, 1.4, fract( sin( ch * 12.9898 ) * 43758.5453 ) );
      float k = 0.0;
      if ( ch == 10.0 ) k = max( needle( p, uClock.x * 6.2831853, 0.5, 0.05 ), needle( p, uClock.y * 6.2831853, 0.74, 0.035 ) );
      else k = max( needle( p, ang, 0.7, 0.05 ), 1.0 - smoothstep( 0.085, 0.105, length( p ) ) );
      float sh = needle( p - vec2( 0.03, -0.04 ), ang, 0.7, 0.06 );
      col = mix( col, col * 0.66, sh * 0.6 );
      col = mix( col, ch == 14.0 ? vec3( 0.32, 0.03, 0.02 ) : vec3( 0.012 ), k );
      clear = 1.0;
      // Vernice luminosa sui quadranti: resta un'ombra verdina al buio.
      emit = col * vec3( 0.25, 1.0, 0.5 ) * 0.012;
    } else clear = 0.25;
    rough = 0.55;
  } else if ( m == 9.0 ) {
    vec3 L = vMat.w < 1.5 ? uLampA : uLampB;
    float f = 0.5 + 0.5 * abs( dot( n, Vb ) );
    emit = L * vec3( 3.4, 3.1, 2.6 ) * f;
    col = vec3( 0.62, 0.6, 0.52 ); rough = 0.15; clear = 1.0;
  } else if ( m == 10.0 ) {
    float rib = n.y > 0.5 ? abs( fract( vP.z * 32.0 ) - 0.5 ) * 2.0 : 0.5;
    h = smoothstep( 0.2, 0.6, rib ) * 0.002 * fine;
    col *= 0.7 + 0.35 * n1 + 0.3 * rib * fine; rough = 0.72 + 0.2 * n2;
  } else if ( m == 11.0 ) {
    vec2 q = abs( fract( vP.xz / 0.1 ) - 0.5 );
    float grout = smoothstep( 0.44, 0.475, max( q.x, q.y ) ) * fine;
    col *= 0.82 + 0.25 * lkNoise( floor( vP / 0.1 ) * 7.3 ); col = mix( col, vec3( 0.1, 0.085, 0.07 ), grout );
    h = -grout * 0.0016; rough = 0.24 + 0.5 * grout; clear = 0.4;
  } else if ( m == 12.0 ) {
    col *= 0.8 + 0.3 * n1; rough = 0.14 + 0.18 * n2; clear = 0.8;
  } else if ( m == 13.0 ) {
    // Ghisa verniciata, unta attorno a giunti e portelle.
    float oil = smoothstep( 0.5, 0.74, n1 * 0.55 + n2 * 0.45 );
    col *= 0.82 + 0.24 * n2; col = mix( col, vec3( 0.03, 0.022, 0.014 ), oil * 0.62 );
    rough = mix( 0.46, 0.16, oil ); h = ( n2 * 0.7 + n3 * 0.5 ) * 0.0014; clear = 0.2;
  } else if ( m == 14.0 ) {
    col *= 0.72 + 0.4 * n2 + 0.2 * ( n3 - 0.5 ); rough = 1.0; h = n3 * 0.0012;
  } else if ( m == 16.0 ) {
    float hatch = step( 0.5, fract( ( vP.x + vP.y ) * 9.0 ) );
    col = mix( vec3( 0.3, 0.045, 0.028 ), vec3( 0.42, 0.075, 0.045 ), hatch * fine ); rough = 0.8;
  }

  // Dove la lamiera ha ceduto la vernice salta.
  if ( vDent > 0.0 && ( shell || m == 0.0 ) ) {
    float flake = smoothstep( 0.62 - 0.34 * vDent, 0.66 - 0.34 * vDent, lkFbm( vP * 3.1 ) * 0.6 + n2 * 0.4 );
    col = mix( col, vec3( 0.15, 0.05, 0.03 ) * ( 0.6 + 0.8 * n2 ), flake * smoothstep( 0.08, 0.4, vDent ) * smoothstep( 1.0, 1.5, length( vP.yz ) ) );
  }
  col = mix( col, vec3( 0.012 ), torn * torn * 0.75 );
  col = mix( col, vec3( 0.5, 0.48, 0.45 ), rim );

  // Acqua nel locale: sotto il pelo tutto è più scuro e verde, sopra resta una fascia bagnata.
  float sub = 0.0;
  if ( uWater.w > 0.5 ) {
    float level = uWater.x + uWater.y * ( vP.x - uWater.z );
    float above = vP.y - level;
    sub = 1.0 - smoothstep( -0.01, 0.015, above );
    float wet = 1.0 - smoothstep( 0.02, 0.3 + 0.25 * n1, above );
    col *= mix( 1.0, 0.6, wet );
    rough = mix( rough, 0.1, wet * 0.85 );
    clear = max( clear, wet * 0.6 );
    // La luce che arriva sott'acqua ha già perso il rosso; il tratto fino all'occhio lo toglie roomMedium.
    col *= mix( vec3( 1.0 ), exp( min( above, 0.0 ) * vec3( 0.95, 0.42, 0.4 ) ), sub );
  }

  n = bump( n, h, 1.0 );

  vec3 q = ( vP + n * 0.1 - uVolMin ) / uVolSize;
  vec4 A = texture( uVolA, q );
  vec4 B = texture( uVolB, q );
  float opn = texture( uVolO, q ).r;
  vec3 E = uLampA * ( max( 0.0, dot( A.xyz, n ) ) + A.w ) + uLampB * ( max( 0.0, dot( B.xyz, n ) ) + B.w );
  // Luce da fuori: solo nello spaccato.
  float up = n.y * 0.5 + 0.5;
  vec3 kd = normalize( toBoat * uKeyDir );
  E += uFill * ( 0.35 + 0.65 * up ) * opn + uKey * max( 0.0, dot( n, kd ) ) * ( 0.25 + 0.75 * opn );

  E += uAid * ( 0.45 + 0.55 * up ) * ( 0.35 + 0.65 * opn );
  float torch = torchAt( vWorld, V );
  E += TORCH * torch * ( 0.15 + 0.85 * max( 0.0, dot( n, Vb ) ) );

  vec3 F0 = mix( vec3( 0.04 ), col, metal );
  vec3 outc = col * ( 1.0 - metal ) * E;

  // Riflessi: la direzione media della luce nel punto, e un ambiente chiaro in alto, scuro in basso.
  float a2 = max( rough * rough, 0.02 );
  // Mai esponente zero: pow(0, 0) non è definito, e sulle stoffe accendeva puntini bianchi.
  float shin = max( 2.0 / ( a2 * a2 ) - 2.0, 0.5 );
  float nv = clamp( dot( n, Vb ), 1e-3, 1.0 );
  vec3 fres = F0 + ( 1.0 - F0 ) * pow( 1.0 - nv, 5.0 ) * ( 1.0 - rough ) * 0.7;
  for ( int i = 0; i < 3; i++ ) {
    vec3 D = i == 0 ? A.xyz : i == 1 ? B.xyz : kd * 0.8;
    vec3 L = i == 0 ? uLampA : i == 1 ? uLampB : uKey * opn;
    float l = length( D );
    if ( l < 1e-4 ) continue;
    vec3 ld = D / l;
    float nl = max( 0.0, dot( n, ld ) );
    vec3 H = normalize( ld + Vb );
    float nh = max( 1e-3, dot( n, H ) );
    float s = pow( nh, min( shin, 600.0 ) ) * ( min( shin, 600.0 ) + 8.0 ) * 0.04;
    outc += L * l * nl * ( fres * min( s, 14.0 ) + vec3( 0.04 ) * clear * min( pow( nh, 420.0 ) * 17.0, 14.0 ) );
  }
  if ( torch > 0.0 ) outc += TORCH * torch * ( fres * min( pow( nv, min( shin, 600.0 ) ) * ( min( shin, 600.0 ) + 8.0 ) * 0.04, 6.0 ) + vec3( 0.04 ) * clear * pow( nv, 420.0 ) * 12.0 );
  vec3 r = reflect( -Vb, n );
  vec3 qr = ( vP + n * 0.12 + r * 0.55 - uVolMin ) / uVolSize;
  vec3 env = uLampA * ( texture( uVolA, qr ).w + 0.35 * length( texture( uVolA, qr ).xyz ) ) + uLampB * ( texture( uVolB, qr ).w + 0.35 * length( texture( uVolB, qr ).xyz ) );
  env = env * ( 0.45 + 0.75 * smoothstep( -0.4, 0.9, r.y ) ) * vec3( 0.82, 0.8, 0.74 ) + uFill * ( 0.3 + 0.7 * smoothstep( -0.5, 0.8, r.y ) ) * 0.8;
  outc += env * ( metal > 0.0 ? mix( fres, col, 0.55 ) * ( 1.05 - 0.5 * rough ) : fres * ( 1.0 - rough ) + 0.05 * clear );

  // Un solo valore non finito, sfocato dall'alone, annerirebbe tutta la scena.
  outc += emit;
  outc = roomMedium( outc, vP, torch );
  if ( ! ( dot( outc, vec3( 1.0 ) ) < 1e4 ) ) outc = vec3( 0.0 );
  gl_FragColor = vec4( max( outc, vec3( 0.0 ) ), 1.0 );
  if ( uInside < 0.5 && uWet > 0.5 && uAbove < 0.5 ) gl_FragColor.rgb = lkThroughWater( gl_FragColor.rgb, vWorld - cameraPosition );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function volumeTexture(data: Uint16Array | Uint8Array, dims: readonly [number, number, number], kind: "luce" | "aperto") {
  const t = new THREE.Data3DTexture(data as Uint16Array<ArrayBuffer>, dims[0], dims[1], dims[2]);
  t.format = kind === "luce" ? THREE.RGBAFormat : THREE.RedFormat;
  t.type = kind === "luce" ? THREE.HalfFloatType : THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export function roomUniforms(l: LightVolume): RoomUniforms {
  return {
    uVolA: { value: volumeTexture(l.a, l.dims, "luce") },
    uVolB: { value: volumeTexture(l.b, l.dims, "luce") },
    uVolO: { value: volumeTexture(l.open, l.dims, "aperto") },
    uVolMin: { value: new THREE.Vector3(...l.min) },
    uVolSize: { value: new THREE.Vector3(...l.size) },
    uWater: { value: new THREE.Vector4(0, 0, 0, 0) },
    uRoomX: { value: new THREE.Vector4(-1e3, 1e3, 0, 0) },
    uGas: { value: new THREE.Vector2(0, 0) },
    uGlow: { value: new THREE.Color(0, 0, 0) },
    uAid: { value: new THREE.Color(0, 0, 0) },
    uStir: { value: 0 },
    uLampA: { value: new THREE.Color(1, 0.83, 0.6) },
    uLampB: { value: new THREE.Color(1, 0.83, 0.6) },
  };
}

export function interiorMaterial(common: InteriorUniforms, room: RoomUniforms, damage: DamageUniforms, look: Look, inside: { value: number }) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { ...damage, ...look, ...common, ...room, uInside: inside } as unknown as Record<string, THREE.IUniform>,
    side: THREE.DoubleSide,
  });
}
