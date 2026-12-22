import { L } from "@/i18n/lang";
import { useMemo } from "react";
import type { SimInput } from "@/data/types";
import { n, type SimResult } from "@/sim/model";
import { buildTimeline, displayToReal, floodFraction, segmentAt, segmentRate, type Segment } from "@/sim/timeline";
import { usePlayer } from "@/render/player";
import { WHIP_VISUAL } from "@/render/effects/whip";
import { KN, LOSS_LABEL } from "@/sim/crew";
import { boatById } from "@/data/boats";
import { JET_LABEL, responseReport } from "@/sim/response";
import { hydroAt, oilRiseS, IMPLOSION_S } from "@/sim/hydrostatics";


/** Fattore di scala del segmento, scritto come lo legge chi guarda. */
function rateLabel(s: Segment) {
  const r = segmentRate(s);
  if (r > 0.9 && r < 1.1) return L("tempo reale", "real time");
  if (r < 1) return L(`rallentata ${n(1 / r, 1 / r >= 10 ? 0 : 1)}×`, `slowed ${n(1 / r, 1 / r >= 10 ? 0 : 1)}×`);
  return L(`accelerata ${n(r, r >= 10 ? 0 : 1)}×`, `sped up ${n(r, r >= 10 ? 0 : 1)}×`);
}

/** Tempo reale nel riferimento più utile per la fase. */
function clockLabel(s: Segment, tReal: number, tFirst: number, air: boolean) {
  if (s.id === "discesa") return L(`${n(tReal, 1)} s dal${air ? "lo sgancio" : " lancio"}`, `${n(tReal, 1)} s after ${air ? "release" : "launch"}`);
  if (s.id === "onda") return L(`+${n((tReal - tFirst) * 1000, 1)} ms dallo scoppio`, `+${n((tReal - tFirst) * 1000, 1)} ms from the burst`);
  if (s.id === "bolla") return L(`+${n(tReal - tFirst, 2)} s dallo scoppio`, `+${n(tReal - tFirst, 2)} s from the burst`);
  if (s.id === "implosione") return L(`+${n((tReal - s.t0) * 1000, 0)} ms dal cedimento`, `+${n((tReal - s.t0) * 1000, 0)} ms from the collapse`);
  const m = (tReal - s.t0) / 60;
  return m < 2 ? L(`${n(tReal - s.t0, 0)} s dalla falla`, `${n(tReal - s.t0, 0)} s after the breach`) : L(`${n(m, 1)} min dalla falla`, `${n(m, 1)} min after the breach`);
}

export function TimelineBar({ input, result }: { input: SimInput; result: SimResult }) {
  const tl = useMemo(() => buildTimeline(input, result), [input, result]);
  const report = useMemo(() => responseReport(boatById(input.boatId), input, result), [input, result]);
  const main = [...report.charges].sort((a, b) => a.bubble.gammaHull - b.bubble.gammaHull)[0];
  const t = usePlayer((s) => s.t);
  const playing = usePlayer((s) => s.playing);
  const duration = usePlayer((s) => s.duration);
  const seek = usePlayer((s) => s.seek);
  const toggle = usePlayer((s) => s.toggle);
  const seg = segmentAt(tl, t);
  const tReal = displayToReal(tl, t);
  const tFirst = tl.segments.find((s) => s.id === "onda" || s.id === "bolla")?.t0 ?? 0;
  const flood = seg.id === "allagamento" ? floodFraction(result, tl, tReal) : null;
  const worst = result.flood.worstName;
  const h = hydroAt(tl.hydro, tReal);
  const deg = (h.pitch * 180) / Math.PI;
  const trim = Math.abs(deg) < 0.5 ? L("in assetto", "level") : `${n(Math.abs(deg), 0)}° ${deg < 0 ? L("appruato", "down by the bow") : L("appoppato", "down by the stern")}`;
  const vz = Math.abs(h.vz) < 0.05 ? "" : h.vz > 0 ? L(`, scende a ${n(h.vz, 1)} m/s`, `, sinking at ${n(h.vz, 1)} m/s`) : L(`, sale a ${n(-h.vz, 1)} m/s`, `, rising at ${n(-h.vz, 1)} m/s`);
  const surfaced =
    (tl.hydro.tSurface !== null && tReal - tl.hydro.t0 >= tl.hydro.tSurface) ||
    (tl.hydro.afloat && (tl.hydro.tFounder === null || tReal - tl.hydro.t0 < tl.hydro.tFounder));
  const firstShock = tl.tracks.find((x) => x.tShock !== null)?.tShock ?? null;
  const oilIn = firstShock === null ? null : firstShock + oilRiseS(input.axisDepth) - tReal;
  // Ogni lettura è una voce a sé: la riga va a capo e non si tronca più.
  const reads: { k: string; v: string; hot?: boolean }[] = [{ k: seg.label, v: `${clockLabel(seg, tReal, tFirst, Boolean(tl.tracks[0]?.air))}, ${rateLabel(seg)}` }];
  if (seg.id === "bolla") {
    // Gli scoppi seguono l'ordine delle cariche: se la più vicina ha sfogato in aria, niente getto.
    if (main && tl.tracks.find((x) => x.id === main.id)?.vents) reads.push({ k: L("Bolla", "Bubble"), v: L("sfoga in aria al primo respiro: nessun getto", "vents to the air on its first expansion: no jet") });
    else if (main) reads.push({ k: L("Getto", "Jet"), v: `${JET_LABEL[main.bubble.regime].replace(/^(getto|jet) /, "")} (γ ${n(main.bubble.gammaHull, 1)})` });
    if (report.whipAmpM > 0.005)
      reads.push({ k: L("Frusta", "Whipping"), v: L(`scafo ${n(report.hull.hz, 1)} Hz, bolla ${n(report.bubbleHz, 1)} Hz (ampiezza ×${WHIP_VISUAL})`, `hull ${n(report.hull.hz, 1)} Hz, bubble ${n(report.bubbleHz, 1)} Hz (amplitude ×${WHIP_VISUAL})`) });
  }
  if (seg.id === "allagamento") {
    reads.push({ k: L("Quota", "Depth"), v: surfaced ? L("in superficie", "on the surface") : `${n(h.depth, 0)} m${vz}`, hot: !surfaced && h.vz > 0.5 });
    reads.push({ k: L("Assetto", "Trim"), v: trim });
    reads.push({ k: L("Acqua", "Water"), v: `${n(h.waterT, 0)} t` });
    reads.push({ k: L("Aria soffiata", "Air blown"), v: `${n(h.blownT, 0)} t` });
    if (input.pumps && !tl.hydro.losses.some((l) => l.what === "pompe" && l.t <= h.t)) reads.push({ k: L("Pompe", "Pumps"), v: L(`${n(h.pumpM3h, 0)} m³/h, ${n(h.pumpedT, 0)} t espulse`, `${n(h.pumpM3h, 0)} m³/h, ${n(h.pumpedT, 0)} t discharged`) });
    if (input.drive && !surfaced) {
      const deg1 = (x: number) => `${x > 0.01 ? "+" : x < -0.01 ? "−" : ""}${n(Math.abs(x * 180) / Math.PI, 0)}°`;
      reads.push({ k: L("Timoni", "Planes"), v: L(`prora ${deg1(h.fore)}, poppa ${deg1(h.aft)}`, `bow ${deg1(h.fore)}, stern ${deg1(h.aft)}`) });
      reads.push({ k: L("Velocità", "Speed"), v: L(`${n(h.speed / KN, 1)} nodi`, `${n(h.speed / KN, 1)} knots`) });
    }
    const lost = tl.hydro.losses.filter((l) => l.t <= h.t);
    if (lost.length) reads.push({ k: L("Fuori uso", "Out of action"), v: lost.map((l) => LOSS_LABEL[l.what]).join(", "), hot: true });
    if (flood !== null) reads.push({ k: worst, v: L(`${n(flood * 100, 0)}% del volume`, `${n(flood * 100, 0)}% of the volume`) });
    if (result.chlorine) reads.push({ k: L("Cloro", "Chlorine"), v: L("nel locale batterie", "in the battery compartment"), hot: true });
    if (result.oilSlick && oilIn !== null) reads.push({ k: L("Nafta", "Fuel oil"), v: oilIn > 0 ? L(`in superficie fra ${n(oilIn / 60, 0)} min`, `reaches the surface in ${n(oilIn / 60, 0)} min`) : L("in superficie", "on the surface") });
  }
  if (seg.id === "implosione") {
    reads.push({ k: L("Quota", "Depth"), v: L(`${tl.hydro.already ? "oltre" : ""} ${n(tl.hydro.collapseM, 0)} m, collasso del modello`, `${tl.hydro.already ? "beyond" : ""} ${n(tl.hydro.collapseM, 0)} m, model collapse depth`).trim(), hot: true });
    reads.push({ k: L("Compressione", "Compression"), v: L(`${n(IMPLOSION_S * 1000, 0)} ms, come per lo Scorpion`, `${n(IMPLOSION_S * 1000, 0)} ms, as for the Scorpion`) });
  }
  return (
    <div className="timeline" role="group" aria-label={L("Ricostruzione nel tempo", "Reconstruction timeline")}>
      <button type="button" className="timeline-play" onClick={toggle} aria-label={playing ? L("Pausa", "Pause") : L("Riproduci", "Play")}>
        {playing ? "❚❚" : "▶"}
      </button>
      <div className="timeline-track">
        <div className="timeline-segs" aria-hidden>
          {tl.segments.map((s) => (
            <span
              key={s.id}
              data-on={s.id === seg.id}
              style={{ width: `${((s.d1 - s.d0) / tl.duration) * 100}%` }}
            >
              {s.label}
            </span>
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.01}
          value={Math.min(t, duration)}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label={L("Posizione nella ricostruzione", "Position in the reconstruction")}
        />
        <ul className="timeline-read" aria-label={L("Lettura dell'istante", "Readings at this instant")}>
          {reads.map((r) => (
            <li key={r.k} data-hot={r.hot}>
              {r.k && <span>{r.k}</span>} {r.v}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
