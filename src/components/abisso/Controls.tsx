import { L } from "@/i18n/lang";
import { useState, type ReactNode } from "react";
import { Segmented, Slider } from "@/components/abisso/ui";
import { ALL_BOATS, boatById } from "@/data/boats";
import type { Era, SimInput } from "@/data/types";
import { PATTERN_LABEL, patternsFor, weaponById, WEAPONS } from "@/data/weapons";
import { canRecord, exportImage, recordSequence, stopRecording } from "@/render/exporter";
import { n, type SimResult } from "@/sim/model";
import { caseUrl } from "@/state/link";
import { AIR_MAX_M, floatingDepth, useAbisso } from "@/state/store";

const PRESETS: { label: string; patch: Partial<SimInput> }[] = [
  { label: L("14 m al traverso", "14 m abeam"), patch: { weaponId: "mk7-heavy-torpex", pattern: "single", missX: 0, missZ: 14, axisDepth: 70, burstDepth: 70, applyDrift: false } },
  { label: L("Sotto la chiglia", "Under the keel"), patch: { weaponId: "mk7-heavy-torpex", pattern: "single", missX: 0, missZ: 4, axisDepth: 70, burstDepth: 84, applyDrift: false } },
  { label: L("Spoletta corta", "Set too shallow"), patch: { weaponId: "mk7-heavy-amatol", pattern: "single", missX: 0, missZ: 0, axisDepth: 80, burstDepth: 40, applyDrift: false } },
  { label: L("In asse, fermo", "On axis, stopped"), patch: { weaponId: "mk7-heavy-torpex", pattern: "single", missX: 0, missZ: 0, axisDepth: 70, burstDepth: 70, applyDrift: false, armWindow: 8 } },
  { label: L("Deriva a 4 nodi", "Drift at 4 knots"), patch: { weaponId: "mk7-amatol", pattern: "single", missX: 0, missZ: 0, axisDepth: 80, burstDepth: 80, speedKn: 4, applyDrift: true } },
  { label: L("Hedgehog centrato", "Hedgehog on target"), patch: { weaponId: "hedgehog", pattern: "hedgehog", missX: 0, missZ: 0, axisDepth: 60, burstDepth: 60, applyDrift: false } },
  { label: L("Squid centrato", "Squid on target"), patch: { weaponId: "squid", pattern: "squid3", missX: 0, missZ: 0, axisDepth: 70, burstDepth: 70, applyDrift: false } },
  { label: L("Dall'aereo, a galla", "From the air, surfaced"), patch: { weaponId: "mk11-torpex", pattern: "stick4", missX: 0, missZ: 0, axisDepth: 2, burstDepth: 7.6, spacing: 23, heading: 30, applyDrift: false } },
  { label: L("Dall'aereo, spoletta a 50 piedi", "From the air, set to 50 feet"), patch: { weaponId: "mk11-torpex", pattern: "stick4", missX: 0, missZ: 0, axisDepth: 2, burstDepth: 15.2, spacing: 23, heading: 30, applyDrift: false } },
  { label: L("Lontano", "Far off"), patch: { weaponId: "mk7-heavy-torpex", pattern: "single", missX: 20, missZ: 55, axisDepth: 70, burstDepth: 70, applyDrift: false } },
];

const isPreset = (input: SimInput, patch: Partial<SimInput>) => (Object.keys(patch) as (keyof SimInput)[]).every((k) => input[k] === patch[k]);

/** Colonna sinistra: chi, con che cosa, da dove. La vista si regola sopra la scena. */
export function Controls({
  result,
  captions,
  compareId,
  setCompareId,
}: {
  result: SimResult;
  captions: () => string[];
  compareId: string | null;
  setCompareId: (id: string | null) => void;
}) {
  const input = useAbisso((s) => s.input);
  const patch = useAbisso((s) => s.patch);
  const weapon = weaponById(input.weaponId);
  const contact = weapon.kind === "contact";
  const air = weapon.kind === "air";
  const floating = floatingDepth(input.boatId);
  return (
    <>
      <fieldset className="group">
        <legend>{L("Battello", "Boat")}</legend>
        <select className="select" aria-label={L("Classe o unità", "Class or individual boat")} value={input.boatId} onChange={(e) => patch({ boatId: e.target.value })}>
          <optgroup label={L("Classi", "Classes")}>
            {ALL_BOATS.filter((b) => !b.historical).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </optgroup>
          <optgroup label={L("Battelli", "Boats")}>
            {ALL_BOATS.filter((b) => b.historical).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {b.klass}
              </option>
            ))}
          </optgroup>
        </select>
        <Segmented<Era>
          label={L("Allestimento", "Fit")}
          value={input.era}
          onChange={(era) => patch({ era })}
          options={[
            { id: "1941", label: L("1941 · cannone", "1941 · deck gun"), title: L("Torre d'inizio guerra e cannone di coperta", "Early-war tower and deck gun") },
            { id: "1944", label: "1944 · schnorchel", title: L("Torre tarda, più volume colpibile. Lo spessore del Druckkörper non cambia", "Late tower, more volume to hit. The pressure hull plating is unchanged") },
          ]}
        />
      </fieldset>

      <fieldset className="group">
        <legend>{L("Arma", "Weapon")}</legend>
        <select className="select" aria-label={L("Ordigno", "Charge")} value={input.weaponId} onChange={(e) => patch({ weaponId: e.target.value })}>
          {[false, true].map((flying) => (
            <optgroup key={String(flying)} label={flying ? L("Da un aereo", "From an aircraft") : L("Da una nave", "From a ship")}>
              {WEAPONS.filter((w) => (w.kind === "air") === flying).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.short}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select className="select" aria-label={L("Schema di lancio", "Pattern")} value={input.pattern} onChange={(e) => patch({ pattern: e.target.value as SimInput["pattern"] })}>
          {patternsFor(weapon.kind).map((p) => (
            <option key={p} value={p}>
              {PATTERN_LABEL[p]}
            </option>
          ))}
        </select>
      </fieldset>

      <fieldset className="group">
        <legend>{L("Colpo", "Attack")}</legend>
        {air ? (
          <Slider label={input.axisDepth <= floating + 0.5 ? L("Quota del battello: a galla", "Boat depth: surfaced") : L("Quota del battello", "Boat depth")} value={input.axisDepth} min={floating} max={AIR_MAX_M} step={0.5} unit="m" onChange={(axisDepth) => patch({ axisDepth })} />
        ) : (
          <Slider label={L("Quota del battello", "Boat depth")} value={input.axisDepth} min={10} max={300} step={1} unit="m" onChange={(axisDepth) => patch({ axisDepth })} />
        )}
        {!contact && <Slider label={L("Quota di scoppio", "Burst depth")} value={input.burstDepth} min={5} max={air ? AIR_MAX_M : 320} step={air ? 0.2 : 1} unit="m" onChange={(burstDepth) => patch({ burstDepth })} />}
        <Slider label={L("Scarto laterale (dritta +)", "Lateral offset (starboard +)")} value={input.missZ} min={-60} max={60} step={1} unit="m" onChange={(missZ) => patch({ missZ })} />
        <Slider label={L("Scarto longitudinale (prua +)", "Fore-and-aft offset (bow +)")} value={input.missX} min={-60} max={60} step={1} unit="m" onChange={(missX) => patch({ missX })} />
        <details className="adv">
          <summary>{air ? L("Fila, rotta e moto", "Stick, course and motion") : L("Schema, moto e spoletta", "Pattern, motion and pistol")}</summary>
          {!contact && input.pattern !== "single" && (
            <Slider label={air ? L("Intervallo fra le bombe", "Interval between bombs") : L("Passo dello schema", "Pattern spacing")} value={input.spacing} min={air ? 8 : 10} max={70} step={1} unit="m" onChange={(spacing) => patch({ spacing })} />
          )}
          <Slider label={air ? L("Rotta dell’aereo (0° da poppa)", "Aircraft course (0° from astern)") : L("Orientamento", "Orientation")} value={input.heading} min={-180} max={180} step={5} unit="°" onChange={(heading) => patch({ heading })} />
          <Slider label={L("Velocità del battello", "Boat speed")} value={input.speedKn} min={0} max={17} step={0.5} unit={L("nodi", "knots")} onChange={(speedKn) => patch({ speedKn })} />
          {!contact && !air && <Slider label={L("Armamento all’urto", "Arming window on impact")} value={input.armWindow} min={0} max={25} step={1} unit="m" onChange={(armWindow) => patch({ armWindow })} />}
          <label className="check">
            <input type="checkbox" checked={input.applyDrift} onChange={(e) => patch({ applyDrift: e.target.checked })} />{L(" Includi la deriva", " Include drift")}
          </label>
          <p className="note">
            {L(<>{air ? "Il pilota mira già in avanti: la deriva conta solo nei secondi in acqua. " : ""}In {n(result.sinkTimeS, 0)} s di discesa, a {n(input.speedKn, 1)} nodi, il battello percorre {n(input.speedKn * 0.514444 * result.sinkTimeS, 0)} m verso prua
            rispetto al punto mirato.</>, <>{air ? "The pilot already aims ahead: drift only counts during the seconds in the water. " : ""}During the {n(result.sinkTimeS, 0)} s descent, at {n(input.speedKn, 1)} knots, the boat moves {n(input.speedKn * 0.514444 * result.sinkTimeS, 0)} m ahead of the aiming point.</>)}
          </p>
        </details>
      </fieldset>

      <fieldset className="group">
        <legend>{L("Reazione dell’equipaggio", "Crew response")}</legend>
        <label className="check">
          <input type="checkbox" checked={input.pumps} onChange={(e) => patch({ pumps: e.target.checked })} />{L(" Pompe di sentina", " Bilge pumps")}
        </label>
        <label className="check">
          <input type="checkbox" checked={input.drive} onChange={(e) => patch({ drive: e.target.checked })} />{L(" Timoni di profondità e motori", " Hydroplanes and motors")}
        </label>
        <p className="note">{L("L’aria alle casse si soffia comunque. Spenti, il battello è alla deriva: il confronto è nel report, in «Danni».", "Air is blown into the tanks in any case. With both off, the boat drifts: the comparison is in the report, under “Damage”.")}</p>
      </fieldset>

      <fieldset className="group">
        <legend>{L("Colpi pronti", "Ready-made attacks")}</legend>
        <div className="chips tight">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="chip" data-on={isPreset(input, p.patch)} onClick={() => patch(p.patch)}>
              {p.label}
            </button>
          ))}
        </div>
      </fieldset>

      <Cases result={result} captions={captions} compareId={compareId} setCompareId={setCompareId} />
    </>
  );
}

function Cases({
  result,
  captions,
  compareId,
  setCompareId,
}: {
  result: SimResult;
  captions: () => string[];
  compareId: string | null;
  setCompareId: (id: string | null) => void;
}) {
  const input = useAbisso((s) => s.input);
  const cases = useAbisso((s) => s.cases);
  const saveCase = useAbisso((s) => s.saveCase);
  const deleteCase = useAbisso((s) => s.deleteCase);
  const loadCase = useAbisso((s) => s.loadCase);
  const title = L(`${boatById(input.boatId).name} · ${weaponById(input.weaponId).short} · ${n(input.axisDepth, 0)} m, scarto ${n(input.missZ, 0)} m`, `${boatById(input.boatId).name} · ${weaponById(input.weaponId).short} · ${n(input.axisDepth, 0)} m, offset ${n(input.missZ, 0)} m`);
  return (
    <fieldset className="group">
      <legend>{L("Conserva ed esporta", "Save and export")}</legend>
      <Export captions={captions}>
        <button type="button" className="ghost" title={L("Resta su questo PC e si può affiancare al caso corrente", "Stays on this PC and can be set side by side with the current case")} onClick={() => saveCase(title, result.outcomeLabel)}>
          {L("Conserva", "Save")}
        </button>
      </Export>
      <ShareLink key={JSON.stringify(input)} />
      {cases.map((c) => (
        <div className="case" key={c.id} data-on={compareId === c.id}>
          <button type="button" className="case-open" title={L("Riapri questo caso", "Reopen this case")} onClick={() => loadCase(c.id)}>
            {c.title}
            <small>{c.outcome}</small>
          </button>
          <button type="button" className="case-act" aria-pressed={compareId === c.id} onClick={() => setCompareId(compareId === c.id ? null : c.id)}>
            {compareId === c.id ? L("Chiudi confronto", "Close comparison") : L("Confronta", "Compare")}
          </button>
          <button
            type="button"
            className="case-act"
            aria-label={L(`Elimina ${c.title}`, `Delete ${c.title}`)}
            title={L("Elimina", "Delete")}
            onClick={() => {
              if (compareId === c.id) setCompareId(null);
              deleteCase(c.id);
            }}
          >
            ✕
          </button>
        </div>
      ))}
    </fieldset>
  );
}

function Export({ captions, children }: { captions: () => string[]; children: ReactNode }) {
  const [recording, setRecording] = useState(false);
  const [done, setDone] = useState(0);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <div className="export-row">
        {children}
        <button type="button" className="ghost" onClick={() => void exportImage(captions())}>
          {L("Immagine", "Image")}
        </button>
        {canRecord() && (
          <button
            type="button"
            className="ghost"
            data-on={recording}
            onClick={() => {
              if (recording) return stopRecording();
              setRecording(true);
              setDone(0);
              setFailed(false);
              void recordSequence(captions, setDone)
                .then((ok) => setFailed(!ok))
                .finally(() => setRecording(false));
            }}
          >
            {recording ? L(`Ferma e salva · ${n(done * 100, 0)}%`, `Stop and save · ${n(done * 100, 0)}%`) : "Video"}
          </button>
        )}
      </div>
      {recording && <p className="note">{L("Fotogramma per fotogramma: tieni questa scheda in primo piano. Il video WebM si salva alla fine.", "Frame by frame: keep this tab in the foreground. The WebM video is saved at the end.")}</p>}
      {failed && <p className="note">{L("Il video non è stato creato: questo browser non codifica VP8 o VP9 a questa misura.", "The video was not created: this browser cannot encode VP8 or VP9 at this size.")}</p>}
    </>
  );
}

/** Copia l'indirizzo del caso corrente. Si rimonta quando il caso cambia: l'avviso vale solo per quello copiato. */
function ShareLink() {
  const input = useAbisso((s) => s.input);
  const eventId = useAbisso((s) => s.eventId);
  const [state, setState] = useState<"pronto" | "copiato" | "a mano">("pronto");
  const url = caseUrl(input, eventId);
  return (
    <>
      <button
        type="button"
        className="ghost"
        title={L("Chi lo apre vede questo stesso caso, ricalcolato nel suo browser", "Whoever opens it sees this same case, recalculated in their browser")}
        onClick={() => {
          // Fuori da https gli appunti non ci sono: si mostra l'indirizzo da copiare a mano.
          const copy = navigator.clipboard?.writeText(url) ?? Promise.reject(new Error(L("appunti non disponibili", "clipboard not available")));
          copy.then(
            () => setState("copiato"),
            () => setState("a mano"),
          );
        }}
      >
        {state === "copiato" ? L("Link copiato", "Link copied") : L("Copia link al caso", "Copy link to this case")}
      </button>
      {state === "a mano" && <input className="link-field" readOnly aria-label={L("Link al caso", "Link to this case")} value={url} autoFocus onFocus={(e) => e.currentTarget.select()} />}
    </>
  );
}
