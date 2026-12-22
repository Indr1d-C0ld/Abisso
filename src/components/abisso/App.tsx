import { EN, L } from "@/i18n/lang";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Controls } from "@/components/abisso/Controls";
import { Archive, Method } from "@/components/abisso/Dossier";
import { EventLibrary } from "@/components/abisso/Events";
import { preloadModels } from "@/components/abisso/preload";
import { Report } from "@/components/abisso/Report";
import { SHORTCUTS, useShortcuts } from "@/components/abisso/useShortcuts";
import { Viewport, type Other } from "@/components/abisso/Viewport";
import { boatById } from "@/data/boats";
import { eventById, EVENTS } from "@/data/events";
import type { SimInput } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { usePlayer } from "@/render/player";
import { evaluate, n, type SimResult } from "@/sim/model";
import { buildTimeline, displayToReal, segmentAt } from "@/sim/timeline";
import { encodeCase } from "@/state/link";
import { useAbisso } from "@/state/store";

const TABS = [
  { id: "studio", label: "Studio" },
  { id: "casi", label: L("Casi", "Cases") },
  { id: "archivio", label: L("Archivio", "Archive") },
  { id: "metodo", label: L("Metodo", "Method") },
] as const;

type Computed = { ok: true; input: SimInput; data: SimResult } | { ok: false; error: string };

function compute(input: SimInput): Computed {
  try {
    return { ok: true, input, data: evaluate(input) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : L("Errore di calcolo", "Calculation error") };
  }
}

export function App() {
  const tab = useAbisso((s) => s.tab);
  const setTab = useAbisso((s) => s.setTab);
  const mobile = useAbisso((s) => s.mobile);
  const setMobile = useAbisso((s) => s.setMobile);
  const input = useAbisso((s) => s.input);
  const cases = useAbisso((s) => s.cases);
  const eventId = useAbisso((s) => s.eventId);
  const loadEvent = useAbisso((s) => s.loadEvent);
  const hydrate = useAbisso((s) => s.hydrate);
  const openLink = useAbisso((s) => s.openLink);
  const linkNote = useAbisso((s) => s.linkNote);
  const dismissLinkNote = useAbisso((s) => s.dismissLinkNote);
  useEffect(() => {
    hydrate();
    const now = useAbisso.getState();
    if (now.skin) preloadModels(now.input);
    // Un link incollato in una pagina già aperta cambia solo il cancelletto: niente ricarica.
    window.addEventListener("hashchange", openLink);
    return () => window.removeEventListener("hashchange", openLink);
  }, [hydrate, openLink]);

  const computed = useMemo(() => compute(input), [input]);
  // Il report può arrivare un attimo dopo la scena: trascinando un cursore conta quella.
  const shown = useDeferredValue(computed);

  // Confronto: un caso conservato affiancato a quello corrente.
  const [compareId, setCompareId] = useState<string | null>(null);
  const other = useMemo<Other | null>(() => {
    const c = cases.find((x) => x.id === compareId);
    if (!c) return null;
    const r = compute(c.input);
    return r.ok ? { title: c.title, input: c.input, result: r.data, duration: buildTimeline(c.input, r.data).duration } : null;
  }, [cases, compareId]);

  const captions = useMemo(() => captionsFor(computed, other), [computed, other]);
  const event = eventById(eventId);

  const dialog = useRef<HTMLDialogElement>(null);
  const help = useCallback(() => dialog.current?.showModal(), []);
  useShortcuts(tab === "studio", help);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="kicker">{L("Atlantico settentrionale · 1939–1945", "North Atlantic · 1939–1945")}</p>
          <h1 className="wordmark">ABISSO</h1>
        </div>
        <nav className="nav" aria-label={L("Sezioni", "Sections")}>
          {TABS.map((t) => (
            <button key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined} data-on={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
          <LanguageLink />
        </nav>
      </header>

      {linkNote && (
        <p className="link-note" role="status">
          {linkNote}
          <button type="button" className="case-act" aria-label={L("Chiudi l'avviso", "Dismiss this notice")} onClick={dismissLinkNote}>
            ✕
          </button>
        </p>
      )}

      {tab === "casi" && (
        <EventLibrary
          events={EVENTS}
          onLoad={(id) => {
            // I casi ricostruibili partono con la regia: la camera segue le fasi.
            usePlayer.getState().setGuided(Boolean(eventById(id)?.recreable));
            loadEvent(id);
          }}
        />
      )}
      {tab === "archivio" && (
        <div className="workspace">
          <Archive />
        </div>
      )}
      {tab === "metodo" && (
        <div className="workspace">
          <Method />
        </div>
      )}
      {/* Lo studio resta montato anche sulle altre schede: smontare il Canvas WebGL
          (e i portali Html di drei) a ogni cambio scheda costava un contesto GL nuovo
          e generava errori removeChild. Nascosto, il render loop viene sospeso. */}
      {computed.ok && shown.ok && (
        <div style={{ display: tab === "studio" ? "contents" : "none" }}>
          <div className="mobile-panes">
            {(["model", "data", "result"] as const).map((m) => (
              <button key={m} type="button" className="chip" data-on={mobile === m} onClick={() => setMobile(m)}>
                {m === "model" ? L("Scafo", "Hull") : m === "data" ? L("Colpo", "Attack") : L("Esito", "Outcome")}
              </button>
            ))}
          </div>
          <div className="workspace studio">
            <section className={`scroll-col left ${mobile === "data" ? "" : "pane-hide"}`} aria-label={L("Comandi", "Controls")}>
              <Controls result={computed.data} captions={captions} compareId={compareId} setCompareId={setCompareId} />
            </section>
            <Viewport
              active={tab === "studio"}
              hidden={mobile !== "model"}
              input={input}
              result={computed.data}
              event={event}
              other={other}
              onHelp={help}
            />
            <section className={`scroll-col report ${mobile === "result" ? "" : "pane-hide"}`} aria-label="Report">
              <Report input={shown.input} result={shown.data} event={event} other={other} />
            </section>
          </div>
        </div>
      )}
      {tab === "studio" && !computed.ok && <p className="lede">{computed.error}</p>}

      <dialog ref={dialog} className="help" aria-labelledby="help-title" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <h2 id="help-title">{L("Tastiera e mouse", "Keyboard and mouse")}</h2>
        <table>
          <tbody>
            {SHORTCUTS.map((s) => (
              <tr key={s.keys}>
                <th>
                  <kbd>{s.keys}</kbd>
                </th>
                <td>{s.what}</td>
              </tr>
            ))}
            <tr>
              <th>{L("Trascina, rotella", "Drag, wheel")}</th>
              <td>{L("Gira attorno allo scafo; avvicina al punto sotto il cursore", "Orbit the hull; zoom in on the point under the cursor")}</td>
            </tr>
            <tr>
              <th>{L("Clic, doppio clic", "Click, double-click")}</th>
              <td>{L("Legge il danno in un punto; porta lì la camera", "Reads the damage at a point; brings the camera there")}</td>
            </tr>
          </tbody>
        </table>
        <form method="dialog">
          <button className="ghost">{L("Chiudi", "Close")}</button>
        </form>
      </dialog>
    </div>
  );
}

/**
 * L'altra lingua è un'altra pagina: caso e scheda viaggiano nell'indirizzo, così si resta dov'era
 * il lettore. L'indirizzo si scrive al clic, quando il caso è quello di adesso.
 */
function LanguageLink() {
  const page = EN ? "./" : "./en.html";
  const carry = (e: MouseEvent<HTMLAnchorElement>) => {
    const { input, eventId, tab } = useAbisso.getState();
    e.currentTarget.href = `${page}#${encodeCase(input, eventId)}&lingua=${tab}`;
  };
  return (
    <a className="lang" href={page} hrefLang={EN ? "it" : "en"} lang={EN ? "it" : "en"} onClick={carry} onAuxClick={carry}>
      {EN ? "Italiano" : "English"}
    </a>
  );
}

/** Didascalie dell'esportazione: una per vista, con la fase della barra del tempo. */
function captionsFor(computed: Computed, other: Other | null) {
  if (!computed.ok) return () => [];
  const { input, data } = computed;
  const view = (title: string, inp: SimInput, res: SimResult) => ({ title, outcome: res.outcomeLabel, tl: buildTimeline(inp, res) });
  const views = [view(`${boatById(input.boatId).name}, ${weaponById(input.weaponId).short}, ${n(input.axisDepth, 0)} m`, input, data)];
  if (other) views.push(view(other.title, other.input, other.result));
  return () => {
    const t = usePlayer.getState().t;
    return views.map(({ title, outcome, tl }) => {
      const seg = segmentAt(tl, Math.min(t, tl.duration));
      return L(`ABISSO · ${title} · ${outcome} · ${seg.label}, ${n(displayToReal(tl, t), 1)} s dal lancio`, `ABISSO · ${title} · ${outcome} · ${seg.label}, ${n(displayToReal(tl, t), 1)} s after launch`);
    });
  };
}
