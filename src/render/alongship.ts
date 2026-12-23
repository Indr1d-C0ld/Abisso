import * as THREE from "three";

/**
 * Sposta lungo l'asse le parti di un rivestimento già generato. I modelli esterni hanno la
 * torre qualche metro troppo a prora rispetto ai piani originali (docs/FONTI-INTERNI.md):
 * la centrale e i periscopi non le starebbero sotto.
 *
 * `points` sono coppie [z, spostamento] nel riferimento del modello (prua verso +Z, z = 0 a
 * metà lunghezza), interpolate linearmente. Le parti corte (torre, cannone, periscopi) si
 * spostano rigide; quelle lunghe (scafo, ponte) seguono la curva punto per punto, e per
 * questo vanno già infittite: un triangolo lungo dieci metri non si piega.
 */
const RIGID_BELOW_M = 6;

export function shiftAt(points: readonly (readonly [number, number])[], z: number) {
  if (z <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [z1, d1] = points[i];
    if (z > z1) continue;
    const [z0, d0] = points[i - 1];
    return d0 + ((d1 - d0) * (z - z0)) / (z1 - z0);
  }
  return points[points.length - 1][1];
}

export function shiftAlongship(root: THREE.Object3D, points: readonly (readonly [number, number])[]) {
  root.updateMatrixWorld(true);
  const mid = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3()).z;
  const v = new THREE.Vector3();
  const box = new THREE.Box3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    box.setFromObject(mesh);
    const rigid = box.max.z - box.min.z < RIGID_BELOW_M;
    const dRigid = shiftAt(points, (box.min.z + box.max.z) / 2 - mid);
    if (rigid && Math.abs(dRigid) < 1e-4) return;
    const src = mesh.geometry.getAttribute("position");
    const out = new Float32Array(src.count * 3);
    const inv = mesh.matrixWorld.clone().invert();
    for (let i = 0; i < src.count; i++) {
      v.fromBufferAttribute(src, i).applyMatrix4(mesh.matrixWorld);
      v.z += rigid ? dRigid : shiftAt(points, v.z - mid);
      v.applyMatrix4(inv).toArray(out, i * 3);
    }
    // Copia: la geometria in cache di useGLTF serve anche alla galleria.
    const g = mesh.geometry.clone();
    g.setAttribute("position", new THREE.BufferAttribute(out, 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    mesh.geometry = g;
  });
}
