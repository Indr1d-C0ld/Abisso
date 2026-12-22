import { L } from "@/i18n/lang";
import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { n, type SimResult } from "@/sim/model";
import { fateOf } from "@/sim/fate";
import { buildTimeline } from "@/sim/timeline";

/** Confronto di due casi (Fase 5): le stesse grandezze, una colonna per caso. */
export function CompareRead({ a, b }: { a: { title: string; input: SimInput; result: SimResult }; b: { title: string; input: SimInput; result: SimResult } }) {
  const col = (c: typeof a) => {
    const boat = boatById(c.input.boatId);
    const weapon = weaponById(c.input.weaponId);
    const near = [...c.result.charges].filter((x) => x.yield !== "none").sort((x, y) => x.slantPh - y.slantPh)[0];
    const f = fateOf(c.input, c.result, buildTimeline(c.input, c.result));
    const open = c.result.compartments.filter((x) => x.level === "allagamento" || x.level === "rottura").length;
    return [
      boat.name,
      weapon.short,
      `${n(c.input.axisDepth, 0)} m`,
      near ? `${n(near.slantPh, 1)} m` : L("nessuno scoppio", "no burst"),
      `${n(c.result.rSplitBeam, 1)} m`,
      c.result.outcomeLabel,
      L(`${open} di ${c.result.compartments.length}`, `${open} of ${c.result.compartments.length}`),
      `${n(f.waterT, 0)} t`,
      `${n(f.peakDeg, 0)}°`,
      f.short,
    ];
  };
  const rows = [L("Battello", "Boat"), L("Arma", "Weapon"), L("Quota dell'asse", "Axis depth"), L("Carica più vicina al corpo resistente", "Charge nearest the pressure hull"), L("Raggio di rottura al traverso", "Rupture radius abeam"), L("Esito", "Outcome"), L("Locali allagati o rotti", "Compartments flooded or ruptured"), L("Acqua imbarcata", "Water shipped"), L("Assetto massimo", "Maximum trim"), L("Sorte", "Fate")];
  const ca = col(a);
  const cb = col(b);
  return (
    <div className="paper">
      <h3>{L("Confronto", "Comparison")}</h3>
      <table className="compare">
        <thead>
          <tr>
            <th />
            <th>{a.title}</th>
            <th>{b.title}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r} data-diff={ca[i] !== cb[i]}>
              <th>{r}</th>
              <td>{ca[i]}</td>
              <td>{cb[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note" style={{ color: "inherit" }}>
        {L("Le due viste condividono camera e barra del tempo. Le fasi hanno la stessa durata a schermo ma tempi reali diversi: ogni caso segue la propria ricostruzione. Le righe che differiscono sono evidenziate.", "The two views share the camera and the timeline. Phases last the same time on screen but different real times: each case follows its own reconstruction. Rows that differ are highlighted.")}
      </p>
    </div>
  );
}
