import { L } from "@/i18n/lang";
import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { LEVEL_LABEL, LEVEL_THRESHOLDS, n, uOfEffect, type SimResult } from "@/sim/model";
import type { Timeline } from "@/sim/timeline";

/**
 * Sorte ricostruita del battello, in un posto solo: la usano la sintesi del report, le
 * Conseguenze, il confronto e i casi storici. Non è il verdetto (che resta l'indice di
 * danno del modello): è ciò che l'idrostatica ne fa seguire.
 */
export type FateKind = "collassato" | "asciutto" | "implode" | "emerge" | "quota";

export type Fate = {
  kind: FateKind;
  /** Due o tre parole per una casella. */
  short: string;
  /** Una riga, minuscola, per didascalie. */
  line: string;
  /** Frase completa. */
  long: string;
  peakDeg: number;
  /** true se l'assetto massimo è a prua bassa. */
  bowDown: boolean;
  waterT: number;
};

/** Durata leggibile: secondi sotto i due minuti, poi minuti. */
export function lapse(s: number) {
  return s < 120 ? `${n(s, 0)} s` : `${n(s / 60, 1)} min`;
}

const holding = (c: { pumps: boolean; drive: boolean }) =>
  c.pumps && c.drive
    ? L("L'equipaggio pompa, governa con timoni e motori, compensa con l'aria", "The crew pumps, steers with planes and motors and compensates with air")
    : c.pumps
      ? L("L'equipaggio pompa e compensa con l'aria", "The crew pumps and compensates with air")
      : c.drive
        ? L("L'equipaggio governa con timoni e motori, compensa con l'aria", "The crew steers with planes and motors and compensates with air")
        : L("L'equipaggio compensa con l'aria", "The crew compensates with air");

export function fateOf(input: SimInput, result: SimResult, tl: Timeline): Fate {
  const boat = boatById(input.boatId);
  const h = tl.hydro;
  const end = h.samples[h.samples.length - 1];
  const peak = h.samples.reduce((m, s) => (Math.abs(s.pitch) > Math.abs(m.pitch) ? s : m), h.samples[0]);
  const base = { peakDeg: (Math.abs(peak.pitch) * 180) / Math.PI, bowDown: peak.pitch < 0, waterT: end.waterT };
  const collapse = n(boat.collapseM, 0);
  const water = n(end.waterT, 0);
  if (h.already)
    return { ...base, kind: "collassato", short: L("Già collassato", "Already collapsed"), line: L("oltre la quota di collasso prima dello scoppio", "beyond collapse depth before the burst"), long: L(`L'asse è già oltre la quota di collasso del modello (${collapse} m): il Druckkörper cede subito.`, `The axis is already beyond the model’s collapse depth (${collapse} m): the pressure hull gives way at once.`) };
  if (result.flood.dry && h.afloat)
    return { ...base, kind: "asciutto", short: L("Resta a galla", "Stays afloat"), line: L("nessuna via d'acqua: resta a galla", "no leak: stays afloat"), long: L("Nessuna via d'acqua strutturale: il battello resta in superficie e in assetto.", "No structural leak: the boat stays on the surface and on an even keel.") };
  if (result.flood.dry)
    return { ...base, kind: "asciutto", short: L("Resta a quota", "Holds depth"), line: L("nessuna via d'acqua: resta a quota", "no leak: holds depth"), long: L("Nessuna via d'acqua strutturale: il battello non imbarca acqua e resta in assetto.", "No structural leak: the boat takes on no water and stays in trim.") };
  if (h.tCollapse !== null) {
    const t = lapse(h.tCollapse);
    if (h.tFounder !== null)
      return { ...base, kind: "implode", short: L(`Affonda in ${lapse(h.tFounder)}`, `Sinks in ${lapse(h.tFounder)}`), line: L(`affonda dalla superficie dopo ${lapse(h.tFounder)}`, `sinks from the surface after ${lapse(h.tFounder)}`), long: L(`Sorpreso a galla, il battello consuma la riserva di spinta in ${lapse(h.tFounder)} e affonda. Passa la quota di collasso (${collapse} m) dopo ${t}.`, `Caught on the surface, the boat uses up its reserve buoyancy in ${lapse(h.tFounder)} and sinks. It passes collapse depth (${collapse} m) after ${t}.`) };
    return { ...base, kind: "implode", short: L(`Implode in ${t}`, `Implodes in ${t}`), line: L(`affonda e supera la quota di collasso dopo ${t}`, `sinks and passes collapse depth after ${t}`), long: L(`Il peso supera ciò che l'aria può recuperare: il battello scende e passa la quota di collasso (${collapse} m) dopo ${t}.`, `The weight exceeds what the air can recover: the boat goes down and passes collapse depth (${collapse} m) after ${t}.`) };
  }
  if (h.tSurface !== null) {
    const t = lapse(h.tSurface);
    return { ...base, kind: "emerge", short: L(`Emerge in ${t}`, `Surfaces in ${t}`), line: L(`emerge dopo ${t}`, `surfaces after ${t}`), long: L(`L'aria compressa basta: il battello emerge dopo ${t}, appesantito di ${water} t d'acqua.`, `The compressed air is enough: the boat surfaces after ${t}, weighed down by ${water} t of water.`) };
  }
  if (h.tFounder !== null)
    return { ...base, kind: "implode", short: L(`Affonda in ${lapse(h.tFounder)}`, `Sinks in ${lapse(h.tFounder)}`), line: L(`affonda dalla superficie dopo ${lapse(h.tFounder)}`, `sinks from the surface after ${lapse(h.tFounder)}`), long: L(`Sorpreso a galla, il battello consuma la riserva di spinta in ${lapse(h.tFounder)} e affonda: ${water} t d'acqua a bordo.`, `Caught on the surface, the boat uses up its reserve buoyancy in ${lapse(h.tFounder)} and sinks: ${water} t of water on board.`) };
  if (h.afloat)
    return { ...base, kind: "quota", short: L("Resta a galla", "Stays afloat"), line: L("imbarca acqua ma resta a galla", "takes on water but stays afloat"), long: L(`Il battello resta in superficie con ${water} t d'acqua a bordo dopo ${lapse(h.span)}: la riserva di spinta non è finita, ma immergersi non può più.`, `The boat stays on the surface with ${water} t of water on board after ${lapse(h.span)}: its reserve buoyancy is not exhausted, but it can no longer dive.`) };
  return { ...base, kind: "quota", short: L("Resta a quota", "Holds depth"), line: L("resta a quota", "holds depth"), long: L(`${holding(h.crew)} e il battello resta a quota: ${water} t d'acqua dopo ${lapse(h.span)}.`, `${holding(h.crew)}, and the boat holds its depth: ${water} t of water after ${lapse(h.span)}.`) };
}

/** Perché quel verdetto: due frasi, con le distanze che contano. */
export function reasonsOf(result: SimResult): string[] {
  const out: string[] = [];
  const full = result.charges.filter((c) => c.yield === "full").sort((a, b) => a.slantPh - b.slantPh);
  const hits = result.charges.filter((c) => c.yield === "mechanical").length;
  const near = full[0];
  if (near) {
    const flood = near.rSplit * uOfEffect(LEVEL_THRESHOLDS.find((t) => t.level === "allagamento")!.s);
    out.push(
      L(`La carica più vicina scoppia a ${n(near.slantPh, 1)} m dal corpo resistente. In queste condizioni la lamiera si rompe entro ${n(near.rSplit, 1)} m e un locale si allaga entro ${n(flood, 1)} m.`, `The nearest charge bursts ${n(near.slantPh, 1)} m from the pressure hull. Under these conditions the plating ruptures within ${n(near.rSplit, 1)} m and a compartment floods within ${n(flood, 1)} m.`),
    );
  } else if (hits > 0) out.push(L(`Nessuno scoppio in acqua: ${hits === 1 ? "un colpo urta" : `${hits} colpi urtano`} lo scafo senza detonare a pieno.`, `No underwater burst: ${hits === 1 ? "one projectile hits" : `${hits} hit`} the hull without a full detonation.`));
  else out.push(L("Nessuna carica scoppia vicino al battello: niente onda d'urto, niente bolla.", "No charge bursts near the boat: no shock wave, no bubble."));
  const worst = [...result.compartments].sort((a, b) => b.severity - a.severity)[0];
  if (worst && worst.level !== "nullo") out.push(L(`Il locale più colpito è «${worst.name}»: ${LEVEL_LABEL[worst.level].toLowerCase()}, indice ${n(worst.severity, 2)} su 1.`, `The worst-hit compartment is “${worst.name}”: ${LEVEL_LABEL[worst.level].toLowerCase()}, index ${n(worst.severity, 2)} out of 1.`));
  return out;
}
