import { L } from "@/i18n/lang";
import { useMemo } from "react";
import { Batteries } from "@/components/abisso/Batteries";
import { CompareRead } from "@/components/abisso/CompareRead";
import { ConsequencesRead } from "@/components/abisso/ConsequencesRead";
import { CrewRead } from "@/components/abisso/CrewRead";
import { EventCard } from "@/components/abisso/Events";
import { Interior } from "@/components/abisso/Interior";
import { ColeChart, EffectChart } from "@/components/abisso/report/LazyCharts";
import { BubbleRead, ColeRead, FloodRead, InitialRead } from "@/components/abisso/report/PhysicsReads";
import { OddsRead } from "@/components/abisso/OddsRead";
import { ResponseRead } from "@/components/abisso/ResponseRead";
import { Schematic } from "@/components/abisso/Schematic";
import { Section } from "@/components/abisso/ui";
import { boatById } from "@/data/boats";
import type { HistEvent } from "@/data/events";
import type { SimInput } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { crewLabel } from "@/sim/crew";
import { fateOf, reasonsOf } from "@/sim/fate";
import { LEVEL_LABEL, levelOf, n, referenceRadius, type SimResult } from "@/sim/model";
import { buildTimeline, segmentRate } from "@/sim/timeline";
import { useAbisso, type ReportTab } from "@/state/store";

const TABS: { id: ReportTab; label: string }[] = [
  { id: "esito", label: L("Esito", "Outcome") },
  { id: "danni", label: L("Danni", "Damage") },
  { id: "fisica", label: L("Fisica", "Physics") },
  { id: "fonti", label: L("Fonti", "Sources") },
];

const REPO_DOCS = "https://github.com/Indr1d-C0ld/Abisso/blob/main/docs/";

type Props = {
  input: SimInput;
  result: SimResult;
  event: HistEvent | null;
  other: { title: string; input: SimInput; result: SimResult } | null;
};

/** Colonna destra: la sintesi resta in vista, il dettaglio sta in quattro schede. */
export function Report({ input, result, event, other }: Props) {
  const tab = useAbisso((s) => s.reportTab);
  const setTab = useAbisso((s) => s.setReportTab);
  return (
    <>
      <div className="report-head">
        <Summary input={input} result={result} />
        <div className="tabs" role="tablist" aria-label="Report">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls="report-panel"
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                e.stopPropagation();
                const next = TABS[(i + d + TABS.length) % TABS.length].id;
                setTab(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="report-body" id="report-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} key={tab}>
        {tab === "esito" && <Outcome input={input} result={result} event={event} other={other} />}
        {tab === "danni" && <Damage input={input} result={result} />}
        {tab === "fisica" && <Physics input={input} result={result} />}
        {tab === "fonti" && <Sources input={input} />}
      </div>
    </>
  );
}

function Summary({ input, result }: { input: SimInput; result: SimResult }) {
  const tl = useMemo(() => buildTimeline(input, result), [input, result]);
  const fate = useMemo(() => fateOf(input, result, tl), [input, result, tl]);
  const flooded = result.compartments.filter((c) => c.level === "allagamento" || c.level === "rottura").length;
  const leaking = result.compartments.filter((c) => c.level === "falle").length;
  // Sotto la chiglia o a bolla vicina il raggio cresce: vale quello della carica più vicina.
  const near = result.charges.filter((c) => c.yield === "full").sort((a, b) => a.slantPh - b.slantPh)[0];
  const rupture = near ? near.rSplit : result.rSplitBeam;
  const cells: { k: string; v: string; hint: string; hot?: boolean }[] = [
    { k: L("Distanza", "Distance"), v: result.markerR !== null ? `${n(result.markerR, 1)} m` : "—", hint: L("Dalla carica più vicina al corpo resistente", "From the nearest charge to the pressure hull") },
    { k: L("Rottura entro", "Rupture within"), v: `${n(rupture, 1)} m`, hint: L(`Raggio di rottura per la posizione di questa carica. Al traverso: ${n(result.rSplitBeam, 1)} m, ${n(result.rSplitBeam / 0.3048, 0)} ft`, `Rupture radius for this charge’s position. Abeam: ${n(result.rSplitBeam, 1)} m, ${n(result.rSplitBeam / 0.3048, 0)} ft`) },
    { k: L("Locali allagati", "Flooded compartments"), v: L(`${flooded} su ${result.compartments.length}`, `${flooded} of ${result.compartments.length}`), hint: leaking ? L(`Altri ${leaking} con falle`, `${leaking} more leaking`) : L("Nessun altro con falle", "No others leaking"), hot: flooded > 0 },
    { k: L("Acqua a bordo", "Water on board"), v: `${n(fate.waterT, 0)} t`, hint: L("Alla fine della ricostruzione", "At the end of the reconstruction") },
    { k: L("Assetto", "Trim"), v: fate.peakDeg < 0.5 ? "0°" : `${n(fate.peakDeg, 0)}° ${fate.bowDown ? L("di prua", "by the bow") : L("di poppa", "by the stern")}`, hint: L(`Assetto massimo raggiunto. ${fate.bowDown ? "Appruato: prua bassa" : "Appoppato: poppa bassa"}`, `Maximum trim reached. ${fate.bowDown ? "Down by the bow" : "Down by the stern"}`) },
    { k: L("Sorte", "Fate"), v: fate.short, hint: fate.long, hot: fate.kind === "implode" || fate.kind === "collassato" },
  ];
  return (
    <>
      <p className="report-what">
        {boatById(input.boatId).name} · {weaponById(input.weaponId).short} · {n(input.axisDepth, 0)} m
      </p>
      <p className="verdict" data-o={result.outcome}>
        {result.outcomeLabel}
      </p>
      <dl className="tiles">
        {cells.map((c) => (
          <div key={c.k} title={c.hint} data-hot={c.hot}>
            <dt>{c.k}</dt>
            <dd>{c.v}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Outcome({ input, result, event, other }: Props) {
  const tl = useMemo(() => buildTimeline(input, result), [input, result]);
  return (
    <>
      <div className="flags">
        <span className="flag" data-hot={result.oilSlick}>
          {result.oilSlick ? L("Nafta in superficie", "Oil on the surface") : L("Casse ancora integre", "Tanks still intact")}
        </span>
        <span className="flag" data-hot={result.chlorine}>
          {result.chlorine ? L("Cloro dalle batterie", "Chlorine from the batteries") : result.batteries.left < 0.99 ? L("Batterie scosse", "Batteries shaken") : L("Batterie integre", "Batteries intact")}
        </span>
        <span className="flag" data-hot={result.forcedSurface}>
          {tl.hydro.afloat
            ? result.forcedSurface
              ? L("Non può più immergersi", "Can no longer dive")
              : L("Può tentare di immergersi", "Can try to dive")
            : result.forcedSurface
              ? L("Emersione spesso forzata", "Often forced to surface")
              : L("Può tentare di restare sotto", "Can try to stay down")}
        </span>
        {result.fuzeBeyond && (
          <span className="flag" data-hot="true">
            {L("Oltre la spoletta tabulabile", "Beyond the pistol’s documented range")}
          </span>
        )}
      </div>
      {other && <CompareRead a={{ title: L("Caso corrente", "Current case"), input, result }} b={other} />}
      {event && <EventCard event={event} input={input} />}
      <h3 className="report-h">{L("Perché", "Why")}</h3>
      {reasonsOf(result).map((p) => (
        <p key={p}>{p}</p>
      ))}
      <p>{fateOf(input, result, tl).long}</p>
      <p className="note">{L("Il verdetto è l'indice di danno del modello. La sorte è ciò che ne segue per peso, aria e quota: le due cose si leggono insieme, ma non sono la stessa.", "The verdict is the model’s damage index. The fate is what follows from it through weight, air and depth: the two are read together, but they are not the same thing.")}</p>
      <Section title={L("Geometria dell'attacco", "Attack geometry")} value={L("profilo e pianta", "profile and plan")} open>
        <Schematic input={input} result={result} />
      </Section>
      <Section title={L("Probabilità di colpo", "Hit probability")} value={L("con la mira dell'epoca", "with period aiming")}>
        <OddsRead input={input} result={result} />
      </Section>
      <Section title={L("Il calcolo in parole", "The calculation in words")}>
        <div className="narrative">
          {result.narrative.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </Section>
    </>
  );
}

function Damage({ input, result }: { input: SimInput; result: SimResult }) {
  const selected = useAbisso((s) => s.selected);
  const select = useAbisso((s) => s.select);
  const probe = useAbisso((s) => s.probe);
  const bar = (severity: number, level: string) => (
    <span className="bar" aria-hidden>
      <i data-bad={level === "rottura" || level === "allagamento"} style={{ width: `${Math.min(100, severity * 100)}%` }} />
    </span>
  );
  const worstZone = [...result.zones].sort((a, b) => b.severity - a.severity)[0];
  return (
    <>
      {probe && (
        <p className="note">
          {L(<>Punto ispezionato: {probe.zone}, {LEVEL_LABEL[probe.level].toLowerCase()}, {n(probe.fromBow, 1)} m dalla prua
          {probe.compName ? `, in corrispondenza di ${probe.compName}` : ""}.</>, <>Inspected point: {probe.zone}, {LEVEL_LABEL[probe.level].toLowerCase()}, {n(probe.fromBow, 1)} m from the bow{probe.compName ? `, at ${probe.compName}` : ""}.</>)}
        </p>
      )}
      <h3 className="report-h">{L("Corpo resistente", "Pressure hull")}</h3>
      {result.compartments.map((c) => (
        <button key={c.id} type="button" className="comp" data-on={selected === c.id} onClick={() => select(selected === c.id ? null : c.id)}>
          <strong className="comp-line">
            <i className="swatch" data-l={c.level} /> {c.name}
            <em>{LEVEL_LABEL[c.level]}</em>
          </strong>
          {bar(c.severity, c.level)}
          {selected === c.id && (
            <small>
              {c.note} {c.systems.join(", ")}.
            </small>
          )}
        </button>
      ))}
      <p className="note">{L("Un clic su un locale, qui o sullo scafo, ne mostra il dettaglio.", "Click a compartment, here or on the hull, to see its detail.")}</p>
      <Section title={L("Fasciame esterno", "Outer casing")} value={worstZone ? LEVEL_LABEL[worstZone.level] : undefined}>
        {result.zones.map((z) => (
          <div key={z.id} className="comp">
            <strong className="comp-line">
              <i className="swatch" data-l={z.level} /> {z.name}
              <em>{LEVEL_LABEL[z.level]}</em>
            </strong>
            {bar(z.severity, levelOf(z.severity))}
          </div>
        ))}
      </Section>
      <Section title={L("Batterie", "Batteries")} value={L(`${n(result.batteries.left * 100, 0)}% rimasto`, `${n(result.batteries.left * 100, 0)}% left`)}>
        <Batteries report={result.batteries} />
      </Section>
      <Section title={L("Allagamento nel tempo", "Flooding over time")} value={result.flood.dry ? L("asciutto", "dry") : L(`${n(result.flood.tonnes, 0)} t se pieni`, `${n(result.flood.tonnes, 0)} t if full`)}>
        <FloodRead flood={result.flood} />
      </Section>
      {!result.flood.dry && (
        <Section title={L("Pompe, timoni e motori", "Pumps, planes and motors")} value={input.pumps && input.drive ? L("l’equipaggio al lavoro", "the crew at work") : crewLabel(input).toLowerCase()}>
          <CrewRead input={input} result={result} />
        </Section>
      )}
      <Section title={L("Conseguenze", "Consequences")} value={L("peso, assetto, paratie", "weight, trim, bulkheads")}>
        <ConsequencesRead input={input} result={result} />
      </Section>
      <Section title={L("Struttura interna", "Interior structure")} value={L("sezione e note", "section and notes")}>
        <Interior input={input} result={result} selected={selected} onSelect={select} />
      </Section>
    </>
  );
}

function Physics({ input, result }: { input: SimInput; result: SimResult }) {
  const tl = useMemo(() => buildTimeline(input, result), [input, result]);
  // Rallentamento vero della fase dell'onda, quello della barra del tempo.
  const wave = tl.segments.find((s) => s.id === "onda");
  const slow = wave ? 1 / segmentRate(wave) : 1;
  const pass = result.wave.passes[0];
  const near = result.charges.filter((c) => c.yield === "full").sort((a, b) => a.slantPh - b.slantPh)[0];
  const count = (k: string) => result.charges.filter((c) => c.yield === k).length;
  return (
    <>
      <Section title={L("Onda d'urto", "Shock wave")} value={pass ? `${n(pass.peakMPa, 1)} MPa` : L("nessuna", "none")} open>
        <div className="paper">
          {!pass ? (
            <p>{L("Nessuno scoppio in acqua. Senza bolla non c’è fronte: un urto meccanico o un colpo a vuoto non propagano questa onda.", "No underwater burst. Without a bubble there is no front: a mechanical impact or a miss does not send out this wave.")}</p>
          ) : (
            <>
              <p>
                {L(<>Fronte a {n(result.wave.c, 0)} m/s. A schermo è rallentato di circa {n(slow, 0)} volte, altrimenti i {n(pass.travelMs, 1)} ms fino al
                cilindro non si vedono. Sotto il metro Cole è solo un ordine di grandezza.</>, <>Front at {n(result.wave.c, 0)} m/s. On screen it is slowed about {n(slow, 0)} times, otherwise the {n(pass.travelMs, 1)} ms to the cylinder would be invisible. Below one metre Cole is only an order of magnitude.</>)}
              </p>
              {result.wave.passes.slice(0, 4).map((p) => (
                <p key={p.id}>
                  {L(<>{p.id}: {n(p.slantM, 1)} m dal Druckkörper, arrivo in {n(p.travelMs, 2)} ms, picco {n(p.peakMPa, 1)} MPa, coda {n(p.thetaMs, 2)} ms.
                  Sulla parete rigida, circa {n(p.wallMPa, 1)} MPa.</>, <>{p.id}: {n(p.slantM, 1)} m from the pressure hull, arrives in {n(p.travelMs, 2)} ms, peak {n(p.peakMPa, 1)} MPa, decay {n(p.thetaMs, 2)} ms. On the rigid wall, about {n(p.wallMPa, 1)} MPa.</>)}
                </p>
              ))}
              <p className="note">{L("Il raddoppio è il limite acustico di una parete rigida, non la diffrazione su torre e casse.", "The doubling is the acoustic limit for a rigid wall, not diffraction around tower and tanks.")}</p>
              <InitialRead result={result} />
            </>
          )}
        </div>
      </Section>
      <Section title={L("Pressione ed effetto con la distanza", "Pressure and effect with distance")} value="Cole 1948">
        <div className="paper">
          <ColeChart result={result} />
          <EffectChart result={result} />
          <p className="note">
            {L("In alto la pressione di Cole per questa carica. In basso l’effetto sul Druckkörper alla scala di questo scafo e di questa quota. La riga verticale è il raggio di rottura al traverso", "Top: Cole pressure for this charge. Bottom: the effect on the pressure hull, scaled to this boat and this depth. The vertical line is the rupture radius abeam")}
            {result.markerR != null ? L(`, e sul primo grafico la distanza reale della carica più vicina (${n(result.markerR, 1)} m)`, `, and on the first chart the actual distance of the nearest charge (${n(result.markerR, 1)} m)`) : ""}.
          </p>
          <ColeRead weq={result.weq} r={result.markerR ?? result.rSplitBeam} hasHit={result.markerR != null} />
        </div>
      </Section>
      <Section title={L("Bolla di gas", "Gas bubble")} value={near ? `${n(near.bubbleR, 1)} m, ${n(near.periodS, 2)} s` : L("nessuna", "none")}>
        <BubbleRead charges={result.charges} weq={result.weq} />
      </Section>
      <Section title={L("Getto, frusta, lamiera, superficie", "Jet, whipping, plating, surface")} value={L("lettura, non verdetto", "a reading, not a verdict")}>
        <ResponseRead input={input} result={result} />
      </Section>
      <Section title={L("Fattori del verdetto", "Factors behind the verdict")} value={`${n(result.rSplitBeam, 1)} m`}>
        <table className="factors">
          <tbody>
            {result.factors.map((f) => (
              <tr key={f.k}>
                <th>{f.k}</th>
                <td>{f.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <Section title={L("Singole cariche", "Individual charges")} value={L(`${count("full")} scoppi su ${result.charges.length}`, `${count("full")} bursts out of ${result.charges.length}`)}>
        <ol className="charges">
          {result.charges.map((c) => (
            <li key={c.id}>
              {c.id} · {c.yield === "full" ? L("scoppio", "burst") : c.yield === "mechanical" ? L("urto", "impact") : L("a vuoto", "miss")} · {n(c.depthM, 0)} m · {n(c.slantPh, 1)}{L(" m dal Druckkörper. ", " m from the pressure hull. ")}{c.reason}
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}

function Sources({ input }: { input: SimInput }) {
  const boat = boatById(input.boatId);
  const weapon = weaponById(input.weaponId);
  const setTab = useAbisso((s) => s.setTab);
  const list = (items: string[]) => (
    <ul>
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
  return (
    <div className="sources">
      <h3 className="report-h">{boat.name}</h3>
      <p>{boat.plateNote}</p>
      <p>{boat.depthNote}</p>
      {list(boat.sources)}
      <h3 className="report-h">{weapon.name}</h3>
      <p>
        {weapon.service}. {weapon.summary}
      </p>
      {weapon.eraRadiusLabel && (
        <p>
          {L(<>Fonte d’epoca: {weapon.eraRadiusLabel}. Il modello, sul VIIC a 75 m e al traverso, dà {n(referenceRadius(weapon), 1)} m.</>, <>Period source: {weapon.eraRadiusLabel}. The model, on a VIIC at 75 m and abeam, gives {n(referenceRadius(weapon), 1)} m.</>)}
        </p>
      )}
      {list([...weapon.notes, ...weapon.sources])}
      <h3 className="report-h">{L("Il modello", "The model")}</h3>
      <p>{L("Ogni formula ha la sua fonte e il suo stato: verificata, ricostruita o non trovata.", "Every formula has its source and its status: verified, reconstructed or not found. The source notes are in Italian.")}</p>
      <ul>
        <li>
          <a href={`${REPO_DOCS}FONTI-RISPOSTA.md`} target="_blank" rel="noreferrer">
            {L("Bolla, getto, frusta e superficie", "Bubble, jet, whipping and surface")}
          </a>
        </li>
        <li>
          <a href={`${REPO_DOCS}FONTI-LAMIERA.md`} target="_blank" rel="noreferrer">
            {L("Lamiera, ordinate, spessori e paratie", "Plating, frames, thicknesses and bulkheads")}
          </a>
        </li>
        <li>
          <a href={`${REPO_DOCS}FONTI-CONSEGUENZE.md`} target="_blank" rel="noreferrer">
            {L("Acqua, assetto, cloro, nafta e implosione", "Water, trim, chlorine, oil and implosion")}
          </a>
        </li>
        <li>
          <a href={`${REPO_DOCS}FONTI-PROBABILITA.md`} target="_blank" rel="noreferrer">
            {L("Errori di mira e probabilità di colpo", "Aiming errors and hit probability")}
          </a>
        </li>
      </ul>
      <button type="button" className="ghost" onClick={() => setTab("metodo")}>
        {L("Come è fatto il numero", "How the number is made")}
      </button>
      <p className="note">{L("Modello di studio da letteratura aperta. Non è uno strumento operativo e non descrive battelli successivi al 1945.", "A study model built from open literature. It is not an operational tool and does not describe boats later than 1945.")}</p>
    </div>
  );
}
