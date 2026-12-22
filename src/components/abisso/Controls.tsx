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
  { label: "14 m al traverso", patch: { weaponId: "mk7-heavy-torpex", pattern: "single", missX: 0, missZ: 14, axisDepth: 70, burstDepth: 70, applyDrift: false } },
  { label: "Sotto la chiglia", patch: { weaponId: "mk7-heavy-torpex", pattern: "single", missX: 0, missZ: 4, axisDepth: 70, burstDepth: 84, applyDrift: false } },
  { label: "Spoletta corta", patch: { weaponId: "mk7-heavy-amatol", pattern: "single", missX: 0, missZ: 0, axisDepth: 80, burstDepth: 40, applyDrift: false } },
  { label: "In asse, fermo", patch: { weaponId: "mk7-heavy-torpex", pattern: "single", missX: 0, missZ: 0, axisDepth: 70, burstDepth: 70, applyDrift: false, armWindow: 8 } },
  { label: "Deriva a 4 nodi", patch: { weaponId: "mk7-amatol", pattern: "single", missX: 0, missZ: 0, axisDepth: 80, burstDepth: 80, speedKn: 4, applyDrift: true } },
  { label: "Hedgehog centrato", patch: { weaponId: "hedgehog", pattern: "hedgehog", missX: 0, missZ: 0, axisDepth: 60, burstDepth: 60, applyDrift: false } },
  { label: "Squid centrato", patch: { weaponId: "squid", pattern: "squid3", missX: 0, missZ: 0, axisDepth: 70, burstDepth: 70, applyDrift: false } },
  { label: "Dall'aereo, a galla", patch: { weaponId: "mk11-torpex", pattern: "stick4", missX: 0, missZ: 0, axisDepth: 2, burstDepth: 7.6, spacing: 23, heading: 30, applyDrift: false } },
  { label: "Dall'aereo, spoletta a 50 piedi", patch: { weaponId: "mk11-torpex", pattern: "stick4", missX: 0, missZ: 0, axisDepth: 2, burstDepth: 15.2, spacing: 23, heading: 30, applyDrift: false } },
  { label: "Lontano", patch: { weaponId: "mk7-heavy-torpex", pattern: "single", missX: 20, missZ: 55, axisDepth: 70, burstDepth: 70, applyDrift: false } },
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
        <legend>Battello</legend>
        <select className="select" aria-label="Classe o unità" value={input.boatId} onChange={(e) => patch({ boatId: e.target.value })}>
          <optgroup label="Classi">
            {ALL_BOATS.filter((b) => !b.historical).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Battelli">
            {ALL_BOATS.filter((b) => b.historical).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {b.klass}
              </option>
            ))}
          </optgroup>
        </select>
        <Segmented<Era>
          label="Allestimento"
          value={input.era}
          onChange={(era) => patch({ era })}
          options={[
            { id: "1941", label: "1941 · cannone", title: "Torre d'inizio guerra e cannone di coperta" },
            { id: "1944", label: "1944 · schnorchel", title: "Torre tarda, più volume colpibile. Lo spessore del Druckkörper non cambia" },
          ]}
        />
      </fieldset>

      <fieldset className="group">
        <legend>Arma</legend>
        <select className="select" aria-label="Ordigno" value={input.weaponId} onChange={(e) => patch({ weaponId: e.target.value })}>
          {[false, true].map((flying) => (
            <optgroup key={String(flying)} label={flying ? "Da un aereo" : "Da una nave"}>
              {WEAPONS.filter((w) => (w.kind === "air") === flying).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.short}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select className="select" aria-label="Schema di lancio" value={input.pattern} onChange={(e) => patch({ pattern: e.target.value as SimInput["pattern"] })}>
          {patternsFor(weapon.kind).map((p) => (
            <option key={p} value={p}>
              {PATTERN_LABEL[p]}
            </option>
          ))}
        </select>
      </fieldset>

      <fieldset className="group">
        <legend>Colpo</legend>
        {air ? (
          <Slider label={input.axisDepth <= floating + 0.5 ? "Quota del battello: a galla" : "Quota del battello"} value={input.axisDepth} min={floating} max={AIR_MAX_M} step={0.5} unit="m" onChange={(axisDepth) => patch({ axisDepth })} />
        ) : (
          <Slider label="Quota del battello" value={input.axisDepth} min={10} max={300} step={1} unit="m" onChange={(axisDepth) => patch({ axisDepth })} />
        )}
        {!contact && <Slider label="Quota di scoppio" value={input.burstDepth} min={5} max={air ? AIR_MAX_M : 320} step={air ? 0.2 : 1} unit="m" onChange={(burstDepth) => patch({ burstDepth })} />}
        <Slider label="Scarto laterale (dritta +)" value={input.missZ} min={-60} max={60} step={1} unit="m" onChange={(missZ) => patch({ missZ })} />
        <Slider label="Scarto longitudinale (prua +)" value={input.missX} min={-60} max={60} step={1} unit="m" onChange={(missX) => patch({ missX })} />
        <details className="adv">
          <summary>{air ? "Fila, rotta e moto" : "Schema, moto e spoletta"}</summary>
          {!contact && input.pattern !== "single" && (
            <Slider label={air ? "Intervallo fra le bombe" : "Passo dello schema"} value={input.spacing} min={air ? 8 : 10} max={70} step={1} unit="m" onChange={(spacing) => patch({ spacing })} />
          )}
          <Slider label={air ? "Rotta dell’aereo (0° da poppa)" : "Orientamento"} value={input.heading} min={-180} max={180} step={5} unit="°" onChange={(heading) => patch({ heading })} />
          <Slider label="Velocità del battello" value={input.speedKn} min={0} max={17} step={0.5} unit="nodi" onChange={(speedKn) => patch({ speedKn })} />
          {!contact && !air && <Slider label="Armamento all’urto" value={input.armWindow} min={0} max={25} step={1} unit="m" onChange={(armWindow) => patch({ armWindow })} />}
          <label className="check">
            <input type="checkbox" checked={input.applyDrift} onChange={(e) => patch({ applyDrift: e.target.checked })} /> Includi la deriva
          </label>
          <p className="note">
            {air ? "Il pilota mira già in avanti: la deriva conta solo nei secondi in acqua. " : ""}In {n(result.sinkTimeS, 0)} s di discesa, a {n(input.speedKn, 1)} nodi, il battello percorre {n(input.speedKn * 0.514444 * result.sinkTimeS, 0)} m verso prua
            rispetto al punto mirato.
          </p>
        </details>
      </fieldset>

      <fieldset className="group">
        <legend>Reazione dell’equipaggio</legend>
        <label className="check">
          <input type="checkbox" checked={input.pumps} onChange={(e) => patch({ pumps: e.target.checked })} /> Pompe di sentina
        </label>
        <label className="check">
          <input type="checkbox" checked={input.drive} onChange={(e) => patch({ drive: e.target.checked })} /> Timoni di profondità e motori
        </label>
        <p className="note">L’aria alle casse si soffia comunque. Spenti, il battello è alla deriva: il confronto è nel report, in «Danni».</p>
      </fieldset>

      <fieldset className="group">
        <legend>Colpi pronti</legend>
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
  const title = `${boatById(input.boatId).name} · ${weaponById(input.weaponId).short} · ${n(input.axisDepth, 0)} m, scarto ${n(input.missZ, 0)} m`;
  return (
    <fieldset className="group">
      <legend>Conserva ed esporta</legend>
      <Export captions={captions}>
        <button type="button" className="ghost" title="Resta su questo PC e si può affiancare al caso corrente" onClick={() => saveCase(title, result.outcomeLabel)}>
          Conserva
        </button>
      </Export>
      <ShareLink key={JSON.stringify(input)} />
      {cases.map((c) => (
        <div className="case" key={c.id} data-on={compareId === c.id}>
          <button type="button" className="case-open" title="Riapri questo caso" onClick={() => loadCase(c.id)}>
            {c.title}
            <small>{c.outcome}</small>
          </button>
          <button type="button" className="case-act" aria-pressed={compareId === c.id} onClick={() => setCompareId(compareId === c.id ? null : c.id)}>
            {compareId === c.id ? "Chiudi confronto" : "Confronta"}
          </button>
          <button
            type="button"
            className="case-act"
            aria-label={`Elimina ${c.title}`}
            title="Elimina"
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
          Immagine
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
            {recording ? `Ferma e salva · ${n(done * 100, 0)}%` : "Video"}
          </button>
        )}
      </div>
      {recording && <p className="note">Fotogramma per fotogramma: tieni questa scheda in primo piano. Il video WebM si salva alla fine.</p>}
      {failed && <p className="note">Il video non è stato creato: questo browser non codifica VP8 o VP9 a questa misura.</p>}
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
        title="Chi lo apre vede questo stesso caso, ricalcolato nel suo browser"
        onClick={() => {
          // Fuori da https gli appunti non ci sono: si mostra l'indirizzo da copiare a mano.
          const copy = navigator.clipboard?.writeText(url) ?? Promise.reject(new Error("appunti non disponibili"));
          copy.then(
            () => setState("copiato"),
            () => setState("a mano"),
          );
        }}
      >
        {state === "copiato" ? "Link copiato" : "Copia link al caso"}
      </button>
      {state === "a mano" && <input className="link-field" readOnly aria-label="Link al caso" value={url} autoFocus onFocus={(e) => e.currentTarget.select()} />}
    </>
  );
}
