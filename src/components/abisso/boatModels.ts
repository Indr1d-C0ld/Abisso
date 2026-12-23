import { L } from "@/i18n/lang";
import type { Era, Family } from "@/data/types";

/**
 * Modelli 3D degli scafi (Thrixel, progetto "ABISSO"), uno per famiglia e configurazione.
 * Convenzione del GLB: metri, Y in alto, prua verso +Z, chiglia a y = 0.
 * Convenzione della scena: prua verso +X, asse del corpo resistente a y = 0.
 * L'allineamento si fa a runtime (vedi BoatModel): rotazione di 90° attorno a Y,
 * centro longitudinale a x = 0, chiglia sulla chiglia dello scafo parametrico.
 */
const url = (file: string) => `${import.meta.env.BASE_URL}models/${file}`;

export type BoatModelDef = { url: string; label: string; config: string; hide: string[] };

type FamilyModels = { base: BoatModelDef; late?: BoatModelDef; shift?: readonly (readonly [number, number])[] };

/**
 * Correzione della torre (src/render/alongship.ts): i modelli la mettevano 3–4 m troppo a
 * prora e, sul XXI, lunga la metà (7,2 m invece di 14,4). Il centro cade su `towerAt`.
 */
const SHIFT = {
  VII: [[-14, 0], [1.5, -3.07], [17, -3.07], [32, 0]],
  IX: [[-20, 0], [-0.8, -4.27], [18, -4.27], [36, 0]],
  XB: [[-16, 0], [4, -3.74], [26, -3.74], [43, 0]],
  XXI: [[-33, 0], [5.55, -10.75], [12.85, -3.65], [33, 0]],
} as const;

export const BOAT_MODELS: Record<Family, FamilyModels> = {
  II: { base: { url: url("uboat-iib.glb"), label: L("Tipo IIB", "Type IIB"), config: "1939", hide: [] } },
  VII: {
    shift: SHIFT.VII,
    base: { url: url("uboat-viic.glb"), label: L("Tipo VIIC", "Type VIIC"), config: L("1941 · cannone", "1941 · deck gun"), hide: [] },
    late: { url: url("uboat-viic-1944.glb"), label: L("Tipo VIIC", "Type VIIC"), config: "1944 · schnorchel", hide: [] },
  },
  IX: {
    shift: SHIFT.IX,
    base: { url: url("uboat-ixc.glb"), label: L("Tipo IXC", "Type IXC"), config: L("1942 · cannone", "1942 · deck gun"), hide: [] },
    late: { url: url("uboat-ixc-1944.glb"), label: L("Tipo IXC", "Type IXC"), config: "1944 · schnorchel", hide: [] },
  },
  XB: { shift: SHIFT.XB, base: { url: url("uboat-xb.glb"), label: L("Tipo XB", "Type XB"), config: "1942", hide: [] } },
  XXI: { shift: SHIFT.XXI, base: { url: url("uboat-xxi.glb"), label: L("Tipo XXI", "Type XXI"), config: "1945", hide: [] } },
};

/** Il modello per famiglia ed era: la variante 1944 se esiste, altrimenti quello base. */
export function boatModelFor(family: Family, era: Era): BoatModelDef {
  const m = BOAT_MODELS[family];
  return era === "1944" && m.late ? m.late : m.base;
}
