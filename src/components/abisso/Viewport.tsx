import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { EventOverlay } from "@/components/abisso/EventOverlay";
import { Boundary } from "@/components/abisso/scene/Boundary";
import { TimelineBar } from "@/components/abisso/TimelineBar";
import { Segmented } from "@/components/abisso/ui";
import { toggleFullscreen } from "@/components/abisso/useShortcuts";
import { boatById } from "@/data/boats";
import { eventIntact, type HistEvent } from "@/data/events";
import type { SimInput } from "@/data/types";
import { usePlayer } from "@/render/player";
import { describeHit, LEVEL_LABEL, n, type SimResult } from "@/sim/model";
import { CAM_LABEL, useAbisso, type Finish } from "@/state/store";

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
    <section className={`viewport ${hidden ? "pane-hide" : ""}`} aria-label="Ricostruzione">
      <Boundary>
        <Suspense fallback={<p className="scene-wait" data-mode={s.finish} role="status">Preparo la scena 3D…</p>}>
          {other ? (
            <div className="split">
              <div className="split-pane">
                {main}
                <Tag title="Caso corrente" outcome={result.outcomeLabel} />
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
              {s.legend && <Legend finish={s.finish} interior={s.interior} xray={s.xray} />}
              {s.probe && (
                <div className="probe-card">
                  <strong>
                    {s.probe.zone} · {LEVEL_LABEL[s.probe.level]}
                  </strong>
                  <span>
                    {n(s.probe.fromBow, 1)} m dalla prua, {s.probe.side}. Indice {n(s.probe.sev, 2)}.
                    {s.probe.compName ? ` ${s.probe.compName}.` : " Fuori dal corpo resistente."}
                    {s.probe.nearestM != null ? ` Carica a ${n(s.probe.nearestM, 1)} m.` : ""}
                  </span>
                </div>
              )}
            </div>
            <Toolbar onHelp={onHelp} />
          </div>
          <div className="overlay">
            {event?.recreable && eventIntact(event, input) && <EventOverlay event={event} input={input} result={result} />}
            <TimelineBar input={input} result={result} />
            <Cameras title={`${boatById(input.boatId).name} · ${result.outcomeLabel}`} />
          </div>
        </>
      ) : (
        <button type="button" className="panels-back" onClick={() => s.toggle("panels")}>
          Mostra i pannelli (H)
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
  return (
    <div className="overlay-row">
      <button type="button" className="tool" onClick={boom} title="Fa ripartire la ricostruzione dal lancio">
        ↺ Ripeti
      </button>
      <span className="overlay-title">{title}</span>
      <div className="seg tools" role="group" aria-label="Camera">
        <button type="button" aria-pressed={guided} data-on={guided} onClick={() => setGuided(!guided)} title="La camera segue le fasi della ricostruzione (R)">
          Regia
        </button>
        {(Object.keys(CAM_LABEL) as (keyof typeof CAM_LABEL)[]).map((k, i) => (
          <button
            key={k}
            type="button"
            aria-pressed={!guided && cam === k}
            data-on={!guided && cam === k}
            title={`Camera ${i + 1}`}
            onClick={() => {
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
        label="Resa"
        value={s.finish}
        onChange={s.setFinish}
        options={[
          { id: "atlantico", label: "Atlantico", title: "Acqua alla quota del caso, danno come lamiera strappata (A)" },
          { id: "controllo", label: "Controllo", title: "Sfondo chiaro, danno con i colori della legenda (A)" },
        ]}
      />
      <div className="menu">
        <button type="button" className="tool" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
          Vista ▾
        </button>
        {open && (
          <div className="menu-pop">
            {check("Struttura interna", s.interior, () => s.toggle("interior"), "Locali, paratie e acqua (I)")}
            {check("Corpo resistente", s.xray, () => s.toggle("xray"), "Il fasciame diventa trasparente")}
            {check("Sezione", s.cut, () => s.toggle("cut"), "Taglia lo scafo a metà")}
            {check("Soglie di danno", s.spheres, () => s.toggle("spheres"), "Fin dove arrivano rottura, allagamento, falle e scossa (S)")}
            <hr />
            {check("Modello 3D", s.skin, () => s.toggle("skin"), "Rivestimento: il calcolo resta sullo scafo parametrico")}
            {check("Mare", s.sea, () => s.toggle("sea"), "Superficie, onde e cielo", s.finish !== "atlantico")}
            {check("Qualità alta", s.quality === "alta", () => s.setQuality(s.quality === "alta" ? "media" : "alta"), "Spegnila se la scena va a scatti")}
            {check("Legenda", s.legend, () => s.toggle("legend"), "L")}
          </div>
        )}
      </div>
      <button type="button" className="tool" onClick={() => s.toggle("panels")} title="Nascondi i pannelli (H)">
        Nascondi
      </button>
      <button type="button" className="tool" onClick={toggleFullscreen} title="Schermo intero (F)">
        {full ? "Riduci" : "Schermo intero"}
      </button>
      <button type="button" className="tool" onClick={onHelp} aria-label="Scorciatoie da tastiera" title="Scorciatoie da tastiera (?)">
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
          {row("nullo", "Integro")}
          {row("scossa", "Scossa, falle")}
          {row("allagamento", "Allagato")}
          {row("rottura", "Rottura, squarcio")}
        </ul>
      </div>
    );
  return (
    <div className="legend">
      <ul>
        {row("nullo", "Integro")}
        {row("scossa", "Scossa")}
        {row("falle", "Falle")}
        {row("allagamento", "Allagato")}
        {row("rottura", "Rottura")}
      </ul>
      {interior && (
        <>
          <span>Paratie (spesse = resistenti)</span>
          <ul>
            {[
              ["#c6a15a", "Scarica"],
              ["#d4783a", "Sotto carico"],
              ["#7a1f16", "Oltre la prova"],
              ["#7f8fa6", "Carica, tenuta ignota"],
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
