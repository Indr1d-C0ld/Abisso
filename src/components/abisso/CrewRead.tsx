import { L } from "@/i18n/lang";
import { useMemo } from "react";
import { DepthChart } from "@/components/abisso/report/LazyCharts";
import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { crewLabel, FULL_AHEAD_S, KN, LOSS_LABEL, MOTOR_KW, otherCrew, planeLiftT, PLANES, PUMPS, pumpM3s, REACT_S } from "@/sim/crew";
import { fateOf, lapse } from "@/sim/fate";
import { inflowM3s, n, type SimResult } from "@/sim/model";
import { buildTimeline, type Timeline } from "@/sim/timeline";

const deepest = (tl: Timeline) => Math.max(...tl.hydro.samples.map((s) => s.depth));

/** Pompe, timoni e motori: che cosa fanno in questo caso, e che cosa cambia senza. */
export function CrewRead({ input, result }: { input: SimInput; result: SimResult }) {
  const boat = boatById(input.boatId);
  const fam = boat.family;
  const other = useMemo(() => otherCrew(input), [input]);
  const mine = useMemo(() => buildTimeline(input, result), [input, result]);
  const theirs = useMemo(() => buildTimeline(other, result), [other, result]);
  const cols = [
    { label: crewLabel(input), tl: mine, fate: fateOf(input, result, mine) },
    { label: crewLabel(other), tl: theirs, fate: fateOf(other, result, theirs) },
  ];
  const end = (tl: Timeline) => tl.hydro.samples[tl.hydro.samples.length - 1];
  const rows: [string, (c: (typeof cols)[number]) => string][] = [
    [L("Esito", "Outcome"), (c) => c.fate.short],
    [L("Quota massima", "Greatest depth"), (c) => `${n(deepest(c.tl), 0)} m`],
    [L("Assetto massimo", "Maximum trim"), (c) => (c.fate.peakDeg < 0.5 ? "0°" : `${n(c.fate.peakDeg, 0)}° ${c.fate.bowDown ? L("appruato", "by the bow") : L("appoppato", "by the stern")}`)],
    [L("Acqua a bordo", "Water on board"), (c) => `${n(c.fate.waterT, 0)} t`],
    [L("Acqua pompata", "Water pumped"), (c) => `${n(end(c.tl).pumpedT, 0)} t`],
  ];
  const pump = pumpM3s(fam, input.axisDepth) * 3600;
  const leak = (cm2: number) => inflowM3s(cm2 / 1e4, 1e9, 0, input.axisDepth) * 3600;
  const cruise = Math.min(boat.speedSub, input.speedKn);
  const planes = PLANES[fam];
  const lost = mine.hydro.losses;
  const afloat = mine.hydro.afloat;
  return (
    <div className="paper">
      <h3>{L("L’equipaggio reagisce", "The crew responds")}</h3>
      {!afloat && <DepthChart mine={mine.hydro} theirs={theirs.hydro} labels={[cols[0].label, cols[1].label]} />}
      <table className="factors crew">
        <thead>
          <tr>
            <th />
            {cols.map((c) => (
              <th key={c.label}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, f]) => (
            <tr key={k}>
              <th>{k}</th>
              {cols.map((c) => (
                <td key={c.label}>{f(c)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {L(<><strong>Pompe.</strong> A {n(input.axisDepth, 0)} m quelle di centrale espellono al più {n(pump, 0)} m³/h. Una falla da 8 cm² ne fa
        entrare {n(leak(8), 0)}, uno squarcio da 80 cm² {n(leak(80), 0)}: a questa quota le pompe pareggiano un foro di {n((8 * pump) / leak(8), 0)} cm²
        in tutto. Più si scende, meno rendono. Portata: {PUMPS[fam].source}
        {PUMPS[fam].verified ? "" : " (stima)"}.</>, <><strong>Pumps.</strong> At {n(input.axisDepth, 0)} m the control-room pumps discharge at most {n(pump, 0)} m³/h. An 8 cm² leak lets in {n(leak(8), 0)}, an 80 cm² tear {n(leak(80), 0)}: at this depth the pumps balance a hole of {n((8 * pump) / leak(8), 0)} cm² in all. The deeper the boat, the less they deliver. Capacity: {PUMPS[fam].source}{PUMPS[fam].verified ? "" : " (estimate)"}.</>)}
      </p>
      {!afloat && (
        <p>
          {L(<><strong>Timoni e motori.</strong> I timoni spingono solo se il battello cammina: a {n(cruise, 1)} nodi le due coppie valgono
          insieme {n(planeLiftT(fam, cruise * KN), 1)} t, a tutta forza ({n(boat.speedSub, 1)} nodi) {n(planeLiftT(fam, boat.speedSub * KN), 0)} t. Per questo, quando il
          battello si appesantisce, si mette tutta forza: regge al più {n(FULL_AHEAD_S / 60, 0)} minuti di batteria. Superfici e angoli:{" "}
          {planes.source}
          {planes.verified ? "" : " (stima)"}; motori: {MOTOR_KW[fam].source}
          {MOTOR_KW[fam].verified ? "" : " (non verificato)"}.</>, <><strong>Planes and motors.</strong> The hydroplanes only push if the boat is moving: at {n(cruise, 1)} knots the two pairs together are worth {n(planeLiftT(fam, cruise * KN), 1)} t, at full speed ({n(boat.speedSub, 1)} knots) {n(planeLiftT(fam, boat.speedSub * KN), 0)} t. That is why a boat growing heavy goes to full ahead: the battery lasts {n(FULL_AHEAD_S / 60, 0)} minutes at most. Areas and angles: {planes.source}{planes.verified ? "" : " (estimate)"}; motors: {MOTOR_KW[fam].source}{MOTOR_KW[fam].verified ? "" : " (not verified)"}.</>)}
        </p>
      )}
      {(input.pumps || input.drive) && (
        <p>
          <strong>{L("Fuori uso.", "Out of action.")}</strong>{" "}
          {lost.length
            ? `${lost.map((l) => `${LOSS_LABEL[l.what]} (${l.why}, ${l.t < 1 ? L("subito", "at once") : L(`dopo ${lapse(l.t)}`, `after ${lapse(l.t)}`)})`).join("; ")}.`
            : L("Niente: pompe, timoni e motori restano utilizzabili fino alla fine.", "Nothing: pumps, planes and motors stay usable to the end.")}
          {result.batteries.left < 0.01 && !lost.some((l) => l.what === "corrente") &&
            L(" Il verdetto dà le batterie per perse perché i loro locali finirebbero allagati: qui la ricostruzione si chiude prima che l’acqua le sommerga.", " The verdict counts the batteries as lost because their compartments would end up flooded: here the reconstruction closes before the water covers them.")}
        </p>
      )}
      <p className="note" style={{ color: "inherit" }}>
        {L(<>L’equipaggio comincia {n(REACT_S, 0)} s dopo lo scoppio e soffia dopo 25 s: tempi, soglie e condotta sono ipotesi, ispirate alle regole
        d’immersione tedesche. Il verdetto sui danni non cambia: cambia ciò che ne segue. Dettagli in docs/FONTI-POMPE-TIMONI.md.</>, <>The crew starts {n(REACT_S, 0)} s after the burst and blows tanks after 25 s: times, thresholds and conduct are assumptions, inspired by the German diving regulations. The damage verdict does not change: what follows does. Details in docs/FONTI-POMPE-TIMONI.md (in Italian).</>)}
      </p>
    </div>
  );
}
