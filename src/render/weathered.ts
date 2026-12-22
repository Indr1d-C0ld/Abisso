import * as THREE from "three";
import { applyWeathering } from "@/render/hullMaterial";
import type { Look } from "@/render/look";

/** Materiali dell'ordigno con sporco, ruggine, graffi e acqua: un clone, la cache resta pulita. */
export function weathered(scene: THREE.Object3D, look: Look) {
  const c = scene.clone(true);
  const seen = new Map<THREE.Material, THREE.Material>();
  const fix = (m: THREE.Material) => {
    let k = seen.get(m);
    if (!k) {
      k = m.clone();
      if ((k as THREE.MeshStandardMaterial).isMeshStandardMaterial) applyWeathering(k as THREE.MeshStandardMaterial, look, { scale: 5, rust: /iron|rust|edge|steel/i.test(m.name) ? 1.4 : 0.8 });
      seen.set(m, k);
    }
    return k;
  };
  c.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(fix) : fix(mesh.material);
  });
  return c;
}
