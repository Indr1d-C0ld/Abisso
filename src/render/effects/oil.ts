import type { SimResult } from "@/sim/model";
import { oilRiseS } from "@/sim/hydrostatics";
import { displayToReal, type Timeline } from "@/sim/timeline";
import { usePlayer } from "@/render/player";

/**
 * Estensione della chiazza di nafta, 0–1, in funzione dell'istante: parte quando le gocce
 * hanno avuto il tempo di risalire dalla quota dello scafo e si allarga come la radice del
 * tempo (resa). La disegna la superficie del mare (src/render/water/SeaSurface.tsx).
 * Rapporti ASW: chiazze da 200 × 100 m fino a oltre un chilometro.
 */
export function oilSpread(result: SimResult, timeline: Timeline) {
  const first = timeline.tracks.find((t) => t.tShock !== null)?.tShock ?? null;
  if (!result.oilSlick || first === null) return () => 0;
  const start = first + oilRiseS(timeline.surfaceY);
  return () => {
    const since = displayToReal(timeline, usePlayer.getState().t) - start;
    return since <= 0 ? 0 : Math.min(1, Math.sqrt(since / 600));
  };
}
