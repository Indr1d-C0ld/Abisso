import { L } from "@/i18n/lang";
import { boatById } from "@/data/boats";
import { compartmentNote, FAMILY_STRUCTURE } from "@/data/interior";
import type { SimInput } from "@/data/types";
import { LEVEL_LABEL, n, type SimResult } from "@/sim/model";

export function Interior({
  input,
  result,
  selected,
  onSelect,
}: {
  input: SimInput;
  result: SimResult;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const boat = boatById(input.boatId);
  const structure = FAMILY_STRUCTURE[boat.family];
  const focus = result.compartments.find((c) => c.id === selected) ?? result.compartments.slice().sort((a, b) => b.severity - a.severity)[0];
  const w = 680;
  const h = 168;
  const pad = 16;
  const half = boat.phLength / 2;
  const X = (x: number) => pad + ((x + half) / boat.phLength) * (w - pad * 2);
  const r = 46;
  const cy = 78;

  return (
    <div className="interior">
      <p className="meta">{L("Struttura interna", "Interior structure")}</p>
      <h3>
        {structure.title}
      </h3>
      {structure.body.map((p) => (
        <p key={p}>{p}</p>
      ))}
      <table className="factors">
        <tbody>
          <tr>
            <th>{L("Druckkörper", "Pressure hull")}</th>
            <td>
              {boat.phKnown ? "" : L("circa ", "about ")}
              {n(boat.phLength, 1)} × ⌀ {n(boat.phDiameter, 2)} m
            </td>
          </tr>
          <tr>
            <th>{L("Lamiera", "Plating")}</th>
            <td>{n(boat.plateMm, 1)} mm</td>
          </tr>
          <tr>
            <th>{L("Fuori, non stagno", "Outside, not watertight")}</th>
            <td>
              {L("baglio ", "beam ")}{n(boat.beam, 2)} m
            </td>
          </tr>
        </tbody>
      </table>
      <svg className="section-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={L("Sezione longitudinale del corpo resistente, da poppa a prua", "Longitudinal section of the pressure hull, stern to bow")}>
        <rect width={w} height={h} fill="#e7dcc6" />
        {result.compartments.map((c) => (
          <rect
            key={c.id}
            x={X(c.x0)}
            y={cy - r}
            width={Math.max(2, X(c.x1) - X(c.x0))}
            height={r * 2}
            data-level={c.level}
            data-on={focus?.id === c.id}
            onClick={() => onSelect(c.id)}
          />
        ))}
        <rect x={X(-half)} y={cy - r} width={w - pad * 2} height={r * 2} fill="none" stroke="#1c1914" strokeWidth="1.6" />
        <text x={pad} y={22} fill="#1c1914" fontSize="12">
          {L("poppa", "stern")}
        </text>
        <text x={w - pad} y={22} fill="#1c1914" fontSize="12" textAnchor="end">
          {L("prua", "bow")}
        </text>
        <text x={pad} y={h - 8} fill="#1c1914" fontSize="11">
          {boat.phKnown ? "" : L("lunghezza stimata · ", "estimated length · ")}
          {n(boat.phLength, 1)}{L(" m di corpo resistente", " m of pressure hull")}
        </text>
      </svg>
      <p className="note">{L("Il colore è il danno sul Druckkörper, non sul fasciame. Tocca un tratto o un locale nell’elenco.", "The colour is the damage to the pressure hull, not to the casing. Click a section or a compartment in the list.")}</p>
      {focus && (
        <div className="focus">
          <strong>
            {focus.name} · {LEVEL_LABEL[focus.level]}
          </strong>
          <p>
            {L(<>Da {n(focus.x0 + half, 1)} a {n(focus.x1 + half, 1)} m dalla paratia poppiera del corpo resistente (
            {n(focus.x1 - focus.x0, 1)} m). Indice {n(focus.severity, 2)}.</>, <>From {n(focus.x0 + half, 1)} to {n(focus.x1 + half, 1)} m from the after bulkhead of the pressure hull ({n(focus.x1 - focus.x0, 1)} m). Index {n(focus.severity, 2)}.</>)}
          </p>
          <p>{compartmentNote(boat.family, focus.id)}</p>
          <p>{focus.note}</p>
          <p>{L("Dentro: ", "Inside: ")}{focus.systems.join(", ")}.</p>
        </div>
      )}
      <p className="note">
        {L(<>Schema di paratie per la famiglia {boat.family}, non il piano di {boat.name}. {boat.plateNote}</>, <>Bulkhead scheme for the {boat.family} family, not the plan of {boat.name}. {boat.plateNote}</>)}
      </p>
    </div>
  );
}
