import { L } from "@/i18n/lang";
import { useEffect } from "react";
import { usePlayer } from "@/render/player";
import { CAM_LABEL, useAbisso } from "@/state/store";

type Cam = keyof typeof CAM_LABEL;

/** Tasti dello Studio, nell'ordine in cui li mostra l'aiuto. */
export const SHORTCUTS: { keys: string; what: string }[] = [
  { keys: L("Spazio", "Space"), what: L("Avvia o ferma la ricostruzione", "Play or pause the reconstruction") },
  { keys: "← →", what: L("Indietro o avanti di mezzo secondo", "Back or forward half a second") },
  { keys: L("Maiusc + ← →", "Shift + ← →"), what: L("Un fotogramma alla volta", "One frame at a time") },
  { keys: L("Inizio, Fine", "Home, End"), what: L("All'inizio o alla fine", "To the start or the end") },
  { keys: "1 – 6", what: L(`Camere: ${Object.values(CAM_LABEL).join(", ")}`, `Cameras: ${Object.values(CAM_LABEL).join(", ")}`) },
  { keys: "R", what: L("Regia: la camera segue le fasi", "Director: the camera follows the phases") },
  { keys: "A", what: L("Resa Atlantico o Controllo", "Atlantic or Inspection look") },
  { keys: "I", what: L("Spaccato: gli interni arredati", "Cutaway: the furnished interior") },
  { keys: "V", what: L("Visita: dentro i locali, a piedi (W S per camminare, A D per girarsi)", "Walk-through: inside the compartments, on foot (W S to walk, A D to turn)") },
  { keys: "S", what: L("Soglie di danno", "Damage thresholds") },
  { keys: "L", what: L("Legenda", "Legend") },
  { keys: "H", what: L("Nascondi o mostra i pannelli sulla scena", "Hide or show the panels over the scene") },
  { keys: "F", what: L("Schermo intero", "Full screen") },
  { keys: "?", what: L("Questo elenco", "This list") },
];

export function toggleFullscreen() {
  const el = document.querySelector(".viewport");
  if (document.fullscreenElement) void document.exitFullscreen();
  else void el?.requestFullscreen?.().catch(() => {});
}

/**
 * Scorciatoie da tastiera, attive solo nello Studio. Non rubano i tasti a chi scrive in un
 * campo, le frecce a un cursore, lo spazio a un pulsante raggiunto con Tab. Dopo un clic del
 * mouse invece il pulsante perde il fuoco, così lo spazio torna alla riproduzione.
 */
export function useShortcuts(active: boolean, help: () => void) {
  useEffect(() => {
    if (!active) return;
    const cams = Object.keys(CAM_LABEL) as Cam[];
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (document.querySelector("dialog[open]")) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      const range = el instanceof HTMLInputElement && el.type === "range";
      if (el?.closest("select, textarea, [contenteditable]") || (el instanceof HTMLInputElement && !range && el.type !== "checkbox")) return;
      const moves = e.key.startsWith("Arrow") || e.key === "Home" || e.key === "End" || e.key.startsWith("Page");
      if (moves && (range || el?.closest("[role=tablist], .scroll-col"))) return;
      if (e.key === " " && el?.closest("button, summary, a, input[type=checkbox]")) return;
      const app = useAbisso.getState();
      const player = usePlayer.getState();
      const step = e.shiftKey ? 1 / 30 : 0.5;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const act: Record<string, () => void> = {
        " ": player.toggle,
        ArrowLeft: () => player.nudge(-step),
        ArrowRight: () => player.nudge(step),
        Home: () => player.seek(0),
        End: () => player.seek(player.duration),
        r: () => app.interior !== "visita" && player.setGuided(!player.guided),
        a: () => app.setFinish(app.finish === "atlantico" ? "controllo" : "atlantico"),
        i: () => app.toggle("interior"),
        v: () => app.setInterior(app.interior === "visita" ? "spaccato" : "visita"),
        s: () => app.toggle("spheres"),
        l: () => app.toggle("legend"),
        h: () => app.toggle("panels"),
        f: toggleFullscreen,
        "?": help,
      };
      // In visita queste lettere sono i passi, non i comandi della scena.
      if (app.interior === "visita" && ["w", "a", "s", "d"].includes(k)) return;
      if (app.interior === "visita" && k === "Escape") return app.setInterior("spaccato");
      const cam = cams[Number(k) - 1];
      const run =
        cam !== undefined
          ? () => {
              if (app.interior === "visita") app.setInterior("spaccato");
              player.setGuided(false);
              app.setCam(cam);
            }
          : act[k];
      if (!run || (e.repeat && !moves)) return;
      e.preventDefault();
      run();
    };
    const onClick = (e: MouseEvent) => {
      // `detail` vale 0 quando il clic viene dalla tastiera.
      if (e.detail > 0 && e.target instanceof Element) (e.target.closest("button, .timeline input") as HTMLElement | null)?.blur();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
    };
  }, [active, help]);
}
