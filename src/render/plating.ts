/**
 * Dettaglio procedurale delle superfici: ciò che i modelli generati non hanno. Tutto nel
 * riferimento del battello, in metri, così la scala è vera a ogni distanza.
 *
 * Tipi (uKind): 0 accessori e armi, 1 fasciame dello scafo, 2 legno del ponte, 3 torre.
 *
 *  - Corsi di lamiera (circa 1,25 m) con giunti sfalsati (circa 6,5 m): saldature in rilievo,
 *    piccole differenze di tono fra una lamiera e l'altra. Misure di resa, non da un piano.
 *  - Imbozzamento fra le ordinate («cavallo affamato»): il fasciame sottile saldato si incava
 *    di qualche millimetro a ogni campata; il passo è quello delle fonti (uFrameS).
 *  - Ruggine che cola dagli ombrinali e lungo le saldature, sporco, velo verde al
 *    galleggiamento, vernice slavata.
 */
export const PLATING_GLSL = /* glsl */ `
uniform float uKind;
uniform float uWaterline;
uniform float uDeckY;

struct Plating { float height; float seam; float tone; float rust; float grime; float slime; };

float plLine( float d, float w ) {
  float aa = max( w, fwidth( d ) * 0.9 );
  return ( w / aa ) * exp( -( d * d ) / ( aa * aa ) );
}

Plating plating( vec3 p, vec3 n ) {
  Plating o;
  o.height = 0.0; o.seam = 0.0; o.tone = 0.0; o.rust = 0.0; o.grime = 0.0; o.slime = 0.0;
  float broad = lkFbm( p * 0.35 );
  if ( uKind > 1.5 && uKind < 2.5 ) {
    // Legno: venatura lungo x, tavole slavate, macchie d'acqua.
    float grain = lkNoise( p * vec3( 1.2, 9.0, 34.0 ) );
    float board = lkHash( vec3( floor( p.z / 0.115 ), floor( p.x / 3.1 + floor( p.z / 0.115 ) * 0.37 ), 3.0 ) );
    o.tone = ( grain - 0.5 ) * 0.22 + ( board - 0.5 ) * 0.30 + ( broad - 0.5 ) * 0.3;
    o.height = ( grain - 0.5 ) * 0.0015;
    return o;
  }
  float s, along;
  if ( uKind > 0.5 && uKind < 1.5 ) {
    // I corsi seguono la curvatura e si stringono verso le estremità, come quelli veri.
    float r = max( length( p.yz ), 0.6 );
    s = atan( p.y, abs( p.z ) ) * 2.6;
    along = p.x;
    float strake = 1.25;
    float row = floor( s / strake );
    float side = sign( p.z ) * 17.0;
    float butt = 6.5;
    float u = along / butt + lkHash( vec3( row, side, 1.0 ) );
    float dRow = ( abs( fract( s / strake ) - 0.5 ) - 0.5 ) * strake * r / 2.6;
    float dButt = ( abs( fract( u ) - 0.5 ) - 0.5 ) * butt;
    float bead = max( plLine( dRow, 0.016 ), plLine( dButt, 0.016 ) );
    // Il cordone non è un tubo: ondula lungo la saldatura.
    bead *= 0.75 + 0.25 * lkNoise( p * 26.0 );
    o.seam = bead;
    float id = lkHash( vec3( row, floor( u ), side ) );
    o.tone = ( id - 0.5 ) * 0.13;
    float fr = sin( 3.14159265 * p.x / uFrameS );
    float bay = sin( 3.14159265 * fract( s / strake ) );
    o.height = bead * 0.0045 - fr * fr * bay * ( 0.0035 + 0.004 * lkNoise( vec3( floor( p.x / uFrameS ), row, side ) ) );
  } else if ( uKind > 2.5 ) {
    along = abs( n.x ) > 0.72 ? p.z : p.x;
    float dRow = ( abs( fract( ( p.y - uDeckY ) / 1.05 ) - 0.5 ) - 0.5 ) * 1.05;
    float dButt = ( abs( fract( along / 1.7 + 0.3 ) - 0.5 ) - 0.5 ) * 1.7;
    float bead = max( plLine( dRow, 0.012 ), plLine( dButt, 0.012 ) );
    o.seam = bead;
    o.height = bead * 0.003 + ( lkNoise( p * 1.6 ) - 0.5 ) * 0.006;
    o.tone = ( broad - 0.5 ) * 0.1;
  } else {
    o.tone = ( broad - 0.5 ) * 0.12;
  }
  // Colature: rumore stirato in verticale; partono dagli ombrinali sotto il ponte.
  float drip = lkNoise( vec3( p.x * 5.5, p.y * 0.55, p.z * 1.1 ) ) * 0.62 + lkNoise( vec3( p.x * 17.0, p.y * 0.9, 4.0 ) ) * 0.38;
  float under = smoothstep( uWaterline - 1.6, uWaterline + 0.2, p.y );
  float spots = lkFbm( p * 2.3 + 40.0 );
  o.rust = smoothstep( 0.60, 0.76, drip * 0.62 + spots * 0.42 ) * under * 0.8;
  o.rust = max( o.rust, o.seam * smoothstep( 0.50, 0.62, spots ) * 0.9 );
  o.rust = max( o.rust, smoothstep( 0.66, 0.74, spots ) * 0.9 );
  if ( uKind < 0.5 ) o.rust *= 0.55;
  o.grime = broad * 0.82 + drip * 0.18;
  // Velo verde: fascia al galleggiamento, che scende sfrangiata.
  float band = uWaterline - p.y + ( lkFbm( vec3( p.x * 0.9, p.y * 0.4, p.z ) ) - 0.5 ) * 1.6;
  o.slime = ( uKind > 0.5 && uKind < 1.5 ) ? smoothstep( -0.15, 0.25, band ) * ( 1.0 - smoothstep( 0.5, 2.8, band ) ) : 0.0;
  if ( uHigh > 0.5 ) o.height += ( lkNoise( p * 42.0 ) - 0.5 ) * 0.0009;
  return o;
}

// Rilievo: inclina la normale con la pendenza di h (metri), come fa la bump map di three.
vec3 plBump( vec3 N, float h, vec3 viewPos ) {
  vec3 sx = dFdx( viewPos ), sy = dFdy( viewPos );
  vec3 r1 = cross( sy, N ), r2 = cross( N, sx );
  float det = dot( sx, r1 );
  vec3 g = sign( det ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 );
  return normalize( abs( det ) * N - g );
}
`;

/** Tinta della superficie intatta (dopo color_fragment). Chiede `plt` e `diffuseColor`. */
export const PLATING_COLOR = /* glsl */ `
{
  float lum = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
  if ( uKind > 0.5 && ( uKind < 1.5 || uKind > 2.5 ) ) {
    // I grigi generati sono troppo chiari e puliti: verso i grigi d'epoca, slavati.
    diffuseColor.rgb *= mix( 1.0, 0.50, smoothstep( 0.22, 0.75, lum ) );
    diffuseColor.rgb = max( diffuseColor.rgb, vec3( 0.022, 0.026, 0.028 ) );
  }
  diffuseColor.rgb *= 1.0 + plt.tone;
  if ( uGrit > 0.5 ) {
    diffuseColor.rgb *= 1.0 - 0.42 * smoothstep( 0.40, 0.68, plt.grime );
    diffuseColor.rgb *= 1.0 - 0.30 * plt.seam;
    vec3 rustCol = mix( vec3( 0.19, 0.075, 0.030 ), vec3( 0.36, 0.17, 0.070 ), lkNoise( vPlate * 7.0 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, rustCol, plt.rust * 0.78 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.050, 0.075, 0.038 ) * ( 0.7 + 0.6 * plt.grime ), plt.slime * 0.62 );
  } else diffuseColor.rgb *= 1.0 - 0.18 * plt.seam;
}
`;

/** Bagnato: appena emerso lo scafo è scuro e lucido, con l'acqua che cola a strisce. */
export const PLATING_WET = /* glsl */ `
float plWet = 0.0;
if ( uWet > 0.5 && uAbove > 0.5 ) {
  float film = lkNoise( vec3( vPlate.x * 3.0, vPlate.y * 0.7 + uLookTime * 0.5, vPlate.z * 3.0 ) );
  plWet = smoothstep( 0.20, 0.62, film + 0.38 * smoothstep( 3.2, 0.0, vLookWorld.y - uSurfaceY ) );
  diffuseColor.rgb *= mix( 1.0, 0.66, plWet );
}
`;
