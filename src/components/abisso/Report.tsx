import { useMemo } from "react";
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Batteries } from "@/components/abisso/Batteries";
import { CompareRead } from "@/components/abisso/CompareRead";
import { ConsequencesRead } from "@/components/abisso/ConsequencesRead";
import { EventCard } from "@/components/abisso/Events";
import { Interior } from "@/components/abisso/Interior";
import { BubbleRead, ColeRead, FloodRead, InitialRead } from "@/components/abisso/report/PhysicsReads";
import { OddsRead } from "@/components/abisso/OddsRead";
import { ResponseRead } from "@/components/abisso/ResponseRead";
import { Schematic } from "@/components/abisso/Schematic";
import { Section } from "@/components/abisso/ui";
import { boatById } from "@/data/boats";
import type { HistEvent } from "@/data/events";
import type { SimInput } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { fateOf, reasonsOf } from "@/sim/fate";
import { LEVEL_LABEL, levelOf, n, referenceRadius, type SimResult } from "@/sim/model";
import { buildTimeline, segmentRate } from "@/sim/timeline";
import { useAbisso, type ReportTab } from "@/state/store";

const TABS: { id: ReportTab; label: string }[] = [
  { id: "esito", label: "Esito" },
  { id: "danni", label: "Danni" },
  { id: "fisica", label: "Fisica" },
  { id: "fonti", label: "Fonti" },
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
    { k: "Distanza", v: result.markerR !== null ? `${n(result.markerR, 1)} m` : "—", hint: "Dalla carica più vicina al corpo resistente" },
    { k: "Rottura entro", v: `${n(rupture, 1)} m`, hint: `Raggio di rottura per la posizione di questa carica. Al traverso: ${n(result.rSplitBeam, 1)} m, ${n(result.rSplitBeam / 0.3048, 0)} ft` },
    { k: "Locali allagati", v: `${flooded} su ${result.compartments.length}`, hint: leaking ? `Altri ${leaking} con falle` : "Nessun altro con falle", hot: flooded > 0 },
    { k: "Acqua a bordo", v: `${n(fate.waterT, 0)} t`, hint: "Alla fine della ricostruzione" },
    { k: "Assetto", v: fate.peakDeg < 0.5 ? "0°" : `${n(fate.peakDeg, 0)}° ${fate.bowDown ? "di prua" : "di poppa"}`, hint: `Assetto massimo raggiunto. ${fate.bowDown ? "Appruato: prua bassa" : "Appoppato: poppa bassa"}` },
    { k: "Sorte", v: fate.short, hint: fate.long, hot: fate.kind === "implode" || fate.kind === "collassato" },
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
          {result.oilSlick ? "Nafta in superficie" : "Casse ancora integre"}
        </span>
        <span className="flag" data-hot={result.chlorine}>
          {result.chlorine ? "Cloro dalle batterie" : result.batteries.left < 0.99 ? "Batterie scosse" : "Batterie integre"}
        </span>
        <span className="flag" data-hot={result.forcedSurface}>
          {result.forcedSurface ? "Emersione spesso forzata" : "Può tentare di restare sotto"}
        </span>
        {result.fuzeBeyond && (
          <span className="flag" data-hot="true">
            Oltre la spoletta tabulabile
          </span>
        )}
      </div>
      {other && <CompareRead a={{ title: "Caso corrente", input, result }} b={other} />}
      {event && <EventCard event={event} input={input} />}
      <h3 className="report-h">Perché</h3>
      {reasonsOf(result).map((p) => (
        <p key={p}>{p}</p>
      ))}
      <p>{fateOf(input, result, tl).long}</p>
      <p className="note">Il verdetto è l'indice di danno del modello. La sorte è ciò che ne segue per peso, aria e quota: le due cose si leggono insieme, ma non sono la stessa.</p>
      <Section title="Geometria dell'attacco" value="profilo e pianta" open>
        <Schematic input={input} result={result} />
      </Section>
      <Section title="Probabilità di colpo" value="con la mira dell'epoca">
        <OddsRead input={input} result={result} />
      </Section>
      <Section title="Il calcolo in parole">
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
          Punto ispezionato: {probe.zone}, {LEVEL_LABEL[probe.level].toLowerCase()}, {n(probe.fromBow, 1)} m dalla prua
          {probe.compName ? `, in corrispondenza di ${probe.compName}` : ""}.
        </p>
      )}
      <h3 className="report-h">Corpo resistente</h3>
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
      <p className="note">Un clic su un locale, qui o sullo scafo, ne mostra il dettaglio.</p>
      <Section title="Fasciame esterno" value={worstZone ? LEVEL_LABEL[worstZone.level] : undefined}>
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
      <Section title="Batterie" value={`${n(result.batteries.left * 100, 0)}% rimasto`}>
        <Batteries report={result.batteries} />
      </Section>
      <Section title="Allagamento nel tempo" value={result.flood.dry ? "asciutto" : `${n(result.flood.tonnes, 0)} t se pieni`}>
        <FloodRead flood={result.flood} />
      </Section>
      <Section title="Conseguenze" value="peso, assetto, paratie">
        <ConsequencesRead input={input} result={result} />
      </Section>
      <Section title="Struttura interna" value="sezione e note">
        <Interior input={input} result={result} selected={selected} onSelect={select} />
      </Section>
    </>
  );
}

const AXIS = { stroke: "#1c1914", tick: { fill: "#1c1914", fontSize: 11 } };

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
      <Section title="Onda d'urto" value={pass ? `${n(pass.peakMPa, 1)} MPa` : "nessuna"} open>
        <div className="paper">
          {!pass ? (
            <p>Nessuno scoppio in acqua. Senza bolla non c’è fronte: un urto meccanico o un colpo a vuoto non propagano questa onda.</p>
          ) : (
            <>
              <p>
                Fronte a {n(result.wave.c, 0)} m/s. A schermo è rallentato di circa {n(slow, 0)} volte, altrimenti i {n(pass.travelMs, 1)} ms fino al
                cilindro non si vedono. Sotto il metro Cole è solo un ordine di grandezza.
              </p>
              {result.wave.passes.slice(0, 4).map((p) => (
                <p key={p.id}>
                  {p.id}: {n(p.slantM, 1)} m dal Druckkörper, arrivo in {n(p.travelMs, 2)} ms, picco {n(p.peakMPa, 1)} MPa, coda {n(p.thetaMs, 2)} ms.
                  Sulla parete rigida, circa {n(p.wallMPa, 1)} MPa.
                </p>
              ))}
              <p className="note">Il raddoppio è il limite acustico di una parete rigida, non la diffrazione su torre e casse.</p>
              <InitialRead result={result} />
            </>
          )}
        </div>
      </Section>
      <Section title="Pressione ed effetto con la distanza" value="Cole 1948">
        <div className="paper">
          <div style={{ height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={result.coleSeries}>
                <XAxis dataKey="r" {...AXIS} unit=" m" />
                <YAxis {...AXIS} unit=" MPa" width={56} />
                <Tooltip />
                <Line type="monotone" dataKey="p" name="Cole" stroke="#b5523a" dot={false} strokeWidth={2} />
                {result.markerR != null && <ReferenceLine x={Math.round(result.markerR)} stroke="#8c7040" />}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div style={{ height: 160 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={result.effectSeries}>
                <XAxis dataKey="r" {...AXIS} unit=" m" />
                <YAxis {...AXIS} domain={[0, 1]} width={32} />
                <Tooltip />
                <Line type="monotone" dataKey="s" name="Effetto" stroke="#8c7040" dot={false} strokeWidth={2} />
                <ReferenceLine x={Math.round(result.rSplitBeam)} stroke="#b5523a" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="note">
            In alto la pressione di Cole per questa carica. In basso l’effetto sul Druckkörper alla scala di questo scafo e di questa quota. La riga
            verticale è il raggio di rottura al traverso
            {result.markerR != null ? `, e sul primo grafico la distanza reale della carica più vicina (${n(result.markerR, 1)} m)` : ""}.
          </p>
          <ColeRead weq={result.weq} r={result.markerR ?? result.rSplitBeam} hasHit={result.markerR != null} />
        </div>
      </Section>
      <Section title="Bolla di gas" value={near ? `${n(near.bubbleR, 1)} m, ${n(near.periodS, 2)} s` : "nessuna"}>
        <BubbleRead charges={result.charges} weq={result.weq} />
      </Section>
      <Section title="Getto, frusta, lamiera, superficie" value="lettura, non verdetto">
        <ResponseRead input={input} result={result} />
      </Section>
      <Section title="Fattori del verdetto" value={`${n(result.rSplitBeam, 1)} m`}>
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
      <Section title="Singole cariche" value={`${count("full")} scoppi su ${result.charges.length}`}>
        <ol className="charges">
          {result.charges.map((c) => (
            <li key={c.id}>
              {c.id} · {c.yield === "full" ? "scoppio" : c.yield === "mechanical" ? "urto" : "a vuoto"} · {n(c.depthM, 0)} m · {n(c.slantPh, 1)} m dal
              Druckkörper. {c.reason}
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
          Fonte d’epoca: {weapon.eraRadiusLabel}. Il modello, sul VIIC a 75 m e al traverso, dà {n(referenceRadius(weapon), 1)} m.
        </p>
      )}
      {list([...weapon.notes, ...weapon.sources])}
      <h3 className="report-h">Il modello</h3>
      <p>Ogni formula ha la sua fonte e il suo stato: verificata, ricostruita o non trovata.</p>
      <ul>
        <li>
          <a href={`${REPO_DOCS}FONTI-RISPOSTA.md`} target="_blank" rel="noreferrer">
            Bolla, getto, frusta e superficie
          </a>
        </li>
        <li>
          <a href={`${REPO_DOCS}FONTI-LAMIERA.md`} target="_blank" rel="noreferrer">
            Lamiera, ordinate, spessori e paratie
          </a>
        </li>
        <li>
          <a href={`${REPO_DOCS}FONTI-CONSEGUENZE.md`} target="_blank" rel="noreferrer">
            Acqua, assetto, cloro, nafta e implosione
          </a>
        </li>
        <li>
          <a href={`${REPO_DOCS}FONTI-PROBABILITA.md`} target="_blank" rel="noreferrer">
            Errori di mira e probabilità di colpo
          </a>
        </li>
      </ul>
      <button type="button" className="ghost" onClick={() => setTab("metodo")}>
        Come è fatto il numero
      </button>
      <p className="note">Modello di studio da letteratura aperta. Non è uno strumento operativo e non descrive battelli successivi al 1945.</p>
    </div>
  );
}
