import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { visualTime } from "@/render/clock";
import { SeaSurface, Sky } from "@/render/water/SeaSurface";
import { SUN } from "@/render/water/sea";
import { LOOK_GLSL, useLook } from "@/render/look";

/**
 * Ambiente "Atlantico": acqua alla quota viva del battello, mare e cielo sopra.
 *
 * Sistema della scena: y = 0 è l'asse del corpo resistente; la superficie sta a y = +quota e
 * si sposta quando il battello scende o emerge. Colore e luce cambiano con la quota secondo
 * un'attenuazione esponenziale di studio (Atlantico del Nord, acqua d'altura): è una resa,
 * non un modello ottico calibrato. La quota si legge a ogni fotogramma, senza ridisegnare
 * React.
 */

const SHALLOW = new THREE.Color(0.11, 0.38, 0.44);
const DEEP = new THREE.Color(0.006, 0.035, 0.05);
/** Foschia sul mare, come HAZE in sea.ts. */
const HAZE = new THREE.Color(0.5, 0.565, 0.6);

/** Colori e provenienza della luce in aria e sott'acqua. */
const AIR = { hemi: new THREE.Color(0.62, 0.7, 0.76), sun: new THREE.Color(1, 0.94, 0.84), from: new THREE.Vector3(...SUN).multiplyScalar(100) };
const UNDER = { hemi: new THREE.Color(0.242, 0.836, 0.968), sun: new THREE.Color(0.75, 0.92, 0.95), from: new THREE.Vector3(10, 80, 25) };

export function Atlantic({
  depth,
  loa,
  beam,
  sea,
  quality,
  oil,
  pitch,
  halfHeight,
  inside,
}: {
  depth: () => number;
  loa: number;
  beam: number;
  sea: boolean;
  quality: "alta" | "media";
  oil: () => number;
  pitch: () => number;
  halfHeight: number;
  /** Visita: si guarda da dentro lo scafo, il mare non deve attraversare i locali. */
  inside: boolean;
}) {
  const { scene } = useThree();
  const look = useLook();
  const water = look.uWaterCol.value;
  const fog = useMemo(() => new THREE.FogExp2(0x000000, 0.01), []);
  const waterDensity = useRef(0.01);
  const above = useRef(false);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const reading = useRef<THREE.DirectionalLight>(null);
  const baseDensity = quality === "alta" ? 0.0105 : 0.012;
  useLayoutEffect(() => {
    const prevBg = scene.background;
    const prevFog = scene.fog;
    scene.background = water;
    scene.fog = fog;
    return () => {
      scene.background = prevBg;
      scene.fog = prevFog;
    };
  }, [scene, water, fog]);
  useFrame(({ camera, controls }) => {
    const d = depth();
    water.copy(DEEP).lerp(SHALLOW, Math.exp(-Math.max(0, d) / 45));
    look.uLookTime.value = visualTime();
    look.uSurfaceY.value = d;
    look.uHigh.value = quality === "alta" ? 1 : 0;
    // Senza mare la vista resta sott'acqua anche a battello emerso.
    above.current = sea && !inside && camera.position.y > d;
    const target = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    // Senza controlli (seconda vista del confronto) la distanza è quella dall'origine.
    const dist = target ? camera.position.distanceTo(target) : camera.position.length();
    // Foschia adattiva: a camera lontana si dirada, così il battello resta leggibile a ogni
    // distanza e lo sfondo conserva la profondità. È una scelta di lettura, non ottica.
    waterDensity.current = baseDensity * THREE.MathUtils.clamp(70 / Math.max(1, dist), 0.25, 1);
    look.uAbove.value = above.current ? 1 : 0;
    look.uWaterDens.value = waterDensity.current;
    fog.color.copy(above.current ? HAZE : water);
    fog.density = above.current ? 0.0009 : waterDensity.current;
    // In aria la luce è quella del cielo coperto; sott'acqua si attenua con la quota.
    const light = Math.max(0.22, Math.exp(-d / 70));
    if (hemi.current) {
      // Il resto della luce diffusa arriva dall'ambiente riflesso (environment.tsx).
      hemi.current.intensity = above.current ? 0.35 : 0.2 + light * 0.3;
      hemi.current.color.copy(above.current ? AIR.hemi : UNDER.hemi);
    }
    if (sun.current) {
      sun.current.intensity = above.current ? 2.4 : 0.6 + light * 2.5;
      sun.current.position.copy(above.current ? AIR.from : UNDER.from);
      sun.current.color.copy(above.current ? AIR.sun : UNDER.sun);
    }
    if (reading.current) reading.current.intensity = above.current ? 0.2 : 0.4 + 1.5 * (1 - light);
  }, -0.5);
  return (
    <>
      <hemisphereLight ref={hemi} args={["#ffffff", new THREE.Color(0.02, 0.04, 0.05), 1]} />
      <directionalLight
        ref={sun}
        position={[10, 80, 25]}
        castShadow={quality === "alta"}
        shadow-mapSize={[4096, 1024]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.05}
        shadow-radius={3}
      >
        <orthographicCamera attach="shadow-camera" args={[-loa * 0.56, loa * 0.56, 16, -16, 1, 200]} />
      </directionalLight>
      {/* Luce di lettura dal lato camera: è un'aula di studio, non una ripresa notturna. */}
      <directionalLight ref={reading} position={[-30, 10, 60]} intensity={0.35} color={new THREE.Color(0.7, 0.8, 0.85)} />
      <WaterDome above={() => above.current} />
      {!inside && <Particles loa={loa} count={quality === "alta" ? 5000 : 1800} depth={depth} above={() => above.current} />}
      {!inside && <GodRays depth={depth} loa={loa} above={() => above.current} />}
      {sea && !inside && <Sky above={() => above.current} />}
      {sea && !inside && <SeaSurface depth={depth} water={water} density={() => waterDensity.current} loa={loa} beam={beam} pitch={pitch} halfHeight={halfHeight} oil={oil} />}
    </>
  );
}

/** Sfondo sott'acqua: più chiaro verso l'alto, più cupo verso il fondo, bagliore verso il sole. */
function WaterDome({ above }: { above: () => boolean }) {
  const look = useLook();
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: { ...look },
        vertexShader: "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
        fragmentShader: /* glsl */ `
          ${LOOK_GLSL}
          varying vec3 vD;
          void main() {
            vec3 d = normalize( vD );
            vec3 c = lkWaterDir( d );
            c += uWaterCol * 0.55 * pow( max( dot( d, normalize( vec3( 0.12, 0.95, 0.3 ) ) ), 0.0 ), 3.0 );
            // Una punta di grana: senza, il gradiente si vede a bande.
            c += ( lkHash( vec3( gl_FragCoord.xy, 1.0 ) ) - 0.5 ) * 0.006;
            gl_FragColor = vec4( c, 1.0 );
          }`,
      }),
    [look],
  );
  useFrame(({ camera }) => {
    const m = ref.current;
    if (!m) return;
    m.visible = !above();
    m.position.copy(camera.position);
  });
  return (
    <mesh ref={ref} material={material} frustumCulled={false} renderOrder={-101}>
      <sphereGeometry args={[400, 32, 24]} />
    </mesh>
  );
}

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Sedimento e plancton in sospensione: danno profondità e senso di corrente. */
function Particles({ loa, count, depth, above }: { loa: number; count: number; depth: () => number; above: () => boolean }) {
  const ref = useRef<THREE.Points>(null);
  // Niente sedimento in aria: tutto ciò che sta sopra la superficie viene tagliato.
  const surface = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  const clip = useMemo(() => [surface], [surface]);
  const { geo, seeds, size } = useMemo(() => {
    const size = new THREE.Vector3(loa * 1.8, 46, 70);
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    let s = 1234567;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * size.x;
      pos[i * 3 + 1] = (rnd() - 0.5) * size.y;
      pos[i * 3 + 2] = (rnd() - 0.5) * size.z;
      seeds[i] = rnd() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo, seeds, size };
  }, [loa, count]);
  const map = useMemo(() => dotTexture(), []);
  useFrame((_, dt) => {
    const p = ref.current;
    if (!p) return;
    p.visible = !above();
    if (!p.visible) return;
    surface.constant = depth() - 0.5;
    const a = p.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = a.array as Float32Array;
    const t = visualTime();
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      arr[k] += dt * 0.35; // corrente lenta verso poppa→prua
      arr[k + 1] += Math.sin(t * 0.3 + seeds[i]) * dt * 0.05;
      if (arr[k] > size.x / 2) arr[k] -= size.x;
    }
    a.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial
        map={map}
        size={0.16}
        sizeAttenuation
        transparent
        opacity={0.55}
        depthWrite={false}
        clippingPlanes={clip}
        color={new THREE.Color(0.75, 0.85, 0.82)}
      />
    </points>
  );
}

const RAYS = 16;

/**
 * Fasci di luce dalla superficie: coni additivi quasi paralleli (vengono tutti dal sole).
 * Il fascio è denso dove lo sguardo lo attraversa al centro e svanisce sui bordi, alle due
 * estremità e addosso alla camera, così non se ne vede mai la geometria.
 */
function GodRays({ depth, loa, above }: { depth: () => number; loa: number; above: () => boolean }) {
  const group = useRef<THREE.Group>(null);
  const rays = useMemo(() => {
    let s = 987;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: RAYS }, () => ({
      x: (rnd() - 0.5) * loa * 1.9,
      z: (rnd() - 0.6) * 80,
      w: 1.6 + rnd() * 5,
      tilt: 0.16 + (rnd() - 0.5) * 0.1,
      phase: rnd() * 10,
    }));
  }, [loa]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        uniforms: { uStrength: { value: 0 }, uTime: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vN;
          varying vec3 vView;
          varying float vX;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal);
            vView = mv.xyz;
            vX = modelMatrix[3].x;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uStrength;
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vN;
          varying vec3 vView;
          varying float vX;
          void main() {
            float dist = length(vView);
            // Spessore attraversato: massimo al centro del fascio, zero sulla sagoma.
            float facing = pow(abs(dot(normalize(vN), vView / dist)), 3.0);
            float along = pow(vUv.y, 1.4) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
            float near = smoothstep(6.0, 34.0, dist) * exp(-dist * 0.006);
            float flicker = 0.65 + 0.35 * sin(uTime * 0.45 + vX * 0.7) * sin(uTime * 0.23 + vX * 0.31);
            gl_FragColor = vec4(vec3(0.55, 0.82, 0.86) * facing * along * near * flicker * uStrength * 0.17, 1.0);
          }`,
      }),
    [],
  );
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const d = depth();
    g.visible = !above() && d < 160;
    if (!g.visible) return;
    const t = visualTime();
    const length = d + 40;
    material.uniforms.uTime.value = t;
    material.uniforms.uStrength.value = Math.exp(-d / 90);
    g.children.forEach((c, i) => {
      c.position.set(rays[i].x, d - length / 2, rays[i].z);
      c.scale.set(1, length, 1);
      c.rotation.z = rays[i].tilt + Math.sin(t * 0.15 + rays[i].phase) * 0.02;
    });
  });
  return (
    <group ref={group} visible={false}>
      {rays.map((r, i) => (
        <mesh key={i} material={material} renderOrder={2}>
          <cylinderGeometry args={[r.w * 0.75, r.w * 1.25, 1, 20, 1, true]} />
        </mesh>
      ))}
    </group>
  );
}
