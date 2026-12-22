import { SOUND_MPS } from "@/sim/model";
import { surfaceEffect } from "@/sim/response";
import type { Timeline } from "@/sim/timeline";

/** Sotto questo rapporto fra profondità e raggio della bolla: colonne, non più una cupola [M86]. */
export const PLUME_RATIO = 4;

export type Jet = { t0: number; x: number; z: number; v: number; r: number; life: number; grains: number };

/** Scoppi che alzano una colonna, e ingressi in acqua. */
export function jetsOf(timeline: Timeline, weqKg: number): Jet[] {
  const jets: Jet[] = [];
  for (const tr of timeline.tracks) {
    if (tr.air) jets.push({ t0: tr.air.tSplash, x: tr.start[0], z: tr.start[2], v: 13, r: 1.5, life: 2.2, grains: 0.12 });
    if (tr.yield !== "full") continue;
    const depth = timeline.surfaceY - tr.end[1];
    const s = surfaceEffect(weqKg, depth);
    if (s.ratio > PLUME_RATIO) continue;
    jets.push({ t0: tr.tEnd + depth / SOUND_MPS, x: tr.end[0], z: tr.end[2], v: s.domeMps, r: Math.min(10, Math.max(3, s.rmax * 0.85)), life: 7, grains: 1 });
  }
  return jets;
}
