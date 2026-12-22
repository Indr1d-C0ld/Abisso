import { L } from "@/i18n/lang";
import type { SimInput } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { SOUND_MPS, type SimResult } from "@/sim/model";
import { CYCLE_PERIOD, CYCLE_RADIUS, migrationFirst, migrationProfile } from "@/sim/response";
import { boatById } from "@/data/boats";
import { fallAt, trackDir } from "@/sim/airdrop";
import { DROP_MPS, FALL_S } from "@/sim/fall";
import { hydroTrack, IMPLOSION_BUBBLE_S, IMPLOSION_S, rowFills, type HydroTrack } from "@/sim/hydrostatics";

/**
 * Linea del tempo della ricostruzione, derivata dal risultato del modello.
 *
 * Tempo reale (secondi dal lancio) e tempo di riproduzione (secondi a schermo) sono
 * legati da segmenti a velocità diversa: la discesa dura decine di secondi, l'onda d'urto
 * millisecondi, la bolla decimi di secondo, l'allagamento minuti. Ogni segmento dichiara
 * il proprio fattore di scala, che la barra del tempo mostra.
 *
 * Dal modello: tempi di discesa (quota / velocità di affondamento dell'arma), deriva,
 * posizione di scoppio, tempo di volo dell'onda (distanza / 1 490 m/s), raggio massimo e
 * primo periodo della bolla, curve di allagamento.
 * Cicli successivi della bolla: rapporti di periodo e raggio per il TNT (Swift & Decius,
 * via Riley 2010); risalita al primo minimo da Riley 2010 / Brainard 2015 (src/sim/response.ts).
 * Resta resa: la forma della curva entro ogni ciclo (minimo al 12% del massimo) e la
 * risalita nel terzo ciclo (estrapolata a un quarto della prima).
 */

export type SegmentId = "discesa" | "onda" | "bolla" | "allagamento" | "implosione";

export type Segment = {
  id: SegmentId;
  label: string;
  /** Intervallo reale, secondi dal lancio. */
  t0: number;
  t1: number;
  /** Intervallo a schermo, secondi di riproduzione. */
  d0: number;
  d1: number;
};

export type ChargeTrack = {
  id: string;
  yield: "full" | "mechanical" | "none";
  /** Posizione al lancio, in superficie, nel sistema della scena (relativa al battello). */
  start: [number, number, number];
  /** Posizione di scoppio, urto o, per i colpi a vuoto, fine corsa. */
  end: [number, number, number];
  /** Bombe aeree: istante dello sgancio e dell'entrata in acqua, secondi reali. */
  air: { tDrop: number; tSplash: number; dir: [number, number] } | null;
  /** Scoppio così basso che la bolla sfoga in aria al primo ciclo (profondità ≤ raggio massimo). */
  vents: boolean;
  /** Fine discesa (scoppio o urto), secondi reali. */
  tEnd: number;
  /** Arrivo dell'onda sul Druckkörper, secondi reali (solo scoppi pieni). */
  tShock: number | null;
  bubbleR: number;
  periodS: number;
  slantPh: number;
  /** Risalita della bolla al primo minimo, m. */
  rise1: number;
};

export type Timeline = {
  segments: Segment[];
  /** Durata della riproduzione, secondi a schermo. */
  duration: number;
  tracks: ChargeTrack[];
  /** Fine della fase della bolla, secondi reali. */
  tBubbleEnd: number;
  /** Superficie del mare nel sistema della scena. */
  surfaceY: number;
  /** Peso, assetto e quota durante l'allagamento (Fase 4). */
  hydro: HydroTrack;
};

/** Cicli della bolla rappresentati. */
export const BUBBLE_CYCLES = 3;

/** Quanto si seguono le colonne d'acqua dopo l'ultimo scoppio, secondi reali (resa). */
export const PLUME_S = 6;
/** Durata a schermo di sgancio, caduta e discesa delle bombe aeree. */
const AIR_SCREEN_S = 9;

/** Durate a schermo dei segmenti, secondi. */
const SCREEN = { discesa: 8, onda: 4.5, bolla: 7, allagamento: 8, implosione: 3.5 } as const;

/** Ricostruzioni già fatte: scena, barra e report chiedono tutti la stessa. */
const built = new WeakMap<SimResult, WeakMap<SimInput, Timeline>>();

export function buildTimeline(input: SimInput, result: SimResult): Timeline {
  let known = built.get(result);
  if (!known) built.set(result, (known = new WeakMap()));
  let timeline = known.get(input);
  if (!timeline) known.set(input, (timeline = compose(input, result)));
  return timeline;
}

function compose(input: SimInput, result: SimResult): Timeline {
  const weapon = weaponById(input.weaponId);
  const sink = Math.max(0.4, weapon.sinkMps);
  const surfaceY = input.axisDepth;
  const air = weapon.kind === "air";
  const dir = trackDir(input.heading);
  const tracks: ChargeTrack[] = result.charges.map((c, i) => {
    // In volo le bombe partono una dopo l'altra, al passo della fila.
    const tDrop = air ? (i * input.spacing) / DROP_MPS : 0;
    const tSplash = air ? tDrop + FALL_S : 0;
    const tEnd = tSplash + Math.max(0.5, c.depthM / sink);
    // Il battello avanza durante la discesa: rispetto al battello la carica arretra.
    const drift = result.sinkTimeS > 0 ? result.driftM * ((tEnd - tSplash) / result.sinkTimeS) : 0;
    return {
      id: c.id,
      yield: c.yield,
      start: [c.x + drift, surfaceY, c.z],
      end: [c.x, c.y, c.z],
      air: air ? { tDrop, tSplash, dir } : null,
      vents: c.yield === "full" && c.depthM <= c.bubbleR,
      tEnd,
      tShock: c.yield === "full" ? tEnd + c.slantPh / SOUND_MPS : null,
      bubbleR: c.bubbleR,
      periodS: c.periodS,
      slantPh: c.slantPh,
      rise1: c.yield === "full" ? migrationFirst(result.weq, c.depthM) : 0,
    };
  });
  const bursts = tracks.filter((t) => t.yield !== "none");
  const ends = tracks.map((t) => t.tEnd);
  // In una fila sganciata in volo gli scoppi si susseguono a frazioni di secondo: il rallentatore
  // si apre sul più vicino allo scafo, gli altri si vedono prima e dopo.
  const nearest = bursts.reduce<ChargeTrack | null>((m, t) => (m && m.slantPh <= t.slantPh ? m : t), null);
  const tFirst = air && nearest ? nearest.tEnd : bursts.length ? Math.min(...bursts.map((t) => t.tEnd)) : Math.min(...ends);
  const tLast = bursts.length ? Math.max(...bursts.map((t) => t.tEnd)) : Math.max(...ends);
  const lastShock = air ? (nearest?.tShock ?? tFirst) : Math.max(tFirst, ...tracks.map((t) => t.tShock ?? 0));
  // L'onda: fino a poco dopo l'ultimo arrivo sul cilindro (minimo 20 ms).
  const tWave = Math.max(tFirst + 0.02, lastShock + (lastShock - tFirst) * 0.3 + 0.004);
  const period = Math.max(0, ...bursts.map((t) => t.periodS));
  const cycles = cyclesSpan(period);
  // Le colonne d'acqua salgono e ricadono in alcuni secondi: con le bombe aeree si aspettano.
  const tBubbleEnd = Math.max(tWave + 0.2, tLast + cycles + 0.15, air ? tLast + PLUME_S : 0);

  const segments: Segment[] = [];
  let d = 0;
  const push = (id: SegmentId, label: string, t0: number, t1: number, screen: number) => {
    segments.push({ id, label, t0, t1, d0: d, d1: d + screen });
    d += screen;
  };
  push("discesa", air ? L("Attacco", "Attack") : L("Discesa", "Descent"), 0, tFirst, air ? AIR_SCREEN_S : Math.min(SCREEN.discesa, Math.max(3, tFirst)));
  if (bursts.some((t) => t.yield === "full")) {
    push("onda", L("Onda d'urto", "Shock wave"), tFirst, tWave, SCREEN.onda);
    push("bolla", air ? L("Bolla e colonne", "Bubble and columns") : L("Bolla", "Bubble"), tWave, tBubbleEnd, SCREEN.bolla);
  } else {
    // Solo urti meccanici o colpi a vuoto: un breve tratto dopo l'ultimo arrivo.
    push("bolla", L("Dopo l'urto", "After the impact"), tFirst, tLast + 1.5, 3);
  }
  const boat = boatById(input.boatId);
  const tAfter = segments[segments.length - 1].t1;
  const worst = result.flood.rows.reduce((m, r) => Math.max(m, r.minTrapped), 0);
  // L'allagamento finisce prima se il battello emerge o supera la quota di collasso.
  const hydro = hydroTrack(boat, result, input.axisDepth, tAfter, worst * 60, input);
  if (!result.flood.dry && hydro.span > 0) {
    push("allagamento", L("Allagamento", "Flooding"), tAfter, tAfter + hydro.span, SCREEN.allagamento);
  }
  if (hydro.tCollapse !== null) {
    const t0 = hydro.t0 + hydro.tCollapse;
    push("implosione", L("Implosione", "Implosion"), t0, t0 + IMPLOSION_S + IMPLOSION_BUBBLE_S * 1.3, SCREEN.implosione);
  }
  return { segments, duration: d, tracks, tBubbleEnd, surfaceY, hydro };
}

/** Durata dei cicli della bolla rappresentati, secondi. */
export function cyclesSpan(period: number) {
  let s = 0;
  for (let k = 0; k < BUBBLE_CYCLES; k++) s += period * CYCLE_PERIOD[k];
  return s;
}

/** Da tempo a schermo a tempo reale (interpolazione lineare nel segmento). */
export function displayToReal(tl: Timeline, d: number) {
  const seg = segmentAt(tl, d);
  const u = seg.d1 > seg.d0 ? (Math.min(Math.max(d, seg.d0), seg.d1) - seg.d0) / (seg.d1 - seg.d0) : 0;
  return seg.t0 + u * (seg.t1 - seg.t0);
}

/** Da tempo reale a tempo a schermo. */
export function realToDisplay(tl: Timeline, t: number) {
  for (const s of tl.segments) {
    if (t <= s.t1 || s === tl.segments[tl.segments.length - 1]) {
      const u = s.t1 > s.t0 ? (Math.min(Math.max(t, s.t0), s.t1) - s.t0) / (s.t1 - s.t0) : 1;
      return s.d0 + u * (s.d1 - s.d0);
    }
  }
  return tl.duration;
}

export function segmentAt(tl: Timeline, d: number): Segment {
  for (const s of tl.segments) if (d < s.d1) return s;
  return tl.segments[tl.segments.length - 1];
}

/** Rapporto fra tempo reale e tempo a schermo nel segmento (>1 accelerato, <1 rallentato). */
export function segmentRate(s: Segment) {
  const screen = s.d1 - s.d0;
  return screen > 0 ? (s.t1 - s.t0) / screen : 1;
}

/** Posizione della carica al tempo reale t, e se è ancora visibile. */
export function chargeState(track: ChargeTrack, t: number) {
  if (track.air && t < track.air.tSplash) {
    const s = t - track.air.tDrop;
    return { pos: fallAt(track.start, track.air.dir, s), visible: s >= 0, arrived: false };
  }
  const t0 = track.air?.tSplash ?? 0;
  const u = Math.min(1, Math.max(0, (t - t0) / (track.tEnd - t0)));
  const pos: [number, number, number] = [
    track.start[0] + (track.end[0] - track.start[0]) * u,
    track.start[1] + (track.end[1] - track.start[1]) * u,
    track.start[2] + (track.end[2] - track.start[2]) * u,
  ];
  // Lo scoppio pieno consuma la carica; l'urto senza bolla la lascia sullo scafo;
  // il colpo a vuoto continua a scendere e sparisce.
  const visible = track.yield === "full" ? t < track.tEnd : track.yield === "mechanical" ? true : t < track.tEnd * 1.15;
  return { pos, visible, arrived: t >= track.tEnd };
}

/**
 * Raggio della bolla al tempo dallo scoppio τ (s). Primo ciclo dal modello (raggio
 * massimo e periodo); cicli successivi con i rapporti TNT di Swift & Decius
 * (periodo ×0,744 e ×0,63; raggio ×0,676 e ×0,52). Profilo nel ciclo (resa):
 * espansione rapida, collasso brusco, minimo al 12% del massimo.
 */
export function bubbleRadius(track: ChargeTrack, tau: number) {
  const c = bubbleCycle(track, tau);
  if (!c) return 0;
  const amp = track.bubbleR * CYCLE_RADIUS[c.k];
  return Math.max(0.12 * amp, amp * Math.pow(Math.sin(Math.PI * c.u), 0.55));
}

/** Ciclo corrente (0, 1, 2) e frazione del ciclo, o null fuori dai cicli. */
export function bubbleCycle(track: ChargeTrack, tau: number) {
  if (track.yield !== "full" || tau < 0 || track.periodS <= 0) return null;
  // Bolla che sfoga in aria: dopo il primo massimo il gas è uscito, non ci sono altri cicli.
  if (track.vents && tau >= track.periodS * 0.6) return null;
  let t = tau;
  for (let k = 0; k < BUBBLE_CYCLES; k++) {
    const T = track.periodS * CYCLE_PERIOD[k];
    if (t < T) return { k, u: t / T, T };
    t -= T;
  }
  return null;
}

/**
 * Risalita della bolla: Δz₁ al primo minimo con il profilo di Riley (eq. 6), metà di Δz₁
 * in più al secondo minimo (Brainard 2015), un quarto nel terzo ciclo (estrapolazione).
 */
export function bubbleRise(track: ChargeTrack, tau: number) {
  const c = bubbleCycle(track, tau);
  const r = track.rise1;
  if (!c) return tau > 0 && track.yield === "full" ? r * 1.75 : 0;
  if (c.k === 0) return r * migrationProfile(c.u);
  if (c.k === 1) return r * (1 + 0.5 * c.u);
  return r * (1.5 + 0.25 * c.u);
}

/** Primo collasso della bolla (impulso di bolla, getto), secondi reali. */
export function firstCollapse(track: ChargeTrack) {
  return track.yield === "full" && track.periodS > 0 ? track.tEnd + track.periodS : null;
}

/** Frazione del locale peggiore allagata al tempo reale t (con aria intrappolata). */
export function floodFraction(result: SimResult, tl: Timeline, t: number) {
  const seg = tl.segments.find((s) => s.id === "allagamento");
  if (!seg || result.flood.dry) return 0;
  const i = result.flood.rows.findIndex((r) => r.name === result.flood.worstName);
  return rowFills(tl.hydro, result, t)[i] ?? 0;
}

/**
 * Istante di `next` che corrisponde a `d` in `prev`: stessa fase, stessa frazione. Se la fase
 * non c'è più (per esempio il battello non imbarca più acqua) si va alla fine; se si era
 * alla fine, si resta alla fine.
 */
export function samePhase(prev: Timeline, next: Timeline, d: number) {
  if (d >= prev.duration - 1e-3) return next.duration;
  const s = segmentAt(prev, d);
  const m = next.segments.find((x) => x.id === s.id);
  if (!m) return next.duration;
  return m.d0 + ((d - s.d0) / Math.max(1e-6, s.d1 - s.d0)) * (m.d1 - m.d0);
}
