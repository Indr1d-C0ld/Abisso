import { L } from "@/i18n/lang";
import type { Boat, Family } from "@/data/types";
import {
  AFT_AT,
  blowSplit,
  FORE_AT,
  FULL_AHEAD_S,
  KN,
  NO_CREW,
  pipeFactor,
  PLANE_CLA,
  PLANE_CLMAX,
  PLANE_RATE,
  PLANE_RATE_HAND,
  PLANES,
  Plant,
  pumpM3s,
  REACT_S,
  SUCTION_LOST,
  TANK_ARM,
  surgeDrag,
  type CrewOrders,
  type Loss,
} from "@/sim/crew";
import { inflowM3s, type FloodRow, type SimResult } from "@/sim/model";
import { stationRadii } from "@/sim/shape";

/**
 * Fase 4: conseguenze idrostatiche dell'acqua imbarcata. Ricostruzione, non verdetto: il
 * verdetto resta l'indice del modello di danno. Fonti e stato in docs/FONTI-CONSEGUENZE.md.
 *
 *  - Peso: acqua di mare nei locali, con l'aria intrappolata e la pressione della quota del
 *    momento, contro la spinta che l'equipaggio recupera soffiando le zavorre e pompando.
 *  - Assetto: in immersione non c'è piano di galleggiamento; il momento raddrizzante è
 *    Δ g BG sin θ, quindi da fermo tan θ = Σ wᵢ xᵢ / (Δ BG).
 *  - Moto nel piano verticale: avanzamento, affondata e beccheggio, con resistenza di forma,
 *    massa virtuale 2 Δ, portanza di scafo e timoni quando il battello cammina.
 *  - Collasso: superata la quota di collasso di calcolo, implosione.
 */

export const RHO_SEA = 1025;
export const G = 9.81;

/**
 * Distanza centro di carena–baricentro in immersione, m (in immersione GM = BG).
 * XXI: altezza metacentrica specificata, minimo 320 mm in immersione e 290 mm in
 * superficie (Portsmouth 1946, 2G-21 S29, p. 5). Per le altre classi i manuali tedeschi
 * danno solo rapporti (valori assoluti «nei documenti segreti») e il rapporto sul IXC
 * dichiara il dato non disponibile: si usa lo stesso ordine di grandezza del XXI.
 */
export const BG_M: Record<Family, { m: number; source: string; verified: boolean }> = {
  II: { m: 0.25, source: L("stima sull'ordine del XXI", "estimate of the same order as the XXI"), verified: false },
  VII: { m: 0.3, source: L("stima sull'ordine del XXI", "estimate of the same order as the XXI"), verified: false },
  IX: { m: 0.3, source: L("stima sull'ordine del XXI", "estimate of the same order as the XXI"), verified: false },
  XB: { m: 0.3, source: L("stima sull'ordine del XXI", "estimate of the same order as the XXI"), verified: false },
  XXI: { m: 0.32, source: L("Portsmouth 1946: minimo di specifica 320 mm", "Portsmouth 1946: specified minimum 320 mm"), verified: true },
};

/**
 * Aria compressa a bordo ridotta a 1 at, m³. VIIC: 12 bombole da 325 l (3,9 m³) a 205 at
 * (M.Dv. 371,181, Vorläufige U-Boots-Angaben Typ VIIC, 1940, §III.4.c). Le altre classi
 * scalate con il dislocamento in immersione: stima.
 */
const VIIC_AIR_M3 = 3.9 * 205;
export const AIR_FREE_M3: Record<Family, { m3: number; source: string; verified: boolean }> = {
  II: { m3: VIIC_AIR_M3 * (364 / 871), source: L("scalata dal VIIC con il dislocamento", "scaled from the VIIC by displacement"), verified: false },
  VII: { m3: VIIC_AIR_M3, source: L("M.Dv. 371,181 (1940): 12 × 325 l a 205 at", "M.Dv. 371,181 (1940): 12 × 325 l at 205 at"), verified: true },
  IX: { m3: VIIC_AIR_M3 * (1232 / 871), source: L("scalata dal VIIC con il dislocamento", "scaled from the VIIC by displacement"), verified: false },
  XB: { m3: VIIC_AIR_M3 * (2177 / 871), source: L("scalata dal VIIC con il dislocamento", "scaled from the VIIC by displacement"), verified: false },
  XXI: { m3: VIIC_AIR_M3 * (1819 / 871), source: L("scalata dal VIIC con il dislocamento", "scaled from the VIIC by displacement"), verified: false },
};

/**
 * Resistenza del cilindro di traverso a Re 10⁶–10⁷ (supercritico): Cd ≈ 0,52–0,54
 * (Jones, Cincotta & Walker, NASA 1969). Di punta: stima, nessuna fonte.
 */
export const CD_SIDE = 0.53;
export const CD_END = 0.3;
/** Tempo prima che l'equipaggio soffi le zavorre, s (ipotesi dichiarata). */
export const BLOW_DELAY_S = 25;
/** Rateo di soffiatura, tonnellate di spinta al secondo (ipotesi dichiarata). */
export const BLOW_RATE_TPS = 2;
/**
 * Durata della compressione del Druckkörper all'implosione: 37 ms per lo Scorpion
 * (Rule 2018, p. 3). Segue la pulsazione della bolla d'aria, 0,224 s per lo stesso caso.
 */
export const IMPLOSION_S = 0.037;
export const IMPLOSION_BUBBLE_S = 0.224;
/** Soglie dell'emersione d'emergenza (ipotesi di condotta). */
export const EMERGENCY_FRACTION = 0.6;
export const EMERGENCY_SINK_M = 15;
/** Assestamento in superficie dopo l'emersione, s (resa). */
export const SETTLE_S = 20;
/**
 * Derivate idrodinamiche dello scafo nudo DARPA SUBOFF nel piano verticale, prove di Roddy (1990)
 * riportate da Kıyçak e Kınacı (2023, tab. 12): Y'v, N'v, Y'r, N'r, uguali nei due piani perché
 * lo scafo è di rivoluzione. Adimensionali con ½ρL²U e ½ρL³U. Il SUBOFF è tozzo: per la teoria
 * dei corpi snelli il momento di Munk va come il volume, quindi si scalano con ∇/L³ (ricostruito).
 */
export const HULL_Z_W = -0.005948;
export const HULL_M_W = 0.012795;
export const HULL_Z_Q = -0.001811;
export const HULL_M_Q = -0.001597;
/** Volume del SUBOFF nudo ricavato dalle misure della tab. 1 (circa 0,70 m³), su L³. */
export const SUBOFF_FULLNESS = 0.699 / 4.261 ** 3;
/** Raggio d'inerzia longitudinale, frazione della lunghezza (ipotesi). */
export const GYRATION = 0.24;
/** Assetto massimo che l'equipaggio cerca: le regole tedesche fermano la correzione a 10–15°. */
export const PITCH_ORDER = (10 * Math.PI) / 180;
/** Oltre questa prua bassa, con acqua a bordo, si fermano i motori (regole d'immersione, §255). */
export const STOP_PITCH = (-15 * Math.PI) / 180;
/**
 * Spinta oltre il peso dell'acqua con cui si risale, t (ipotesi). Le casse si soffiavano solo quanto
 * serve a far uscire la torretta, e si finiva a galla con i gas di scarico (note ai KTB, Diving).
 */
export const SURFACE_LIFT_T = 30;
/** Quanto l'ingegnere anticipa il beccheggio soffiando, frazione dello smorzamento critico (ipotesi). */
export const TRIM_DAMPING = 1;
/** Passo dell'integrazione, s: con 0,1 nessun caso di prova cambia esito, i tempi si spostano di pochi secondi. */
const STEP_S = 0.25;
/** Assetto massimo rappresentato, rad. */
export const PITCH_MAX = (75 * Math.PI) / 180;

export type HydroSample = {
  /** Secondi reali dall'inizio dell'allagamento. */
  t: number;
  waterT: number;
  blownT: number;
  /** Peso netto, t (positivo = il battello scende). */
  netT: number;
  momentTm: number;
  /** Assetto, rad: prua in su positiva. */
  pitch: number;
  /** Quota dell'asse, m. */
  depth: number;
  /** Velocità verticale, m/s (positiva verso il fondo). */
  vz: number;
  /** Velocità di avanzamento, m/s. */
  speed: number;
  /** Angoli dei timoni, rad: positivo se la coppia spinge in su. */
  fore: number;
  aft: number;
  /** Acqua espulsa dalle pompe: portata, m³/h, e totale, t. */
  pumpM3h: number;
  pumpedT: number;
  /** Riempimento di ogni locale aperto, frazione del volume, nell'ordine di `flood.rows`. */
  fills: number[];
};

export type HydroTrack = {
  /** Inizio dell'allagamento, secondi reali dal lancio. */
  t0: number;
  samples: HydroSample[];
  /** Secondi reali dall'inizio dell'allagamento all'implosione, o null. */
  tCollapse: number | null;
  /** Secondi reali all'emersione, o null. */
  tSurface: number | null;
  /** Quota dell'asse a battello emerso. */
  surfacedDepth: number;
  collapseM: number;
  /** Il battello era già oltre il collasso prima dello scoppio. */
  already: boolean;
  /** Lo scoppio trova il battello già a galla. */
  afloat: boolean;
  /** Affonda da galla: secondi reali dall'inizio dell'allagamento a quando la riserva è finita, o null. */
  tFounder: number | null;
  /** Durata reale coperta. */
  span: number;
  /** Che cosa ha smesso di funzionare, e quando. */
  losses: Loss[];
  crew: CrewOrders;
};

export function pAbsBar(depth: number) {
  return Math.max(0, depth) * 0.1005 + 1.013;
}

/** Spinta recuperabile soffiando a quota `depth`, t: limitata dalle casse e dall'aria. */
export function blowCapacityT(boat: Boat, depth: number) {
  const tanks = Math.max(0, boat.dispSub - boat.dispSurf);
  const air = (AIR_FREE_M3[boat.family].m3 / pAbsBar(depth)) * (RHO_SEA / 1000);
  return Math.min(tanks, air);
}

/** Resistenza per unità di pressione dinamica (Cd·A), m², con assetto θ. */
export function dragArea(boat: Boat, pitch: number) {
  const d = boat.beam;
  return CD_SIDE * boat.loa * d * Math.abs(Math.cos(pitch)) + CD_END * ((Math.PI * d * d) / 4) * Math.abs(Math.sin(pitch));
}

export function pitchOf(momentTm: number, dispT: number, bg: number) {
  const a = Math.atan(momentTm / Math.max(1, dispT * bg));
  return Math.max(-PITCH_MAX, Math.min(PITCH_MAX, a));
}

type Room = { w: number; fill: number; row: FloodRow; beam: number };

/**
 * Momento dei pesi imbarcati a un dato assetto, t·m (positivo a prora) [USNA EN400, cap. 10: in
 * immersione Δ·BG·tan θ = w·x per ogni angolo, B fisso nello scafo]. Ricostruito: l'acqua
 * libera scorre verso la paratia bassa (spostamento i_L / v · tan θ, al più un terzo del locale).
 */
function weightMoment(rooms: Room[], pitch: number) {
  const tan = Math.abs(Math.tan(pitch));
  let m = 0;
  for (const r of rooms) {
    if (r.w <= 0) continue;
    m += r.w * r.row.xMid;
    if (r.fill > 0.97 || tan < 1e-9) continue;
    const l = r.row.lengthM;
    const v = r.w / (RHO_SEA / 1000);
    // Se la prua scende (θ < 0) l'acqua va verso +x.
    m -= Math.sign(pitch) * r.w * Math.min(l / 3, ((r.beam * l * l * l) / 12 / Math.max(0.1, v)) * tan);
  }
  return m;
}

/** Braccio raddrizzante, t·m per unità di sin θ: Δ·BG più il peso aggiunto sotto B (ricostruito). */
function rightingTm(rooms: Room[], dispT: number, bg: number, r: number) {
  return rooms.reduce((s, p) => s + p.w * r * (1 - p.fill) * 0.8, dispT * bg);
}

const clampTo = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function emptyTrack(boat: Boat, depth: number, t0: number, already: boolean, crew: CrewOrders): HydroTrack {
  return {
    t0,
    samples: [{ t: 0, waterT: 0, blownT: 0, netT: 0, momentTm: 0, pitch: 0, depth, vz: 0, speed: 0, fore: 0, aft: 0, pumpM3h: 0, pumpedT: 0, fills: [] }],
    tCollapse: already ? 0 : null,
    tSurface: null,
    surfacedDepth: surfacedDepth(boat),
    collapseM: boat.collapseM,
    already,
    afloat: depth <= surfacedDepth(boat) + AFLOAT_M,
    tFounder: null,
    span: 0,
    losses: [],
    crew,
  };
}

/**
 * Quota dell'asse del Druckkörper a battello emerso: pescaggio meno altezza dell'asse sulla
 * chiglia (quella dello scafo di calcolo). L'acqua ancora a bordo lo affonda di
 * w / (ρ A), con lo stesso piano d'acqua di 0,7 L B usato per l'assetto (ricostruito).
 */
export const AFLOAT_M = 0.5;
export function surfacedDepth(boat: Boat, waterT = 0) {
  const keel = stationRadii(boat, 0.5).ry;
  const tPerM = 0.7 * boat.loa * boat.beam * (RHO_SEA / 1000);
  return Math.max(0.5, boat.draft - keel) + waterT / tPerM;
}

/** Quanto manca alla quota di galleggiamento quando il battello si dice emerso: coperta a pelo d'acqua, m. */
export const AWASH_M = 1;

/**
 * Le sezioni che escono dall'acqua non galleggiano più: pesano. È questo che ferma un battello che
 * viene su inclinato e gli rimette in piano lo scafo. Volume ripartito come le sezioni dello scafo.
 */
export function hullStations(boat: Boat) {
  const n = 21;
  const raw = Array.from({ length: n }, (_, i) => {
    const f = (i + 0.5) / n;
    const s = stationRadii(boat, f);
    return { x: (f - 0.5) * boat.loa, r: s.ry, v: s.rx * s.ry };
  });
  const sum = raw.reduce((a, s) => a + s.v, 0);
  return raw.map((s) => ({ ...s, t: (boat.dispSub * s.v) / sum }));
}

/** Spinta persa dalle parti emerse, t, e suo momento attorno al centro, t·m. */
export function emergedLoss(st: ReturnType<typeof hullStations>, depth: number, pitch: number) {
  const sin = Math.sin(pitch);
  let t = 0;
  let tm = 0;
  for (const s of st) {
    const c = (depth - s.x * sin) / s.r;
    if (c >= 1) continue;
    const k = Math.max(-1, c);
    const lost = (s.t * (Math.acos(k) - k * Math.sqrt(1 - k * k))) / Math.PI;
    t += lost;
    tm += lost * s.x;
  }
  return { t, tm };
}

/**
 * Integra peso, assetto e quota dall'inizio dell'allagamento per `spanS` secondi reali. Con
 * `crew` l'equipaggio pompa, governa e mette in moto; senza, soffia soltanto e il battello è fermo.
 */
export function hydroTrack(boat: Boat, result: SimResult, depth0: number, t0: number, spanS: number, crew: CrewOrders = NO_CREW): HydroTrack {
  if (depth0 > boat.collapseM) return emptyTrack(boat, depth0, t0, true, crew);
  const rows = result.flood.rows;
  if (result.flood.dry || !rows.length || spanS <= 0) return emptyTrack(boat, depth0, t0, false, crew);
  const disp = boat.dispSub;
  const bg = BG_M[boat.family].m;
  const kg = disp * 1000;
  const mSurge = 1.05 * kg;
  const mHeave = 2 * kg;
  const inertia = 2 * kg * (GYRATION * boat.loa) ** 2;
  const slender = disp / (RHO_SEA / 1000) / boat.loa ** 3 / SUBOFF_FULLNESS;
  const qL2 = 0.5 * RHO_SEA * boat.loa ** 2 * slender;
  const crossflow = 0.5 * RHO_SEA * CD_SIDE * boat.loa * boat.beam;
  const pitchDrag = (0.5 * RHO_SEA * CD_SIDE * boat.beam * boat.loa ** 4) / 32;
  const surge = surgeDrag(boat);
  const uMax = boat.speedSub * KN;
  const planes = PLANES[boat.family];
  const plant = new Plant(result);
  const stations = hullStations(boat);
  const steps = 800;
  const dt = spanS / steps;
  const out: HydroSample[] = [];
  let top = surfacedDepth(boat);
  let depth = depth0;
  let u = crew.drive ? Math.min(uMax, crew.speedKn * KN) : 0;
  let w = 0;
  let q = 0;
  let pitch = 0;
  let vz = 0;
  let blown = 0;
  let fore = 0;
  let aft = 0;
  let pumped = 0;
  let fullAhead = 0;
  /** Momento della spinta soffiata, t·m: l'aria va da una cassa all'altra al ritmo di soffiatura. */
  let air = 0;
  const vol = rows.map(() => 0);
  let tCollapse: number | null = null;
  let tSurface: number | null = null;
  let emergency = false;
  let stopped = false;
  let hurry = false;
  let broke = false;
  // Battello sorpreso in superficie: le casse sono già vuote. Galleggia finché l'acqua non
  // consuma la riserva di spinta (dislocamento immerso meno emerso), poi affonda e non ha
  // altra aria utile da soffiare: la spinta delle casse c'era già tutta.
  const afloat = depth0 <= top + AFLOAT_M;
  const reserve = boat.dispSub - boat.dispSurf;
  const lift = depth0 - top;
  const bml = (0.7 * boat.beam * boat.loa ** 3) / 12 / (boat.dispSurf / (RHO_SEA / 1000));
  let tFounder: number | null = null;
  const rate = rows.map(() => 0);

  /** Portata delle pompe spartita fra i locali, m³/s: prima le falle più piccole, che si possono vincere. */
  const share = (inflow: number[]) => {
    rate.fill(0);
    let left = 1;
    const order = rows.map((_, i) => i).sort((a, b) => inflow[a] - inflow[b]);
    for (const i of order) {
      if (left <= 0) break;
      const far = rows[i].id !== "centrale" && Math.abs(pitch) > SUCTION_LOST;
      const cap = far ? 0 : pumpM3s(boat.family, depth) * pipeFactor(rows[i].xMid, depth);
      if (cap <= 0) continue;
      // A sentina quasi asciutta la pompa segue l'acqua che entra; altrimenti lavora a piena portata.
      const use = Math.min(cap * left, vol[i] > 0.02 * rows[i].volumeM3 ? cap : inflow[i]);
      rate[i] = use;
      left -= use / cap;
    }
  };

  for (let k = 0; k <= steps; k++) {
    const t = k * dt;
    const rooms: Room[] = rows.map((row, i) => {
      const fill = vol[i] / row.volumeM3;
      const half = Math.acos(clampTo(1 - 2 * fill, -1, 1));
      return { row, fill, w: vol[i] * (RHO_SEA / 1000), beam: 2 * row.radiusM * Math.sin(half) };
    });
    let water = rooms.reduce((s, r) => s + r.w, 0);
    const moment = rooms.reduce((s, r) => s + r.w * r.row.xMid, 0);
    if (crew.pumps || crew.drive) plant.update(rooms.map((r) => r.fill), t);
    const pumping = crew.pumps && plant.pumps && t >= REACT_S;
    if (pumping) share(rows.map((r, i) => inflowM3s(r.holeCm2 / 1e4, r.volumeM3, vol[i], depth)));
    else rate.fill(0);
    const sample = (): HydroSample => ({
      t,
      waterT: water,
      blownT: blown,
      netT: water - blown,
      momentTm: moment,
      pitch,
      depth,
      vz,
      speed: u,
      fore,
      aft,
      pumpM3h: rate.reduce((s, r) => s + r, 0) * 3600,
      pumpedT: pumped,
      fills: rooms.map((r) => r.fill),
    });
    const flood = (h: number) => {
      water = 0;
      rows.forEach((r, i) => {
        const got = vol[i] + inflowM3s(r.holeCm2 / 1e4, r.volumeM3, vol[i], depth) * h;
        const sent = Math.min(got, rate[i] * h);
        pumped += sent * (RHO_SEA / 1000);
        vol[i] = got - sent;
        rooms[i].w = vol[i] * (RHO_SEA / 1000);
        water += rooms[i].w;
      });
    };

    if (afloat && tFounder === null) {
      if (water <= reserve) {
        // Il pelo dell'acqua raddrizza: assetto dal braccio metacentrico longitudinale.
        depth = surfacedDepth(boat, water) + lift;
        pitch = pitchOf(-moment, boat.dispSurf + water, bml);
        vz = 0;
        u = 0;
        out.push({ ...sample(), netT: 0 });
        const n = Math.max(1, Math.ceil(dt / 0.5));
        for (let j = 0; j < n; j++) flood(dt / n);
        continue;
      }
      tFounder = t;
      blown = reserve;
    }
    // L'equipaggio soffia dopo un ritardo. Con danno contenuto compensa il peso e resta
    // sotto (in caccia non si emerge per scelta), sfiatando quando le pompe alleggeriscono.
    // Soffia tutto ciò che casse e aria consentono quando il modello impone l'emersione (grave
    // o perdita) oppure quando non riesce più a tenere la quota: acqua oltre EMERGENCY_FRACTION
    // della spinta recuperabile, o battello sceso di EMERGENCY_SINK_M. Ipotesi di condotta.
    const blowing = t > BLOW_DELAY_S && !afloat;
    const cap = blowCapacityT(boat, depth);
    if (blowing && (water > EMERGENCY_FRACTION * cap || depth > depth0 + EMERGENCY_SINK_M)) emergency = true;
    const surfacing = result.forcedSurface || emergency;
    out.push(sample());
    top = surfacedDepth(boat, water);

    // Sottopassi: Eulero semi-implicito stabile solo con passi brevi rispetto al tempo di
    // rilassamento delle velocità (qualche secondo).
    const sub = Math.max(1, Math.ceil(dt / STEP_S));
    const h = dt / sub;
    const righting = rightingTm(rooms, disp + water, bg, boat.phDiameter / 2) * 1000 * G;
    const planeRate = plant.power ? PLANE_RATE : PLANE_RATE_HAND;
    for (let j = 0; j < sub; j++) {
      flood(h);
      if (blowing) {
        // Chi governa soffia quanto basta a risalire e tiene il resto per l'assetto; se il battello
        // continua a scendere, o se nessuno governa, soffia tutto.
        // Rotta la superficie, le casse si vuotano del tutto con i gas di scarico.
        const enough = crew.drive && !broke && depth <= depth0 + EMERGENCY_SINK_M ? water + SURFACE_LIFT_T : cap;
        const goal = Math.min(cap, surfacing ? enough : water);
        blown += clampTo(goal - blown, surfacing ? 0 : -BLOW_RATE_TPS * h, BLOW_RATE_TPS * h);
      }
      const emerged = afloat && tFounder === null ? { t: 0, tm: 0 } : emergedLoss(stations, depth, pitch);
      if (emerged.t > 1) broke = true;
      const net = (water - blown + emerged.t) * 1000 * G;
      let tm = weightMoment(rooms, pitch);
      if (crew.drive && blowing) {
        const stiff = righting / 1000 / G;
        const goal = blowSplit(boat, blown, tm - stiff * (pitch - (surfacing ? PITCH_ORDER : 0)) - TRIM_DAMPING * Math.sqrt((stiff * inertia) / 1000 / G) * q).momentTm;
        const step = BLOW_RATE_TPS * TANK_ARM * boat.loa * h;
        air += clampTo(goal - air, -step, step);
        tm -= air;
      }
      tm += emerged.tm;

      // Ordini: motori e timoni.
      let thrust = 0;
      const err = surfacing ? depth - top : depth - depth0;
      if (crew.drive && t >= REACT_S) {
        // Per risalire si tiene la prua alta fin quasi in superficie; a quota si smorza anche la velocità.
        const damp = surfacing ? 0 : 1;
        const order = clampTo(0.02 * err + 0.15 * damp * vz, -PITCH_ORDER, PITCH_ORDER);
        const at = plant.station && plant.aft ? clampTo(-(2 * (order - pitch) - 14 * q), -planes.aftUp, planes.aftDown) : 0;
        const fo = plant.station && plant.fore ? clampTo(0.1 * err + 0.6 * damp * vz, -planes.foreMax, planes.foreMax) : 0;
        aft += clampTo(at - aft, -planeRate * h, planeRate * h);
        fore += clampTo(fo - fore, -planeRate * h, planeRate * h);
        // Prua molto bassa con acqua a bordo: motori fermi. Pesante, appoppato o fuori quota:
        // tutta forza. Altrimenti si resta all'andatura di prima, per non farsi sentire.
        stopped = pitch < (stopped ? STOP_PITCH / 2 : STOP_PITCH);
        if (surfacing || err > 2 || Math.abs(pitch) > 0.14) hurry = true;
        else if (err < 0.5 && Math.abs(pitch) < 0.05) hurry = false;
        const full = hurry && fullAhead < FULL_AHEAD_S;
        if (full) fullAhead += h;
        // In emersione, quando già sale, si passa a tre quarti di forza (regole d'immersione, §205).
        const cruise = Math.min(uMax, crew.speedKn * KN);
        const ordered = full ? Math.max(cruise, (surfacing && vz < 0 ? 0.75 : 1) * uMax) : cruise;
        if (plant.motors && !stopped) thrust = surge * ordered ** 2;
      } else if (crew.drive && plant.motors) thrust = surge * Math.min(uMax, crew.speedKn * KN) ** 2;

      // Forze nel riferimento del battello: x a prora, z in basso, assetto positivo a prua alta.
      const sin = Math.sin(pitch);
      const cos = Math.cos(pitch);
      const dyn = 0.5 * RHO_SEA * u * Math.abs(u);
      const lift = (area: number, x: number, angle: number) =>
        dyn * area * clampTo(PLANE_CLA * (angle + (w - x * q) / Math.max(0.5, Math.abs(u))), -PLANE_CLMAX, PLANE_CLMAX);
      const xf = FORE_AT * boat.loa;
      const xa = AFT_AT * boat.loa;
      const lf = crew.drive && plant.fore ? lift(planes.fore, xf, fore) : 0;
      const la = crew.drive && plant.aft ? lift(planes.aft, xa, aft) : 0;
      const fz = net * cos + qL2 * (Math.abs(u) * HULL_Z_W * w + u * HULL_Z_Q * boat.loa * q) - crossflow * w * Math.abs(w) - lf - la;
      const my =
        -tm * 1000 * G * cos -
        righting * sin +
        qL2 * boat.loa * (u * HULL_M_W * w + Math.abs(u) * HULL_M_Q * boat.loa * q) -
        pitchDrag * q * Math.abs(q) +
        lf * xf +
        la * xa;
      u += ((thrust - net * sin - surge * u * Math.abs(u)) / mSurge) * h;
      w += ((fz + mSurge * u * q) / mHeave) * h;
      q += (my / inertia) * h;
      pitch += q * h;
      if (Math.abs(pitch) > PITCH_MAX) {
        pitch = Math.sign(pitch) * PITCH_MAX;
        q = 0;
      }
      vz = w * cos - u * sin;
      depth += vz * h;
      if (depth >= boat.collapseM) {
        depth = boat.collapseM;
        tCollapse = t + (j + 1) * h;
        break;
      }
      if (depth <= top + AWASH_M && !afloat) {
        tSurface = t + (j + 1) * h;
        break;
      }
    }
    // L'evento (collasso o emersione) cade fra due campioni: si registra all'istante esatto.
    const tEvent = tCollapse ?? tSurface;
    if (tEvent !== null) {
      out.push({ ...sample(), t: tEvent, vz: tSurface !== null ? 0 : vz });
      break;
    }
  }
  // In superficie torna il piano di galleggiamento: BM_L ≈ I_wp / V, con un piano
  // d'acqua di 0,7 L B (ricostruito, ordine di grandezza). L'assetto si riduce a pochi
  // gradi in una ventina di secondi; il battello resta appesantito.
  if (tSurface !== null) {
    const s0 = out[out.length - 1];
    const target = pitchOf(-s0.momentTm, boat.dispSurf + s0.waterT, bml);
    const end = surfacedDepth(boat, s0.waterT);
    for (let k = 1; k <= 20; k++) {
      const v = k / 20;
      const e = v * v * (3 - 2 * v);
      const mix = (a: number, b: number) => a + (b - a) * e;
      out.push({ ...s0, t: tSurface + v * SETTLE_S, pitch: mix(s0.pitch, target), depth: mix(s0.depth, end), speed: mix(s0.speed, 0), fore: mix(s0.fore, 0), aft: mix(s0.aft, 0), pumpM3h: 0, vz: 0 });
    }
    top = end;
  }
  const last = out[out.length - 1];
  return {
    t0,
    samples: out,
    tCollapse,
    tSurface,
    surfacedDepth: top,
    collapseM: boat.collapseM,
    already: false,
    afloat,
    tFounder,
    span: tCollapse ?? (tSurface !== null ? tSurface + SETTLE_S : last.t),
    losses: plant.losses,
    crew,
  };
}

/** Stato idrostatico a un tempo reale dal lancio (interpolato, costante fuori dall'intervallo). */
export function hydroAt(track: HydroTrack, tReal: number): HydroSample {
  const s = track.samples;
  const t = tReal - track.t0;
  if (t <= s[0].t) return { ...s[0], pitch: 0, waterT: 0, netT: 0, blownT: 0, vz: 0, pumpM3h: 0, fills: s[0].fills.map(() => 0) };
  const last = s[s.length - 1];
  if (t >= last.t) return last;
  // I campioni sono in ordine: ricerca per bisezione.
  let lo = 0;
  let hi = s.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (s[m].t < t) lo = m;
    else hi = m;
  }
  const a = s[lo];
  const b = s[hi];
  const u = (t - a.t) / Math.max(1e-9, b.t - a.t);
  const l = (x: number, y: number) => x + u * (y - x);
  return {
    t,
    waterT: l(a.waterT, b.waterT),
    blownT: l(a.blownT, b.blownT),
    netT: l(a.netT, b.netT),
    momentTm: l(a.momentTm, b.momentTm),
    pitch: l(a.pitch, b.pitch),
    depth: l(a.depth, b.depth),
    vz: l(a.vz, b.vz),
    speed: l(a.speed, b.speed),
    fore: l(a.fore, b.fore),
    aft: l(a.aft, b.aft),
    pumpM3h: l(a.pumpM3h, b.pumpM3h),
    pumpedT: l(a.pumpedT, b.pumpedT),
    fills: a.fills.map((f, i) => l(f, b.fills[i])),
  };
}

/** Riempimenti dei locali a un tempo reale dal lancio. Dopo l'implosione, tutto pieno. */
export function rowFills(track: HydroTrack, result: SimResult, tReal: number) {
  const crushed = track.tCollapse !== null && tReal - track.t0 >= track.tCollapse;
  const { fills } = hydroAt(track, tReal);
  return result.flood.rows.map((_, i) => (crushed ? 0.97 : (fills[i] ?? 0)));
}

/**
 * Cloro nel locale batterie, 0–1 (intensità di resa): compare quando l'acqua di mare
 * raggiunge le celle sotto il pagliolo e cresce nei minuti successivi. `row` è l'indice in `flood.rows`.
 */
export const CELLS_WET_FILL = 0.12;
export const CHLORINE_RAMP_S = 120;
export function chlorineAt(row: number, track: HydroTrack, tReal: number) {
  const t = clampTo(tReal - track.t0, 0, track.span);
  const wet = track.samples.find((s) => (s.fills[row] ?? 0) >= CELLS_WET_FILL);
  if (!wet || t < wet.t) return 0;
  return Math.min(1, 0.25 + (t - wet.t) / CHLORINE_RAMP_S);
}

/** Fase dell'implosione: (t − t_collasso) / durata, oppure −1 se non c'è (o non ancora). */
export function implosionPhase(track: HydroTrack, tReal: number) {
  if (track.tCollapse === null) return -1;
  const u = (tReal - (track.t0 + track.tCollapse)) / IMPLOSION_S;
  return u < 0 ? -1 : u;
}

/** Cedimento del Druckkörper, 0–1 (forma di resa nello shader). */
export function crushAt(track: HydroTrack, tReal: number) {
  const u = implosionPhase(track, tReal);
  if (u < 0) return 0;
  const x = Math.min(1, u);
  return x * x * (3 - 2 * x);
}

/**
 * Risalita delle gocce di nafta (peso specifico 0,842, U-570 British Report): legge di
 * Johansen fra Stokes e Cd = 0,44 (Nordam et al. 2020, §4.1). Gocce di 2 mm: 7,6 cm/s.
 * Il diametro è un'ipotesi: 1 mm darebbe 3,6 cm/s, 5 mm 15 cm/s.
 */
export function dropletRiseMps(dM: number, rhoOil = 842, rhoSea = RHO_SEA, nu = 1.35e-6) {
  const gp = (G * (rhoSea - rhoOil)) / rhoSea;
  const v1 = (gp * dM * dM) / (18 * nu);
  const v2 = Math.sqrt((8 * gp * (dM / 2)) / (3 * 0.44));
  return 1 / (1 / v1 + 1 / v2);
}
export const OIL_DROPLET_M = 0.002;
export const OIL_RISE_MPS = dropletRiseMps(OIL_DROPLET_M);
/** Secondi perché la nafta arrivi in superficie da `depth` metri. */
export function oilRiseS(depth: number) {
  return Math.max(0, depth) / OIL_RISE_MPS;
}
