/**
 * Quello che sta fra l'occhio e un punto del locale: acqua che sale, cloro sopra il pelo libero,
 * e la torcia che chi visita accende quando manca la corrente. Vuole `DAMAGE_COMMON` (uBoatInv) e
 * `uCutSide`.
 */
export const MEDIUM_GLSL = /* glsl */ `
/** Pelo dell'acqua: quota alla mezzeria del locale, pendenza, ascissa; w = 1 se c'è acqua. */
uniform vec4 uWater;
/** Estremi del locale e bombatura delle due paratie. */
uniform vec4 uRoomX;
/** Cloro: spessore dello strato sopra l'acqua, densità. */
uniform vec2 uGas;
/** Luce media del locale, e luce minima perché al buio resti leggibile. */
uniform vec3 uGlow;
uniform vec3 uAid;
uniform float uTorch;
const vec3 TORCH = vec3( 1.0, 0.9, 0.74 );
const vec3 WATER_TINT = vec3( 0.05, 0.13, 0.12 );

float torchAt( vec3 world, vec3 toEye ) {
  if ( uTorch <= 0.0 ) return 0.0;
  vec3 fwd = -vec3( viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2] );
  float c = max( 0.0, dot( -toEye, fwd ) );
  float d = distance( cameraPosition, world );
  // Fascio stretto con un alone largo, come una torcia a parabola.
  return uTorch * ( 0.62 * smoothstep( 0.86, 0.985, c ) + 0.3 * smoothstep( 0.5, 0.95, c ) + 0.05 ) * 3.2 / ( 0.7 + d * d * 0.55 );
}
/** Parte del segmento sotto quota zero, date le quote dei due capi. */
float under0( float ha, float hb ) {
  if ( ha <= 0.0 && hb <= 0.0 ) return 1.0;
  if ( ha > 0.0 && hb > 0.0 ) return 0.0;
  return ( ha < 0.0 ? -ha : -hb ) / max( abs( ha ) + abs( hb ), 1e-4 );
}
vec3 roomMedium( vec3 c, vec3 p, float torch ) {
  if ( uWater.w < 0.5 && uGas.y <= 0.0 ) return c;
  vec3 eye = ( uBoatInv * vec4( cameraPosition, 1.0 ) ).xyz;
  vec3 d = p - eye;
  // Del raggio conta solo il tratto dentro il locale (e, nello spaccato, oltre il taglio).
  float s = 0.0;
  if ( abs( d.x ) > 1e-4 ) s = max( s, min( ( uRoomX.x - eye.x ) / d.x, ( uRoomX.y - eye.x ) / d.x ) );
  if ( uCutSide * eye.z > 0.0 && abs( d.z ) > 1e-4 ) s = max( s, -eye.z / d.z );
  s = clamp( s, 0.0, 1.0 );
  vec3 a = eye + d * s;
  float len = length( d ) * ( 1.0 - s );
  float ha = a.y - uWater.x - uWater.y * ( a.x - uWater.z );
  float hb = p.y - uWater.x - uWater.y * ( p.x - uWater.z );
  float w = uWater.w > 0.5 ? under0( ha, hb ) * len : 0.0;
  vec3 light = uGlow + TORCH * torch * 0.5;
  // Nello spaccato l'acqua è più limpida del vero, perché i locali restino leggibili.
  w *= uCutSide != 0.0 ? 0.55 : 1.0;
  if ( w > 0.0 ) c = c * exp( -w * vec3( 0.95, 0.42, 0.40 ) ) + WATER_TINT * light * ( 1.0 - exp( -w * 0.75 ) );
  if ( uGas.y > 0.0 ) {
    float g = max( 0.0, under0( ha - uGas.x, hb - uGas.x ) * len - w );
    c = mix( vec3( 0.42, 0.47, 0.13 ) * light * 1.5, c, exp( -g * uGas.y ) );
  }
  return c;
}
`;
