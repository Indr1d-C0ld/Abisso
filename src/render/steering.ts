import * as THREE from "three";
import type { HydroSample } from "@/sim/hydrostatics";

/**
 * Timoni di profondità ed eliche del modello 3D, mossi dal calcolo. Gli angoli dei timoni sono
 * quelli veri; il giro delle eliche è resa, proporzionale alla velocità e al tempo a schermo:
 * nella fase accelerata i giri veri sarebbero solo uno sfarfallio.
 */
const SCREW_TURNS = 1.6;

type Part = { move: (angle: number) => void };

/** Vertici di un pezzo nel riferimento del battello (prua +X), senza la posa della scena. */
function pointsOf(node: THREE.Object3D, inv: THREE.Matrix4) {
  const out: THREE.Vector3[] = [];
  node.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = inv.clone().multiply(mesh.matrixWorld);
    const p = mesh.geometry.getAttribute("position");
    const step = Math.max(1, Math.floor(p.count / 3000));
    for (let i = 0; i < p.count; i += step) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m));
  });
  return out;
}

/** Fa girare un nodo attorno a un asse del battello, lasciando intatta la sua trasformazione d'origine. */
function hinge(root: THREE.Object3D, node: THREE.Object3D, axis: THREE.Vector3, at: "scatola" | "media"): Part | null {
  const inv = root.matrixWorld.clone().invert();
  const pts = pointsOf(node, inv);
  if (!pts.length || !node.parent) return null;
  // Le pale di un'elica hanno la media dei vertici sul mozzo; la scatola che le contiene no.
  const c =
    at === "scatola"
      ? new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3())
      : pts.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
  node.updateMatrix();
  const frame = inv.multiply(node.parent.matrixWorld);
  const pre = frame.clone().invert().multiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z));
  const post = new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z).multiply(frame).multiply(node.matrix);
  const turn = new THREE.Matrix4();
  node.matrixAutoUpdate = false;
  return {
    move(angle) {
      node.matrix.copy(pre).multiply(turn.makeRotationAxis(axis, angle)).multiply(post);
      node.matrixWorldNeedsUpdate = true;
    },
  };
}

const MOVING = ["bow_planes", "stern_planes", "propeller_port", "propeller_starboard", "propeller"];
const ATHWART = new THREE.Vector3(0, 0, 1);
const ALONG = new THREE.Vector3(1, 0, 0);

/** `root` è l'oggetto allineato di BoatModel, prima che la scena lo muova. */
export function steeringOf(root: THREE.Object3D) {
  // Se il pezzo era già stato mosso, si riparte dalla posizione d'origine.
  for (const name of MOVING) root.getObjectByName(name)?.updateMatrix();
  root.updateMatrixWorld(true);
  const part = (name: string, axis: THREE.Vector3, at: "scatola" | "media") => {
    const node = root.getObjectByName(name);
    return node ? hinge(root, node, axis, at) : null;
  };
  const fore = part("bow_planes", ATHWART, "scatola");
  // Nel modello del XXI i timoni di poppa sono un pezzo solo con gli stabilizzatori: restano fermi.
  const merged = Boolean(root.getObjectByName("shaft_fairings_and_brackets"));
  const aft = merged ? null : part("stern_planes", ATHWART, "scatola");
  const screws = [part("propeller_port", ALONG, "media"), part("propeller_starboard", ALONG, "media"), part("propeller", ALONG, "media")];
  let spin = 0;
  let last: number | null = null;
  return {
    /** `t` è il tempo a schermo, s; `full` la velocità massima in immersione, m/s. */
    update(h: HydroSample, t: number, full: number) {
      // Positivo = la coppia spinge in su: il bordo verso prua si alza.
      fore?.move(h.fore);
      aft?.move(h.aft);
      if (last !== null) spin += (t - last) * SCREW_TURNS * 2 * Math.PI * Math.min(1, Math.max(0, h.speed) / full);
      last = t;
      screws[0]?.move(-spin);
      screws[1]?.move(spin);
      screws[2]?.move(spin);
    },
  };
}
