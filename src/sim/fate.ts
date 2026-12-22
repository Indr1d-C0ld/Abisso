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
    ? "L'equipaggio pompa, governa con timoni e motori, compensa con l'aria"
    : c.pumps
      ? "L'equipaggio pompa e compensa con l'aria"
      : c.drive
        ? "L'equipaggio governa con timoni e motori, compensa con l'aria"
        : "L'equipaggio compensa con l'aria";

export function fateOf(input: SimInput, result: SimResult, tl: Timeline): Fate {
  const boat = boatById(input.boatId);
  const h = tl.hydro;
  const end = h.samples[h.samples.length - 1];
  const peak = h.samples.reduce((m, s) => (Math.abs(s.pitch) > Math.abs(m.pitch) ? s : m), h.samples[0]);
  const base = { peakDeg: (Math.abs(peak.pitch) * 180) / Math.PI, bowDown: peak.pitch < 0, waterT: end.waterT };
  const collapse = n(boat.collapseM, 0);
  const water = n(end.waterT, 0);
  if (h.already)
    return { ...base, kind: "collassato", short: "Già collassato", line: "oltre la quota di collasso prima dello scoppio", long: `L'asse è già oltre la quota di collasso del modello (${collapse} m): il Druckkörper cede subito.` };
  if (result.flood.dry && h.afloat)
    return { ...base, kind: "asciutto", short: "Resta a galla", line: "nessuna via d'acqua: resta a galla", long: "Nessuna via d'acqua strutturale: il battello resta in superficie e in assetto." };
  if (result.flood.dry)
    return { ...base, kind: "asciutto", short: "Resta a quota", line: "nessuna via d'acqua: resta a quota", long: "Nessuna via d'acqua strutturale: il battello non imbarca acqua e resta in assetto." };
  if (h.tCollapse !== null) {
    const t = lapse(h.tCollapse);
    if (h.tFounder !== null)
      return { ...base, kind: "implode", short: `Affonda in ${lapse(h.tFounder)}`, line: `affonda dalla superficie dopo ${lapse(h.tFounder)}`, long: `Sorpreso a galla, il battello consuma la riserva di spinta in ${lapse(h.tFounder)} e affonda. Passa la quota di collasso (${collapse} m) dopo ${t}.` };
    return { ...base, kind: "implode", short: `Implode in ${t}`, line: `affonda e supera la quota di collasso dopo ${t}`, long: `Il peso supera ciò che l'aria può recuperare: il battello scende e passa la quota di collasso (${collapse} m) dopo ${t}.` };
  }
  if (h.tSurface !== null) {
    const t = lapse(h.tSurface);
    return { ...base, kind: "emerge", short: `Emerge in ${t}`, line: `emerge dopo ${t}`, long: `L'aria compressa basta: il battello emerge dopo ${t}, appesantito di ${water} t d'acqua.` };
  }
  if (h.tFounder !== null)
    return { ...base, kind: "implode", short: `Affonda in ${lapse(h.tFounder)}`, line: `affonda dalla superficie dopo ${lapse(h.tFounder)}`, long: `Sorpreso a galla, il battello consuma la riserva di spinta in ${lapse(h.tFounder)} e affonda: ${water} t d'acqua a bordo.` };
  if (h.afloat)
    return { ...base, kind: "quota", short: "Resta a galla", line: "imbarca acqua ma resta a galla", long: `Il battello resta in superficie con ${water} t d'acqua a bordo dopo ${lapse(h.span)}: la riserva di spinta non è finita, ma immergersi non può più.` };
  return { ...base, kind: "quota", short: "Resta a quota", line: "resta a quota", long: `${holding(h.crew)} e il battello resta a quota: ${water} t d'acqua dopo ${lapse(h.span)}.` };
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
      `La carica più vicina scoppia a ${n(near.slantPh, 1)} m dal corpo resistente. In queste condizioni la lamiera si rompe entro ${n(near.rSplit, 1)} m e un locale si allaga entro ${n(flood, 1)} m.`,
    );
  } else if (hits > 0) out.push(`Nessuno scoppio in acqua: ${hits === 1 ? "un colpo urta" : `${hits} colpi urtano`} lo scafo senza detonare a pieno.`);
  else out.push("Nessuna carica scoppia vicino al battello: niente onda d'urto, niente bolla.");
  const worst = [...result.compartments].sort((a, b) => b.severity - a.severity)[0];
  if (worst && worst.level !== "nullo") out.push(`Il locale più colpito è «${worst.name}»: ${LEVEL_LABEL[worst.level].toLowerCase()}, indice ${n(worst.severity, 2)} su 1.`);
  return out;
}
