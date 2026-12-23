import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { boatById } from "@/data/boats";
import { BOAT_MODELS, boatModelFor } from "@/components/abisso/boatModels";
import type { Era } from "@/data/types";
import { applyDamage, type DamageUniforms, type SurfaceKind } from "@/render/hullMaterial";
import type { Look } from "@/render/look";
import { shiftAlongship } from "@/render/alongship";
import { densify } from "@/render/densify";
import { stationRadii } from "@/sim/shape";

/**
 * Scafo Thrixel allineato al sistema di riferimento del calcolo (prua +X, asse del
 * Druckkörper a y = 0). È solo rivestimento: il danno si calcola sullo scafo parametrico.
 */
export function BoatModel({
  boatId,
  era = "1941",
  damage,
  look,
  planes,
  onReady,
}: {
  boatId: string;
  era?: Era;
  /** Uniform condivisi del danno (src/render/hullMaterial.ts); senza, il modello è intatto. */
  damage?: DamageUniforms;
  /** Acqua e luce della scena: con `damage` accende lamiere, ruggine e caustiche. */
  look?: Look;
  planes?: THREE.Plane[];
  /** Chiamata a modello pronto, con l'oggetto già allineato al sistema del calcolo. */
  onReady?: (object: THREE.Object3D) => void;
}) {
  const boat = boatById(boatId);
  const def = boatModelFor(boat.family, era);
  const { scene } = useGLTF(def.url);
  const object = useMemo(() => {
    const model = scene.clone(true);
    // Alcuni GLB (es. VIIC 1944) portano sia colori per vertice sia una texture di colore:
    // three.js li moltiplica e lo scafo esce quasi nero. Dove c'è la texture vale quella.
    // Con il danno ogni materiale viene clonato e modificato (squarci, tinta, ammaccature);
    // le cache di useGLTF restano intatte per la galleria.
    const mid = stationRadii(boat, 0.5);
    const waterline = boat.draft - mid.ry;
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
      const hasColor = Boolean(mesh.geometry.getAttribute("color"));
      const fix = (m: THREE.Material) => {
        const sm = m as THREE.MeshStandardMaterial;
        const needsColorFix = hasColor && sm.map && sm.vertexColors;
        const kind = surfaceKind(mesh, sm);
        mesh.userData.surface = Math.max(kind, (mesh.userData.surface as number | undefined) ?? 0);
        if (!needsColorFix && !damage) return m;
        const c = sm.clone();
        if (needsColorFix) c.vertexColors = false;
        if (damage && look && (c as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          c.side = THREE.DoubleSide;
          applyDamage(c, damage, look, { kind, waterline, deckY: mid.deck });
        }
        return c;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(fix) : fix(mesh.material);
    });
    // Le mesh grandi vengono infittite: per le ammaccature e per spostare la torre al suo posto.
    const shift = BOAT_MODELS[boat.family].shift;
    if (damage || shift) {
      const t0 = performance.now();
      const stat = densify(model);
      model.userData.densify = { ...stat, ms: Math.round(performance.now() - t0) };
    }
    if (shift) shiftAlongship(model, shift);
    for (const name of def.hide) {
      const o = model.getObjectByName(name);
      if (o) o.visible = false;
    }
    const pivot = new THREE.Group();
    pivot.rotation.y = Math.PI / 2; // +Z del GLB → +X della scena
    pivot.add(model);
    pivot.updateMatrixWorld(true);
    // Altezza chiglia–ponte del modello (scafo e coperta, non torre né periscopi).
    const body = new THREE.Box3();
    for (const name of ["hull", "deck_casing"]) {
      const o = model.getObjectByName(name);
      if (o) body.expandByObject(o);
    }
    // Il generatore tende ad alzare l'opera morta: si porta l'altezza dello scafo su quella
    // dello scafo parametrico, così il rivestimento coincide con la geometria del calcolo.
    const calcDepth = mid.deck + mid.ry;
    const scaleY = body.isEmpty() ? 1 : calcDepth / (body.max.y - body.min.y);
    pivot.scale.y = scaleY;
    pivot.updateMatrixWorld(true);
    // Bounding box delle sole parti visibili (le parti nascoste possono essere fuori asse).
    const box = new THREE.Box3();
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && isShown(o)) box.expandByObject(o);
    });
    const keelY = body.isEmpty() ? box.min.y : body.min.y * scaleY;
    const center = box.getCenter(new THREE.Vector3());
    const offset = new THREE.Group();
    offset.position.set(-center.x, -mid.ry - keelY, -center.z);
    offset.add(pivot);
    offset.userData.scaleY = scaleY;
    return offset;
  }, [scene, def, boat, damage, look]);
  useEffect(() => {
    object.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        m.clippingPlanes = planes?.length ? planes : null;
      }
    });
  }, [object, planes]);
  useEffect(() => {
    onReady?.(object);
  }, [object, onReady]);
  return <primitive object={object} />;
}

/**
 * Che superficie è: dai nomi dati dal generatore a nodi e materiali. Il legno si riconosce dal
 * materiale; scafo e torre dal nodo (o da un antenato, perché le mesh a più materiali
 * diventano figlie anonime).
 */
function surfaceKind(mesh: THREE.Mesh, mat: THREE.Material): SurfaceKind {
  if (/timber|teak|hardwood|batten/i.test(mat.name)) return 2;
  if (/glass|glazing|porcelain|insulator|wire|rigging|bronze|recess|shadow/i.test(mat.name)) return 0;
  for (let o: THREE.Object3D | null = mesh, i = 0; o && i < 3; o = o.parent, i++) {
    if (/_Group$/.test(o.name)) break;
    if (/^(hull|saddle_tank|deck_casing|Sheer_strake|mine_shaft|deck_plating|Keel|bow_shutter|Pressure_body)/i.test(o.name)) return 1;
    if (/^(conning_tower|sail|bridge$|bridge_coaming)/i.test(o.name)) return 3;
  }
  return 0;
}

function isShown(o: THREE.Object3D) {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}
