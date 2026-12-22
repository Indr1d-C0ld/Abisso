import * as THREE from "three";

/**
 * Rumore precalcolato: un cubo di 128³ che si ripete senza giunte, disegnato una volta sulla
 * scheda video, fetta per fetta. Calcolarlo in ogni pixel dello scafo costava più di tutto il
 * resto della scena; così ogni campione è una lettura.
 *  R: rumore a gradiente, 32 celle per lato;
 *  G: quattro ottave, 8 celle per lato.
 */
const SIZE = 128;
const cache = new WeakMap<THREE.WebGLRenderer, THREE.WebGL3DRenderTarget>();

export function noiseVolume(gl: THREE.WebGLRenderer): THREE.Data3DTexture {
  const known = cache.get(gl);
  if (known) return known.texture as unknown as THREE.Data3DTexture;
  const target = new THREE.WebGL3DRenderTarget(SIZE, SIZE, SIZE, {
    format: THREE.RGFormat,
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  });
  const tex = target.texture;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  (tex as unknown as { wrapR: THREE.Wrapping }).wrapR = THREE.RepeatWrapping;
  const mat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: { uZ: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }",
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uZ;
      vec3 h3( vec3 p, float per ) {
        p = mod( p, per ) + 0.5;
        p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
        p += dot( p, p.yxz + 33.33 );
        return fract( ( p.xxy + p.yxx ) * p.zyx ) * 2.0 - 1.0;
      }
      float gn( vec3 x, float per ) {
        vec3 i = floor( x ), f = fract( x );
        vec3 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
        #define C( a, b, c ) dot( h3( i + vec3( a, b, c ), per ), f - vec3( a, b, c ) )
        return mix( mix( mix( C( 0, 0, 0 ), C( 1, 0, 0 ), u.x ), mix( C( 0, 1, 0 ), C( 1, 1, 0 ), u.x ), u.y ),
                    mix( mix( C( 0, 0, 1 ), C( 1, 0, 1 ), u.x ), mix( C( 0, 1, 1 ), C( 1, 1, 1 ), u.x ), u.y ), u.z );
      }
      void main() {
        vec3 p = vec3( vUv, uZ );
        float f = 0.0, a = 0.5, per = 8.0;
        for ( int k = 0; k < 4; k++ ) { f += a * gn( p * per, per ); a *= 0.5; per *= 2.0; }
        gl_FragColor = vec4( 0.5 + 0.75 * gn( p * 32.0, 32.0 ), 0.5 + 0.8 * f, 0.0, 1.0 );
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const scene = new THREE.Scene();
  scene.add(quad);
  const cam = new THREE.Camera();
  const before = gl.getRenderTarget();
  const auto = gl.autoClear;
  gl.autoClear = false;
  for (let z = 0; z < SIZE; z++) {
    mat.uniforms.uZ.value = (z + 0.5) / SIZE;
    gl.setRenderTarget(target, z);
    gl.render(scene, cam);
  }
  gl.setRenderTarget(before);
  gl.autoClear = auto;
  mat.dispose();
  quad.geometry.dispose();
  cache.set(gl, target);
  return tex as unknown as THREE.Data3DTexture;
}
