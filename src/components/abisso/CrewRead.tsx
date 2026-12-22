import { useMemo } from "react";
import { DepthChart } from "@/components/abisso/report/LazyCharts";
import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { crewLabel, FULL_AHEAD_S, KN, MOTOR_KW, otherCrew, planeLiftT, PLANES, PUMPS, pumpM3s, REACT_S } from "@/sim/crew";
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
    ["Esito", (c) => c.fate.short],
    ["Quota massima", (c) => `${n(deepest(c.tl), 0)} m`],
    ["Assetto massimo", (c) => (c.fate.peakDeg < 0.5 ? "0°" : `${n(c.fate.peakDeg, 0)}° ${c.fate.bowDown ? "appruato" : "appoppato"}`)],
    ["Acqua a bordo", (c) => `${n(c.fate.waterT, 0)} t`],
    ["Acqua pompata", (c) => `${n(end(c.tl).pumpedT, 0)} t`],
  ];
  const pump = pumpM3s(fam, input.axisDepth) * 3600;
  const leak = (cm2: number) => inflowM3s(cm2 / 1e4, 1e9, 0, input.axisDepth) * 3600;
  const cruise = Math.min(boat.speedSub, input.speedKn);
  const planes = PLANES[fam];
  const lost = mine.hydro.losses;
  const afloat = mine.hydro.afloat;
  return (
    <div className="paper">
      <h3>L’equipaggio reagisce</h3>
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
        <strong>Pompe.</strong> A {n(input.axisDepth, 0)} m quelle di centrale espellono al più {n(pump, 0)} m³/h. Una falla da 8 cm² ne fa
        entrare {n(leak(8), 0)}, uno squarcio da 80 cm² {n(leak(80), 0)}: a questa quota le pompe pareggiano un foro di {n((8 * pump) / leak(8), 0)} cm²
        in tutto. Più si scende, meno rendono. Portata: {PUMPS[fam].source}
        {PUMPS[fam].verified ? "" : " (stima)"}.
      </p>
      {!afloat && (
        <p>
          <strong>Timoni e motori.</strong> I timoni spingono solo se il battello cammina: a {n(cruise, 1)} nodi le due coppie valgono
          insieme {n(planeLiftT(fam, cruise * KN), 1)} t, a tutta forza ({n(boat.speedSub, 1)} nodi) {n(planeLiftT(fam, boat.speedSub * KN), 0)} t. Per questo, quando il
          battello si appesantisce, si mette tutta forza: regge al più {n(FULL_AHEAD_S / 60, 0)} minuti di batteria. Superfici e angoli:{" "}
          {planes.source}
          {planes.verified ? "" : " (stima)"}; motori: {MOTOR_KW[fam].source}
          {MOTOR_KW[fam].verified ? "" : " (non verificato)"}.
        </p>
      )}
      {(input.pumps || input.drive) && (
        <p>
          <strong>Fuori uso.</strong>{" "}
          {lost.length
            ? `${lost.map((l) => `${l.what} (${l.why}, ${l.t < 1 ? "subito" : `dopo ${lapse(l.t)}`})`).join("; ")}.`
            : "Niente: pompe, timoni e motori restano utilizzabili fino alla fine."}
          {result.batteries.left < 0.01 && !lost.some((l) => l.what === "corrente") &&
            " Il verdetto dà le batterie per perse perché i loro locali finirebbero allagati: qui la ricostruzione si chiude prima che l’acqua le sommerga."}
        </p>
      )}
      <p className="note" style={{ color: "inherit" }}>
        L’equipaggio comincia {n(REACT_S, 0)} s dopo lo scoppio e soffia dopo 25 s: tempi, soglie e condotta sono ipotesi, ispirate alle regole
        d’immersione tedesche. Il verdetto sui danni non cambia: cambia ciò che ne segue. Dettagli in docs/FONTI-POMPE-TIMONI.md.
      </p>
    </div>
  );
}
