import { L } from "@/i18n/lang";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { EventOverlay } from "@/components/abisso/EventOverlay";
import { Boundary } from "@/components/abisso/scene/Boundary";
import { RoomsBar } from "@/components/abisso/RoomsBar";
import { TimelineBar } from "@/components/abisso/TimelineBar";
import { Segmented } from "@/components/abisso/ui";
import { toggleFullscreen } from "@/components/abisso/useShortcuts";
import { boatById } from "@/data/boats";
import { eventIntact, type HistEvent } from "@/data/events";
import type { SimInput } from "@/data/types";
import { usePlayer } from "@/render/player";
import { describeHit, LEVEL_LABEL, n, type SimResult } from "@/sim/model";
import { CAM_LABEL, useAbisso, type Finish, type InteriorView } from "@/state/store";

// Il motore 3D pesa più di tutto il resto: parte subito, ma comandi e rapporto non lo aspettano.
const engine = import("@/components/abisso/Scene");
const Scene = lazy(() => engine.then((m) => ({ default: m.Scene })));

export type Other = { title: string; input: SimInput; result: SimResult; duration: number };

/** La scena e tutto ciò che le sta sopra. A schermo intero ci va questa sezione. */
export function Viewport({
  active,
  hidden,
  input,
  result,
  event,
  other,
  onHelp,
}: {
  active: boolean;
  hidden: boolean;
  input: SimInput;
  result: SimResult;
  event: HistEvent | null;
  other: Other | null;
  onHelp: () => void;
}) {
  const s = useAbisso();
  const view = {
    active,
    xray: s.xray,
    cut: s.cut,
    spheres: s.spheres,
    interior: s.interior,
    cam: s.cam,
    shot: s.shot,
    finish: s.finish,
    skin: s.skin,
    sea: s.sea,
    quality: s.quality,
  };
  const main = (
    <Scene
      {...view}
      input={input}
      result={result}
      aircraft={event && eventIntact(event, input) ? event.aircraft : undefined}
      minDuration={other?.duration}
      probe={s.probe}
      selected={s.selected}
      onHit={(x, y, z) => s.setProbe(describeHit(input, result, x, y, z))}
      onMiss={() => s.setProbe(null)}
    />
  );
  return (
    <section className={`viewport ${hidden ? "pane-hide" : ""}`} aria-label={L("Ricostruzione", "Reconstruction")}>
      <Boundary>
        <Suspense fallback={<p className="scene-wait" data-mode={s.finish} role="status">{L("Preparo la scena 3D…", "Preparing the 3D scene…")}</p>}>
          {other ? (
            <div className="split">
              <div className="split-pane">
                {main}
                <Tag title={L("Caso corrente", "Current case")} outcome={result.outcomeLabel} />
              </div>
              <div className="split-pane">
                <Scene {...view} input={other.input} result={other.result} follow probe={null} selected={null} onHit={() => {}} onMiss={() => {}} />
                <Tag title={other.title} outcome={other.result.outcomeLabel} />
              </div>
            </div>
          ) : (
            main
          )}
        </Suspense>
      </Boundary>
      {s.panels ? (
        <>
          <div className="hud">
            <div className="hud-left">
              {s.legend && <Legend finish={s.finish} interior={s.interior === "schema"} xray={s.xray} />}
              {s.probe && (
                <div className="probe-card">
                  <strong>
                    {s.probe.zone} · {LEVEL_LABEL[s.probe.level]}
                  </strong>
                  <span>
                    {L(<>{n(s.probe.fromBow, 1)} m dalla prua, {s.probe.side}. Indice {n(s.probe.sev, 2)}.
                    {s.probe.compName ? ` ${s.probe.compName}.` : " Fuori dal corpo resistente."}
                    {s.probe.nearestM != null ? ` Carica a ${n(s.probe.nearestM, 1)} m.` : ""}</>, <>{n(s.probe.fromBow, 1)} m from the bow, {s.probe.side}. Index {n(s.probe.sev, 2)}.{s.probe.compName ? ` ${s.probe.compName}.` : " Outside the pressure hull."}{s.probe.nearestM != null ? ` Charge ${n(s.probe.nearestM, 1)} m away.` : ""}</>)}
                  </span>
                </div>
              )}
            </div>
            <Toolbar onHelp={onHelp} />
          </div>
          <div className="overlay">
            {event?.recreable && eventIntact(event, input) && <EventOverlay event={event} input={input} result={result} />}
            <RoomsBar boatId={input.boatId} result={result} />
            <TimelineBar input={input} result={result} />
            <Cameras title={`${boatById(input.boatId).name} · ${result.outcomeLabel}`} />
          </div>
        </>
      ) : (
        <button type="button" className="panels-back" onClick={() => s.toggle("panels")}>
          {L("Mostra i pannelli (H)", "Show the panels (H)")}
        </button>
      )}
    </section>
  );
}

function Tag({ title, outcome }: { title: string; outcome: string }) {
  return (
    <div className="split-tag">
      {title}
      <small>{outcome}</small>
    </div>
  );
}

function Cameras({ title }: { title: string }) {
  const cam = useAbisso((s) => s.cam);
  const setCam = useAbisso((s) => s.setCam);
  const boom = useAbisso((s) => s.boom);
  const guided = usePlayer((s) => s.guided);
  const setGuided = usePlayer((s) => s.setGuided);
  // Le camere guardano da fuori: chi è in visita torna allo spaccato.
  const leave = () => useAbisso.getState().interior === "visita" && useAbisso.getState().setInterior("spaccato");
  return (
    <div className="overlay-row">
      <button type="button" className="tool" onClick={boom} title={L("Fa ripartire la ricostruzione dal lancio", "Restarts the reconstruction from the launch")}>
        {L("↺ Ripeti", "↺ Replay")}
      </button>
      <span className="overlay-title">{title}</span>
      <div className="seg tools" role="group" aria-label="Camera">
        <button type="button" aria-pressed={guided} data-on={guided} onClick={() => {
            leave();
            setGuided(!guided);
          }} title={L("La camera segue le fasi della ricostruzione (R)", "The camera follows the phases of the reconstruction (R)")}>
          {L("Regia", "Director")}
        </button>
        {(Object.keys(CAM_LABEL) as (keyof typeof CAM_LABEL)[]).map((k, i) => (
          <button
            key={k}
            type="button"
            aria-pressed={!guided && cam === k}
            data-on={!guided && cam === k}
            title={`Camera ${i + 1}`}
            onClick={() => {
              leave();
              setGuided(false);
              setCam(k);
            }}
          >
            {CAM_LABEL[k]}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toolbar({ onHelp }: { onHelp: () => void }) {
  const s = useAbisso();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const f = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const check = (label: string, on: boolean, act: () => void, hint?: string, disabled = false) => (
    <label className="check" title={hint} data-off={disabled}>
      <input type="checkbox" checked={on} disabled={disabled} onChange={act} /> {label}
    </label>
  );
  return (
    <div className="toolbar" ref={box}>
      <Segmented<Finish>
        label={L("Resa", "Look")}
        value={s.finish}
        onChange={s.setFinish}
        options={[
          { id: "atlantico", label: L("Atlantico", "Atlantic"), title: L("Acqua alla quota del caso, danno come lamiera strappata (A)", "Water at the depth of the case, damage shown as torn plating (A)") },
          { id: "controllo", label: L("Controllo", "Inspection"), title: L("Sfondo chiaro, danno con i colori della legenda (A)", "Light background, damage in the legend colours (A)") },
        ]}
      />
      <div className="menu">
        <button type="button" className="tool" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
          {L("Vista ▾", "View ▾")}
        </button>
        {open && (
          <div className="menu-pop">
            <Segmented<InteriorView>
              label={L("Interni", "Interior")}
              value={s.interior}
              onChange={s.setInterior}
              options={[
                { id: "chiuso", label: L("Chiuso", "Closed"), title: L("Lo scafo visto da fuori", "The hull from outside") },
                { id: "spaccato", label: L("Spaccato", "Cutaway"), title: L("I locali arredati, con il fianco verso di te tolto (I)", "The furnished compartments, with the side facing you removed (I)") },
                { id: "visita", label: L("Visita", "Walk"), title: L("Dentro i locali, a piedi (V)", "Inside the compartments, on foot (V)") },
                { id: "schema", label: L("Schema", "Diagram"), title: L("Locali a colori secondo il danno, paratie secondo il carico", "Compartments coloured by damage, bulkheads by load") },
              ]}
            />
            {check(L("Corpo resistente", "Pressure hull"), s.xray, () => s.toggle("xray"), L("Il fasciame diventa trasparente", "The outer casing turns transparent"))}
            {check(L("Sezione", "Section"), s.cut, () => s.toggle("cut"), L("Taglia lo scafo a metà", "Cuts the hull in half"))}
            {check(L("Soglie di danno", "Damage thresholds"), s.spheres, () => s.toggle("spheres"), L("Fin dove arrivano rottura, allagamento, falle e scossa (S)", "How far rupture, flooding, leaks and shock reach (S)"))}
            <hr />
            {check(L("Modello 3D", "3D model"), s.skin, () => s.toggle("skin"), L("Rivestimento: il calcolo resta sullo scafo parametrico", "Visual skin only: the calculation stays on the parametric hull"))}
            {check(L("Mare", "Sea"), s.sea, () => s.toggle("sea"), L("Superficie, onde e cielo", "Surface, waves and sky"), s.finish !== "atlantico")}
            {check(L("Qualità alta", "High quality"), s.quality === "alta", () => s.setQuality(s.quality === "alta" ? "media" : "alta"), L("Spegnila se la scena va a scatti", "Turn it off if the scene stutters"))}
            {check(L("Legenda", "Legend"), s.legend, () => s.toggle("legend"), "L")}
          </div>
        )}
      </div>
      <button type="button" className="tool" onClick={() => s.toggle("panels")} title={L("Nascondi i pannelli (H)", "Hide the panels (H)")}>
        {L("Nascondi", "Hide")}
      </button>
      <button type="button" className="tool" onClick={toggleFullscreen} title={L("Schermo intero (F)", "Full screen (F)")}>
        {full ? L("Riduci", "Exit full screen") : L("Schermo intero", "Full screen")}
      </button>
      <button type="button" className="tool" onClick={onHelp} aria-label={L("Scorciatoie da tastiera", "Keyboard shortcuts")} title={L("Scorciatoie da tastiera (?)", "Keyboard shortcuts (?)")}>
        ?
      </button>
    </div>
  );
}

function Legend({ finish, interior, xray }: { finish: Finish; interior: boolean; xray: boolean }) {
  const row = (l: string, text: string) => (
    <li>
      <i className="swatch" data-l={l} /> {text}
    </li>
  );
  if (finish === "atlantico" && !interior && !xray)
    return (
      <div className="legend" data-mode="atlantico">
        <ul>
          {row("nullo", L("Integro", "Intact"))}
          {row("scossa", L("Scossa, falle", "Shock, leaks"))}
          {row("allagamento", L("Allagato", "Flooded"))}
          {row("rottura", L("Rottura, squarcio", "Rupture, tear"))}
        </ul>
      </div>
    );
  return (
    <div className="legend">
      <ul>
        {row("nullo", L("Integro", "Intact"))}
        {row("scossa", L("Scossa", "Shock"))}
        {row("falle", L("Falle", "Leaks"))}
        {row("allagamento", L("Allagato", "Flooded"))}
        {row("rottura", L("Rottura", "Rupture"))}
      </ul>
      {interior && (
        <>
          <span>{L("Paratie (spesse = resistenti)", "Bulkheads (thick = pressure-tight)")}</span>
          <ul>
            {[
              ["#c6a15a", L("Scarica", "Unloaded")],
              ["#d4783a", L("Sotto carico", "Under load")],
              ["#7a1f16", L("Oltre la prova", "Beyond test depth")],
              ["#7f8fa6", L("Carica, tenuta ignota", "Loaded, strength unknown")],
            ].map(([c, t]) => (
              <li key={t}>
                <i className="swatch" style={{ background: c }} /> {t}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
