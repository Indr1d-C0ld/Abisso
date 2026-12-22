import { L } from "@/i18n/lang";
import type { Boat, Family } from "@/data/types";
import type { FloodRow, SimResult } from "@/sim/model";

/**
 * Con che cosa l'equipaggio lotta per la quota: pompe di sentina, timoni di profondità,
 * motori elettrici e casse d'estremità. Solo dati e curve; l'integrazione nel tempo è in
 * src/sim/hydrostatics.ts. Fonti e stato di ogni valore in docs/FONTI-POMPE-TIMONI.md.
 */

const rad = Math.PI / 180;
/** Da litri al minuto a m³/s. */
const LPM = 1 / 60000;

/** Che cosa fa l'equipaggio, oltre a soffiare le casse. */
export type CrewOrders = {
  /** Pompe di sentina. */
  pumps: boolean;
  /** Motori, timoni di profondità e soffiatura delle casse dal lato pesante. */
  drive: boolean;
  /** Velocità al momento dello scoppio, nodi. */
  speedKn: number;
};
export const NO_CREW: CrewOrders = { pumps: false, drive: false, speedKn: 0 };

/** Che cosa è al lavoro, in poche parole. L'aria alle casse si soffia sempre. */
export function crewLabel(c: Pick<CrewOrders, "pumps" | "drive">) {
  if (c.pumps && c.drive) return L("Pompe, timoni e motori", "Pumps, planes and motors");
  if (c.pumps) return L("Solo pompe e aria", "Pumps and air only");
  if (c.drive) return L("Solo timoni, motori e aria", "Planes, motors and air only");
  return L("Solo aria alle casse", "Air into the tanks only");
}

/** Lo stesso caso con l'altra reazione: chi lotta contro chi soffia soltanto. */
export function otherCrew<T extends Pick<CrewOrders, "pumps" | "drive">>(c: T): T {
  const idle = !c.pumps && !c.drive;
  return { ...c, pumps: idle, drive: idle };
}

/** Prevalenza (m d'acqua) → portata totale delle pompe di centrale, litri al minuto. */
type Curve = [head: number, lpm: number][];

type PumpSet = { curve: Curve; source: string; verified: boolean };

/**
 * VIIC (M.Dv. 371,181, 1940): pompa principale 1300 l/min contro 15 m in parallelo, 500 contro
 * 105 m in serie, ausiliaria 358 l/min; le due modalità si equivalgono verso 57 m; l'ausiliaria
 * in serie alla principale dà il 40% in più oltre i 50 m. I 600 l/min a 57 m sono ricostruiti
 * dalla curva di una girante per i due punti dichiarati.
 */
const VIIC: Curve = [
  [15, 1300 + 358],
  [57, 600 * 1.4],
  [105, 500 * 1.4],
];
/** IXC (Skizzenbuch, tav. 17; Portsmouth 1946, 2G-9C S48-1): 120 e 40 m³/h, ausiliaria 18. */
const IXC: Curve = [
  [10, 2000 + 300],
  [57, 800 * 1.4],
  [105, 667 * 1.4],
];
const scaled = (c: Curve, k: number): Curve => c.map(([h, q]) => [h, q * k]);

export const PUMPS: Record<Family, PumpSet> = {
  II: { curve: scaled(VIIC, 328 / 871), source: L("portata scalata dal VIIC con il dislocamento", "capacity scaled from the VIIC by displacement"), verified: false },
  VII: { curve: VIIC, source: "M.Dv. 371,181 (1940)", verified: true },
  IX: { curve: IXC, source: L("Skizzenbuch IXC e Portsmouth 1946", "IXC Skizzenbuch and Portsmouth 1946"), verified: true },
  XB: { curve: IXC, source: L("assunte uguali a quelle del IXC", "assumed equal to those of the IXC"), verified: false },
  // Due pompe profonde da 101 gpm (88 misurati a 300 m) e una bassa da 308–440 gpm fino a 30 m.
  XXI: {
    curve: [
      [30, 1416 + 764],
      [35, 764],
      [300, 666],
    ],
    source: "Portsmouth 1946, 2G-21 S48-1",
    verified: true,
  },
};

/**
 * Oltre i 105 m le pompe del VII e del IX non vincono la pressione del mare. L'acqua di sentina
 * passa prima in una cassa di assetto messa in pressione (al più 14 at) e di lì fuori, con al più
 * 8 at di salto: si arriva a 22 at. In quel passaggio lavora la sola pompa ausiliaria.
 */
export const DIRECT_HEAD_M = 105;
export const STAGED_HEAD_M = 220;
const STAGED_LPM: Record<Family, number> = { II: 358 * (328 / 871), VII: 358, IX: 300, XB: 300, XXI: 0 };

function onCurve(c: Curve, h: number) {
  if (h <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    if (h <= c[i][0]) return c[i - 1][1] + ((h - c[i - 1][0]) / (c[i][0] - c[i - 1][0])) * (c[i][1] - c[i - 1][1]);
  }
  return 0;
}

/** Portata massima delle pompe a quota `depth`, m³/s, pescando in centrale. */
export function pumpM3s(family: Family, depth: number) {
  const h = Math.max(0, depth);
  const direct = onCurve(PUMPS[family].curve, h);
  if (direct > 0) return direct * LPM;
  return h <= STAGED_HEAD_M ? STAGED_LPM[family] * LPM : 0;
}

/**
 * Quota di portata che resta pescando lontano dalla centrale: le condotte strozzano la pompa alle
 * basse prevalenze (700 l/min da poppa e 550 da prua invece di 1300), non a quelle alte.
 */
export function pipeFactor(x: number, depth: number) {
  if (Math.abs(x) < 6) return 1;
  const low = x < 0 ? 700 / 1300 : 550 / 1300;
  const u = Math.min(1, Math.max(0, (depth - 15) / (57 - 15)));
  return low + u * (1 - low);
}

/** Oltre questo assetto le pompe di centrale perdono la presa nei locali lontani (ipotesi). */
export const SUCTION_LOST = 20 * rad;
/** Riempimento oltre il quale macchine e quadri di un locale sono sott'acqua (ipotesi). */
export const DROWNED_FILL = 0.35;
/** Dallo scoppio agli ordini ai motori e alle pompe, s (ipotesi). */
export const REACT_S = 10;

export type Planes = {
  /** Superficie totale della coppia, m². */
  fore: number;
  aft: number;
  /** Angoli massimi, rad: prora a salire e a scendere; poppa a salire (battello) e a scendere. */
  foreMax: number;
  aftUp: number;
  aftDown: number;
  source: string;
  verified: boolean;
};

const viicArea = (loa: number) => (loa / 67.1) ** 2;
export const PLANES: Record<Family, Planes> = {
  II: { fore: 4.8 * viicArea(42.7), aft: 4.5 * viicArea(42.7), foreMax: 30 * rad, aftUp: 25 * rad, aftDown: 35 * rad, source: L("scalati dal VIIC con la lunghezza", "scaled from the VIIC by length"), verified: false },
  VII: { fore: 4.8, aft: 4.5, foreMax: 30 * rad, aftUp: 25 * rad, aftDown: 35 * rad, source: "M.Dv. 371,181 (1940)", verified: true },
  IX: { fore: 5.68, aft: 5.12, foreMax: 25 * rad, aftUp: 30 * rad, aftDown: 30 * rad, source: "Portsmouth 1946, 2G-9C S22", verified: true },
  XB: { fore: 5.68 * (89.8 / 76.8) ** 2, aft: 5.12 * (89.8 / 76.8) ** 2, foreMax: 25 * rad, aftUp: 30 * rad, aftDown: 30 * rad, source: L("scalati dal IXC con la lunghezza", "scaled from the IXC by length"), verified: false },
  XXI: { fore: 4.385, aft: 5.964, foreMax: 28 * rad, aftUp: 28 * rad, aftDown: 28 * rad, source: "Portsmouth 1946, 2G-21 S22", verified: true },
};
/** Posizione delle coppie lungo lo scafo, frazione della lunghezza (letta sui modelli e sui piani). */
export const FORE_AT = 0.38;
export const AFT_AT = -0.43;
/** Da tutto a scendere a tutto a salire in 6 s (specifica del XXI); a mano un terzo (ipotesi). */
export const PLANE_RATE = (56 * rad) / 6;
export const PLANE_RATE_HAND = PLANE_RATE / 3;
/**
 * Portanza di un timone: allungamento 1,33 dalle misure del XXI, raddoppiato dallo specchio
 * dello scafo; formula di Helmbold per ali corte. Oltre lo stallo la portanza non cresce (ipotesi).
 */
const AR = 2 * 1.33;
export const PLANE_CLA = (2 * Math.PI * AR) / (2 + Math.sqrt(4 + AR * AR));
export const PLANE_CLMAX = 1.1;

/** Spinta massima verso l'alto delle due coppie a velocità `u` (m/s), t. */
export function planeLiftT(family: Family, u: number) {
  const p = PLANES[family];
  const cl = (max: number) => Math.min(PLANE_CLA * max, PLANE_CLMAX);
  return (0.5 * 1025 * u * u * (p.fore * cl(p.foreMax) + p.aft * cl(p.aftDown))) / 9810;
}

/** Potenza elettrica oraria totale, kW, e rendimento propulsivo (ipotesi) alla velocità massima. */
export const MOTOR_KW: Record<Family, { kw: number; source: string; verified: boolean }> = {
  II: { kw: 265, source: L("sintesi correnti: 2 × 180 PS", "current summaries: 2 × 180 PS"), verified: false },
  VII: { kw: 552, source: L("M.Dv. 371,181: 2 × 276 kW per 60 min", "M.Dv. 371,181: 2 × 276 kW for 60 min"), verified: true },
  IX: { kw: 736, source: L("sintesi correnti: 2 × 500 PS", "current summaries: 2 × 500 PS"), verified: false },
  XB: { kw: 809, source: L("sintesi correnti: 2 × 550 PS", "current summaries: 2 × 550 PS"), verified: false },
  XXI: { kw: 3684, source: "Portsmouth 1946: 2 × 2470 HP", verified: true },
};
export const PROP_EFF = 0.6;
export const KN = 0.514444;
/** Quanto regge la batteria a tutta forza: è il regime «di un'ora». */
export const FULL_AHEAD_S = 3600;

/** Resistenza all'avanzamento, N/(m/s)²: quella che i motori vincono alla velocità massima. */
export function surgeDrag(boat: Boat) {
  const u = boat.speedSub * KN;
  return (MOTOR_KW[boat.family].kw * 1000 * PROP_EFF) / u ** 3;
}

/**
 * Casse d'estremità del VIIC: n. 1 a poppa 31 t, n. 5 a prora 25,3 t, n. 3 al centro 47,75 t
 * (rapporto britannico su U-570). Le frazioni valgono per tutte le classi (stima).
 */
export const AFT_TANK = 31 / 104.05;
export const FORE_TANK = 25.3 / 104.05;
export const TANK_ARM = 0.41;

/** Spartizione della spinta soffiata: prima la cassa dal lato pesante, per raddrizzare. */
export function blowSplit(boat: Boat, blownT: number, weightMomentTm: number) {
  const reserve = Math.max(1, boat.dispSub - boat.dispSurf);
  const arm = TANK_ARM * boat.loa;
  const heavy = weightMomentTm >= 0 ? 1 : -1;
  const capHeavy = reserve * (heavy > 0 ? FORE_TANK : AFT_TANK);
  const capLight = reserve * (heavy > 0 ? AFT_TANK : FORE_TANK);
  const near = Math.min(capHeavy, blownT, Math.abs(weightMomentTm) / arm);
  const mid = reserve - capHeavy - capLight;
  // Piena la cassa centrale, il resto va alle estremità in parti uguali finché ci sta.
  let rest = Math.max(0, blownT - near - mid);
  const more = Math.min(rest / 2, capHeavy - near);
  const far = Math.min(capLight, rest - more);
  rest -= more + far;
  const h = Math.min(capHeavy, near + more + Math.max(0, rest));
  return { momentTm: heavy * arm * (h - far) };
}

export type LossWhat = "corrente" | "motori" | "timoni" | "timoni di prora" | "timoni di poppa" | "pompe";
/** `what` identifica la perdita nel codice; qui come si scrive. */
export const LOSS_LABEL: Record<LossWhat, string> = {
  corrente: L("corrente", "power"),
  motori: L("motori", "motors"),
  timoni: L("timoni", "hydroplanes"),
  "timoni di prora": L("timoni di prora", "bow planes"),
  "timoni di poppa": L("timoni di poppa", "stern planes"),
  pompe: L("pompe", "pumps"),
};
export type Loss = { what: LossWhat; why: string; t: number };

/** Che cosa funziona ancora, dato il danno e il riempimento dei locali. Ciò che si perde resta perso. */
export class Plant {
  power = true;
  motors = true;
  pumps = true;
  station = true;
  fore = true;
  aft = true;
  readonly losses: Loss[] = [];
  private readonly rows: FloodRow[];
  private readonly level: Map<string, string>;
  private readonly banks: string[];
  private readonly motorRoom: string;
  private readonly zone: Map<string, string>;

  constructor(result: SimResult) {
    this.rows = result.flood.rows;
    this.level = new Map(result.compartments.map((c) => [c.id, c.level]));
    this.banks = result.batteries.banks.map((b) => b.id);
    this.motorRoom = this.level.has("elettrici") ? "elettrici" : "poppa";
    this.zone = new Map(result.zones.map((z) => [z.id, z.level]));
  }

  private lose(key: "power" | "motors" | "pumps" | "station" | "fore" | "aft", what: LossWhat, why: string, t: number) {
    if (!this[key]) return;
    this[key] = false;
    this.losses.push({ what, why, t });
  }

  update(fills: number[], t: number) {
    const wet = (id: string) => (fills[this.rows.findIndex((r) => r.id === id)] ?? 0) > DROWNED_FILL;
    const broken = (id: string) => this.level.get(id) === "rottura";
    if (this.banks.length && this.banks.every((id) => broken(id) || wet(id)))
      this.lose("power", "corrente", this.banks.length > 1 ? L("entrambe le batterie fuori uso", "both batteries out of action") : L("la batteria è fuori uso", "the battery is out of action"), t);
    if (broken("centrale") || wet("centrale")) {
      const why = broken("centrale") ? L("centrale sfondata", "control room breached") : L("centrale allagata", "control room flooded");
      this.lose("pumps", "pompe", why, t);
      this.lose("station", "timoni", why, t);
    }
    if (!this.power) this.lose("pumps", "pompe", L("manca la corrente", "no electrical power"), t);
    if (broken(this.motorRoom) || wet(this.motorRoom)) this.lose("motors", "motori", broken(this.motorRoom) ? L("sala motori sfondata", "motor room breached") : L("sala motori allagata", "motor room flooded"), t);
    if (this.zone.get("poppa") === "rottura") {
      this.lose("aft", "timoni di poppa", L("poppa sfondata", "stern breached"), t);
      this.lose("motors", "motori", L("assi ed eliche colpiti", "shafts and propellers hit"), t);
    }
    if (!this.power) this.lose("motors", "motori", L("manca la corrente", "no electrical power"), t);
    if (this.zone.get("prua") === "rottura") this.lose("fore", "timoni di prora", L("prua sfondata", "bow breached"), t);
  }
}
