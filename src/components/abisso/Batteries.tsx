import { L } from "@/i18n/lang";
import type { BatteryReport, BatteryState } from "@/data/batteries";
import { n } from "@/sim/model";

const STATE: Record<BatteryState, string> = {
  integro: L("Integro", "Intact"),
  scossa: L("Scossa sui vasetti", "Cells shaken"),
  cloro: L("Acqua sulle celle", "Water on the cells"),
  perso: L("Gruppo perso", "Bank lost"),
};

export function Batteries({ report }: { report: BatteryReport }) {
  return (
    <div className="batteries">
      <h3 className="meta">{L("Batterie", "Batteries")}</h3>
      <p>
        {L(<>{report.groups.charAt(0).toUpperCase() + report.groups.slice(1)}. Di catalogo, a 20 ore: {report.catalog}. Capacità rimasta dopo il
        colpo, per convenzione: {n(report.left * 100, 0)}%.</>, <>{report.groups.charAt(0).toUpperCase() + report.groups.slice(1)}. Catalogue rating, over 20 hours: {report.catalog}. Capacity left after the attack, by convention: {n(report.left * 100, 0)}%.</>)}
      </p>
      <span className="bar" aria-hidden>
        <i data-bad={report.chlorine || report.left < 0.5} style={{ width: `${report.left * 100}%` }} />
      </span>
      <p>{report.place}</p>
      {report.banks.map((b) => (
        <div key={b.id} className="comp" data-on={b.state === "cloro" || b.state === "perso"}>
          <strong>
            {b.name} · {STATE[b.state]}
          </strong>
          <small>{b.sentence}</small>
        </div>
      ))}
      <p>{report.summary}</p>
      <p className="note">
        {L("Numero di celle e amperora: produzione AFA 1935–1945, come tabulata da uboat.net. La metà lasciata a un gruppo solo scosso non è un conteggio di vasetti rotti.", "Number of cells and ampere-hours: AFA production 1935–1945, as tabulated by uboat.net. The half left to a bank that was only shaken is not a count of broken cells.")}
      </p>
    </div>
  );
}
