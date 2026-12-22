import * as THREE from "three";
import { holeEdge, type Wound } from "@/render/hullMaterial";

/**
 * Superficie del modello 3D attorno a una ferita, per appoggiarci petali e ordinate. Si
 * interroga con raggi sulle mesh d'origine (rade), campionando il bordo dello squarcio.
 *
 * Riferimento della ferita: s lungo lo scafo (x), t lungo la circonferenza, profondità verso
 * l'interno. Gli stessi assi usati dallo shader per il contorno dello squarcio.
 */
export type Patch = {
  anchor: THREE.Vector3;
  nIn: THREE.Vector3;
  t2: THREE.Vector3;
  /** Punto della superficie a (s, t), spinto verso l'interno di `depth` metri. */
  at: (s: number, t: number, depth?: number) => THREE.Vector3;
};

export type SkinProbe = (from: THREE.Vector3, dir: THREE.Vector3, far: number) => THREE.Vector3 | null;

/** Raggi sullo scafo nel riferimento del battello; `inv` porta dal mondo a quel riferimento. */
export function skinProbe(skin: THREE.Object3D, inv: THREE.Matrix4): SkinProbe {
  skin.updateMatrixWorld(true);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const targets: THREE.Mesh[] = [];
  skin.traverse((o) => {
    const m = o as THREE.Mesh;
    const kind = m.userData.surface as number | undefined;
    if (!m.isMesh || !m.visible || (kind !== 1 && kind !== 2 && kind !== 3)) return;
    const t = new THREE.Mesh((m.userData.coarse as THREE.BufferGeometry | undefined) ?? m.geometry, mat);
    t.matrixAutoUpdate = false;
    t.matrixWorld.multiplyMatrices(inv, m.matrixWorld);
    targets.push(t);
  });
  const ray = new THREE.Raycaster();
  return (from, dir, far) => {
    ray.set(from, dir);
    ray.far = far;
    return ray.intersectObjects(targets, false)[0]?.point ?? null;
  };
}

const EDGE_SAMPLES = 36;

export function patchOf(w: Wound, probe: SkinProbe | null, frame: number): Patch {
  const nIn = new THREE.Vector3(0, w.iny, w.inz).normalize();
  const t2 = new THREE.Vector3(0, nIn.z, -nIn.y);
  const c = new THREE.Vector3(w.x, w.y, w.z);
  const r = Math.max(1, Math.hypot(w.y, w.z));
  const round = (t: number) => (t * t) / (2 * r);
  // Profondità della superficie rispetto al piano della ferita, in un punto (s, t).
  const depthAt = (s: number, t: number) => {
    if (!probe) return null;
    const from = c.clone().addScaledVector(nIn, -4);
    from.x += s;
    from.addScaledVector(t2, t);
    const hit = probe(from, nIn, 7);
    return hit ? hit.distanceTo(from) - 4 : null;
  };
  const d0 = depthAt(0, 0) ?? 0;
  const radius = (th: number) => w.hole * holeEdge(th, w.petals ?? 0, w.phase ?? 0);
  // Il bordo si misura punto per punto sul modello: dove la cassa laterale incontra lo scafo la
  // superficie fa un gradino che nessuna forma liscia seguirebbe. Un raggio che infila un foro
  // o un'appendice salterebbe troppo: lì vale il cilindro.
  const edge = Array.from({ length: EDGE_SAMPLES }, (_, i) => {
    const th = (i / EDGE_SAMPLES) * Math.PI * 2;
    const R = radius(th) * 1.02;
    const t = R * Math.sin(th);
    const d = depthAt(R * Math.cos(th), t);
    return d === null || Math.abs(d - d0) > 0.5 + w.hole * 0.9 ? d0 + round(t) : d;
  });
  const edgeAt = (th: number) => {
    const x = (((th / (Math.PI * 2)) % 1) + 1) % 1 * EDGE_SAMPLES;
    const i = Math.floor(x) % EDGE_SAMPLES;
    return THREE.MathUtils.lerp(edge[i], edge[(i + 1) % EDGE_SAMPLES], x - Math.floor(x));
  };
  return {
    anchor: c,
    nIn,
    t2,
    at: (s, t, depth = 0) => {
      const q = Math.hypot(s, t);
      const th = Math.atan2(t, s);
      const k = Math.min(1.15, q / Math.max(0.05, radius(th)));
      const base = THREE.MathUtils.lerp(d0, edgeAt(th), k);
      // L'ammaccatura sposta il fasciame nello shader (stesso profilo): qui va seguita.
      const u = Math.max(0, 1 - q / Math.max(0.01, w.dentR));
      const dent = w.amp * u * u + (w.dish ?? 0) * u * Math.sin((Math.PI * (c.x + s)) / frame) ** 2;
      const p = c.clone().addScaledVector(nIn, dent + base + depth);
      p.x += s;
      return p.addScaledVector(t2, t);
    },
  };
}
