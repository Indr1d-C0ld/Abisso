import { useMemo } from "react";
import type { SimInput } from "@/data/types";
import { n, type SimResult } from "@/sim/model";
import { buildTimeline, displayToReal, floodFraction, segmentAt, segmentRate, type Segment } from "@/sim/timeline";
import { usePlayer } from "@/render/player";
import { WHIP_VISUAL } from "@/render/effects/whip";
import { KN } from "@/sim/crew";
import { boatById } from "@/data/boats";
import { JET_LABEL, responseReport } from "@/sim/response";
import { hydroAt, oilRiseS, IMPLOSION_S } from "@/sim/hydrostatics";


/** Fattore di scala del segmento, scritto come lo legge chi guarda. */
function rateLabel(s: Segment) {
  const r = segmentRate(s);
  if (r > 0.9 && r < 1.1) return "tempo reale";
  if (r < 1) return `rallentata ${n(1 / r, 1 / r >= 10 ? 0 : 1)}×`;
  return `accelerata ${n(r, r >= 10 ? 0 : 1)}×`;
}

/** Tempo reale nel riferimento più utile per la fase. */
function clockLabel(s: Segment, tReal: number, tFirst: number) {
  if (s.id === "discesa") return `${n(tReal, 1)} s dal${s.label === "Attacco" ? "lo sgancio" : " lancio"}`;
  if (s.id === "onda") return `+${n((tReal - tFirst) * 1000, 1)} ms dallo scoppio`;
  if (s.id === "bolla") return `+${n(tReal - tFirst, 2)} s dallo scoppio`;
  if (s.id === "implosione") return `+${n((tReal - s.t0) * 1000, 0)} ms dal cedimento`;
  const m = (tReal - s.t0) / 60;
  return m < 2 ? `${n(tReal - s.t0, 0)} s dalla falla` : `${n(m, 1)} min dalla falla`;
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
  const trim = Math.abs(deg) < 0.5 ? "in assetto" : `${n(Math.abs(deg), 0)}° ${deg < 0 ? "appruato" : "appoppato"}`;
  const vz = Math.abs(h.vz) < 0.05 ? "" : h.vz > 0 ? `, scende a ${n(h.vz, 1)} m/s` : `, sale a ${n(-h.vz, 1)} m/s`;
  const surfaced =
    (tl.hydro.tSurface !== null && tReal - tl.hydro.t0 >= tl.hydro.tSurface) ||
    (tl.hydro.afloat && (tl.hydro.tFounder === null || tReal - tl.hydro.t0 < tl.hydro.tFounder));
  const firstShock = tl.tracks.find((x) => x.tShock !== null)?.tShock ?? null;
  const oilIn = firstShock === null ? null : firstShock + oilRiseS(input.axisDepth) - tReal;
  // Ogni lettura è una voce a sé: la riga va a capo e non si tronca più.
  const reads: { k: string; v: string; hot?: boolean }[] = [{ k: seg.label, v: `${clockLabel(seg, tReal, tFirst)}, ${rateLabel(seg)}` }];
  if (seg.id === "bolla") {
    // Gli scoppi seguono l'ordine delle cariche: se la più vicina ha sfogato in aria, niente getto.
    if (main && tl.tracks.find((x) => x.id === main.id)?.vents) reads.push({ k: "Bolla", v: "sfoga in aria al primo respiro: nessun getto" });
    else if (main) reads.push({ k: "Getto", v: `${JET_LABEL[main.bubble.regime].replace(/^getto /, "")} (γ ${n(main.bubble.gammaHull, 1)})` });
    if (report.whipAmpM > 0.005)
      reads.push({ k: "Frusta", v: `scafo ${n(report.hull.hz, 1)} Hz, bolla ${n(report.bubbleHz, 1)} Hz (ampiezza ×${WHIP_VISUAL})` });
  }
  if (seg.id === "allagamento") {
    reads.push({ k: "Quota", v: surfaced ? "in superficie" : `${n(h.depth, 0)} m${vz}`, hot: !surfaced && h.vz > 0.5 });
    reads.push({ k: "Assetto", v: trim });
    reads.push({ k: "Acqua", v: `${n(h.waterT, 0)} t` });
    reads.push({ k: "Aria soffiata", v: `${n(h.blownT, 0)} t` });
    if (input.pumps && !tl.hydro.losses.some((l) => l.what === "pompe" && l.t <= h.t)) reads.push({ k: "Pompe", v: `${n(h.pumpM3h, 0)} m³/h, ${n(h.pumpedT, 0)} t espulse` });
    if (input.drive && !surfaced) {
      const deg1 = (x: number) => `${x > 0.01 ? "+" : x < -0.01 ? "−" : ""}${n(Math.abs(x * 180) / Math.PI, 0)}°`;
      reads.push({ k: "Timoni", v: `prora ${deg1(h.fore)}, poppa ${deg1(h.aft)}` });
      reads.push({ k: "Velocità", v: `${n(h.speed / KN, 1)} nodi` });
    }
    const lost = tl.hydro.losses.filter((l) => l.t <= h.t);
    if (lost.length) reads.push({ k: "Fuori uso", v: lost.map((l) => l.what).join(", "), hot: true });
    if (flood !== null) reads.push({ k: worst, v: `${n(flood * 100, 0)}% del volume` });
    if (result.chlorine) reads.push({ k: "Cloro", v: "nel locale batterie", hot: true });
    if (result.oilSlick && oilIn !== null) reads.push({ k: "Nafta", v: oilIn > 0 ? `in superficie fra ${n(oilIn / 60, 0)} min` : "in superficie" });
  }
  if (seg.id === "implosione") {
    reads.push({ k: "Quota", v: `${tl.hydro.already ? "oltre" : ""} ${n(tl.hydro.collapseM, 0)} m, collasso del modello`.trim(), hot: true });
    reads.push({ k: "Compressione", v: `${n(IMPLOSION_S * 1000, 0)} ms, come per lo Scorpion` });
  }
  return (
    <div className="timeline" role="group" aria-label="Ricostruzione nel tempo">
      <button type="button" className="timeline-play" onClick={toggle} aria-label={playing ? "Pausa" : "Riproduci"}>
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
          aria-label="Posizione nella ricostruzione"
        />
        <ul className="timeline-read" aria-label="Lettura dell'istante">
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
