import { L } from "@/i18n/lang";
import { boatById } from "@/data/boats";
import type { SimInput, Weapon } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { trackDir } from "@/sim/airdrop";
import { FALL_S } from "@/sim/fall";
import { damageOf, fireCharges, outcomeOf, patternPoints, rSplitOf, uOfEffect, type Outcome } from "@/sim/model";

/**
 * Probabilità di colpo: quante volte un attacco con questa arma e questo schema danneggia il
 * battello, se chi lancia sbaglia quanto si sbagliava davvero.
 *
 * Metodo ed errori da Sternhell e Thorndike, "Antisubmarine Warfare in World War II", OEG
 * Report 51 (1946), cap. 11. Fonti e scelte: docs/FONTI-PROBABILITA.md. Il danno è quello del
 * modello (fireCharges, damageOf): qui cambia solo dove cadono le cariche.
 */

const YARD = 0.9144;
const FOOT = 0.3048;
const G = 9.81;

/** Velocità della nave durante l'attacco, nodi: ipotesi. A 15 nodi 200 iarde valgono 24 s. */
export const SHIP_KN = 15;
/** Contatto perso (Tab. 2): media USA luglio–dicembre 1942 e marzo 1944–maggio 1945, iarde. */
export const LOST_CONTACT_YD = { "1941": 176, "1944": 279 } as const;
/** Errore a bersaglio fermo, iarde: eq. 3 per i lanci di poppa. */
const K1_STERN = 60;
/** Per i lanci in avanti: Tab. 3, esempio 9 (41 iarde), tolti i termini di movimento. */
const K1_AHEAD = 39;
/** Tempo cieco delle prove dell'eq. 3: 200 iarde a 15 nodi più 25 s di discesa. */
const T_REF = 200 / (SHIP_KN * 0.514444 / YARD) + 25;
/** Quota ignota, uniforme fra 100 e 300 ft (Tab. 4): ±100 ft attorno alla stima. */
const DEPTH_SPREAD_M = 100 * FOOT;
/** Squid con ecogoniometro di quota: errore standard di 30 ft (Tab. 4). */
const DEPTH_SIGMA_M = 30 * FOOT;
/** Gittata, iarde: Hedgehog circa 200, Squid 275 (NavWeaps). Il volo è una parabola a 45°. */
const RANGE_YD = { contact: 200, mortar: 275 } as const;

export type AimError = {
  /** Secondi fra l'ultima posizione nota e lo scoppio. */
  blindS: number;
  /** Errore probabile in pianta, m: metà degli attacchi cade entro questo raggio. */
  probableM: number;
  /** Scarto tipo per asse, m. */
  sigmaM: number;
  depth: "ignota" | "misurata" | "ininfluente" | "bassa";
  /** Attacchi aerei: gli errori lungo la rotta e di traverso sono diversi. Scarti tipo, m. */
  track?: { along: number; across: number };
};

/**
 * Errori medi di mira degli attacchi aerei fotografati, marzo–ottobre 1943, piedi: OEG 51,
 * cap. 12, tab. 6, per angolo d'attacco (0° lungo lo scafo, 45° al mascone o al giardinetto,
 * 90° al traverso). Contengono anche la tendenza a sganciare lungo.
 */
const AIR_ERROR_FT = [
  { deg: 0, along: 139, across: 66 },
  { deg: 45, along: 155, across: 75 },
  { deg: 90, along: 124, across: 75 },
] as const;
/** Battello scomparso da meno di 15 s: stessa fonte, pochi casi. */
const AIR_DIVED_FT = { along: 192, across: 73 } as const;
/** Quote dell'asse per un battello visibile o appena immerso: da 6½ a 40 ft (stessa fonte). */
const DIVING_M = [6.5 * FOOT, 40 * FOOT] as const;
/** Da errore medio assoluto a scarto tipo di una gaussiana. */
const MEAN_TO_SIGMA = Math.sqrt(Math.PI / 2);
/** Da scarto probabile a scarto tipo. */
const PROBABLE_TO_SIGMA = 1 / 0.6745;

/** `dived`: il battello è sparito sott'acqua da meno di 15 s. */
export function airError(headingDeg: number, dived: boolean) {
  // La direzione conta modulo 180° e uguale dai due lati.
  const a = Math.abs(((headingDeg % 180) + 180) % 180);
  const deg = a > 90 ? 180 - a : a;
  const i = deg <= 45 ? 0 : 1;
  const u = (deg - AIR_ERROR_FT[i].deg) / 45;
  const mix = (k: "along" | "across") => AIR_ERROR_FT[i][k] + u * (AIR_ERROR_FT[i + 1][k] - AIR_ERROR_FT[i][k]);
  const ft = dived ? AIR_DIVED_FT : { along: mix("along"), across: mix("across") };
  return { along: ft.along * FOOT * MEAN_TO_SIGMA, across: ft.across * FOOT * MEAN_TO_SIGMA };
}

export function aimError(input: SimInput, weapon: Weapon, evasive: boolean): AimError {
  if (weapon.kind === "air") {
    const track = airError(input.heading, evasive);
    return {
      blindS: FALL_S + input.burstDepth / Math.max(0.4, weapon.sinkMps),
      // Raggio che contiene metà dei colpi di una gaussiana ellittica (approssimazione usuale).
      probableM: 0.5887 * (track.along + track.across),
      sigmaM: Math.max(track.along, track.across),
      depth: "bassa",
      track,
    };
  }
  const depth = weapon.kind === "contact" ? input.axisDepth : input.burstDepth;
  const sink = depth / Math.max(0.4, weapon.sinkMps);
  const before =
    weapon.kind === "dc"
      ? (LOST_CONTACT_YD[input.era] * YARD) / (SHIP_KN * 0.514444)
      : Math.sqrt((2 * RANGE_YD[weapon.kind] * YARD) / G);
  const blindS = before + sink;
  const k1 = weapon.kind === "dc" ? K1_STERN : K1_AHEAD;
  // Eq. 3: E² = 60² + 240 v² + 22 v³. I due termini di moto crescono con (vt)² e (vt)³ (eq. 2).
  const x = (input.speedKn * blindS) / T_REF;
  const probableM = YARD * Math.sqrt(k1 * k1 + 240 * x * x + (evasive ? 22 * x * x * x : 0));
  return {
    blindS,
    probableM,
    // Errore probabile radiale di una gaussiana a due dimensioni: 1,1774 σ.
    sigmaM: probableM / Math.sqrt(2 * Math.LN2),
    depth: weapon.kind === "contact" ? "ininfluente" : weapon.kind === "mortar" ? "misurata" : "ignota",
  };
}

/** Distribuzione triangolare [minimo, più frequente, massimo]. */
function triangular(u: number, [a, c, b]: readonly [number, number, number]) {
  if (b <= a) return a;
  const f = (c - a) / (b - a);
  return u < f ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c));
}

/** Generatore con seme: a parità d'ingresso l'esito non balla, e muovendo un cursore cambia solo quello. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TRIALS = 8000;
/** Attacchi conservati per il disegno. */
const SHOWN = 900;

export type Odds = {
  aim: AimError;
  done: number;
  count: Record<Outcome, number>;
  /** Attacchi con almeno uno scoppio entro il raggio di rottura; con l'Hedgehog, almeno un colpo a segno. */
  close: number;
  /** I primi attacchi, per il disegno: scarto del centro dello schema dal centro del battello. */
  shots: { x: number; z: number; outcome: Outcome }[];
};

export function startOdds(input: SimInput, evasive: boolean) {
  const boat = boatById(input.boatId);
  const weapon = weaponById(input.weaponId);
  const aim = aimError(input, weapon, evasive);
  const contact = weapon.kind === "contact";
  const rand = rng(19430517);
  const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  // Oltre questa distanza dallo scafo nessuna carica dà danno: inutile guardare i locali.
  const far = uOfEffect(0.1) * rSplitOf(boat, weapon, input.axisDepth, 1.34);
  const odds: Odds = { aim, done: 0, close: 0, count: { nessuno: 0, scossa: 0, serio: 0, grave: 0, perdita: 0, collasso: 0 }, shots: [] };
  const hydrostatic = input.axisDepth > boat.collapseM;
  const [cos, sin] = trackDir(input.heading);
  const spread = (weapon.dispersionM ?? 0) * PROBABLE_TO_SIGMA;
  const late = weapon.fuzeLateM ?? [0, 0, 0];

  // Attacco aereo: l'angolo è quello scelto, gli errori seguono la rotta, ogni bomba ha la sua
  // dispersione e il battello, se sta scendendo, è a una quota qualsiasi fra 2 e 12 m.
  const oneAir = (aimTrack: { along: number; across: number }) => {
    const l = aimTrack.along * normal();
    const w = aimTrack.across * normal();
    const x = l * cos - w * sin;
    const z = l * sin + w * cos;
    const axisDepth = evasive ? DIVING_M[0] + rand() * (DIVING_M[1] - DIVING_M[0]) : input.axisDepth;
    const burstDepth = input.burstDepth + triangular(rand(), late);
    const charges = fireCharges({ ...input, axisDepth, burstDepth, missX: x, missZ: z }, boat, weapon, 0, () => [spread * normal(), spread * normal()]);
    return { x, z, charges };
  };
  const oneShip = () => {
    const x = aim.sigmaM * normal();
    const z = aim.sigmaM * normal();
    const heading = rand() * 360;
    const u = rand();
    const g = normal();
    const dz = aim.depth === "ignota" ? (2 * u - 1) * DEPTH_SPREAD_M : aim.depth === "misurata" ? g * DEPTH_SIGMA_M : 0;
    const charges = fireCharges(
      { ...input, missX: x, missZ: z, heading, burstDepth: Math.max(5, input.burstDepth + dz) },
      boat,
      weapon,
      0,
    );
    return { x, z, charges };
  };
  const one = () => {
    const { x, z, charges } = aim.track ? oneAir(aim.track) : oneShip();
    const live = charges.some((c) => c.yield !== "none" && c.slantPh < far);
    const outcome = hydrostatic ? "collasso" : live ? outcomeOf(false, damageOf(boat, charges)) : "nessuno";
    odds.count[outcome]++;
    if (charges.some((c) => c.yield === "full" && (contact || c.slantPh <= c.rSplit))) odds.close++;
    if (odds.done < SHOWN) odds.shots.push({ x, z, outcome });
    odds.done++;
  };

  return {
    odds,
    /** Lavora per al massimo `ms` millisecondi; true quando ha finito. */
    step(ms = Infinity) {
      const end = ms === Infinity ? Infinity : performance.now() + ms;
      while (odds.done < TRIALS) {
        one();
        if (odds.done % 16 === 0 && end !== Infinity && performance.now() >= end) break;
      }
      return odds.done >= TRIALS;
    },
  };
}

export function estimateOdds(input: SimInput, evasive = true): Odds {
  const run = startOdds(input, evasive);
  run.step();
  return run.odds;
}

/** Quota di `k` attacchi sul totale, e mezza ampiezza dell'intervallo al 95%. */
export function share(odds: Odds, k: number) {
  const p = odds.done ? k / odds.done : 0;
  return { p, ci: odds.done ? 1.96 * Math.sqrt((p * (1 - p)) / odds.done) : 0 };
}

/** Probabilità di ritrovare il contatto dopo un attacco (Tab. 5): gennaio–luglio 1943, agosto 1943–febbraio 1944. */
export const REGAIN = {
  "1941": { sola: 0.54, gruppo: 0.8 },
  "1944": { sola: 0.68, gruppo: 0.9 },
} as const;

/** Eq. 5: successo entro n attacchi, se dopo ognuno il contatto si ritrova con probabilità c. */
export function perIncident(pa: number, c: number, n: number) {
  const q = c * (1 - pa);
  return (pa * (1 - Math.pow(q, n))) / (1 - q);
}

/** Quanti attacchi cadono vicini al centro almeno quanto uno scarto di `m` metri. */
export function luckOf(aim: AimError, m: number) {
  return 1 - Math.exp(-(m * m) / (2 * aim.sigmaM * aim.sigmaM));
}

/**
 * Affondamenti per attacco di superficie nella guerra vera, percento. Tab. 9, dati britannici
 * per semestre dal 1943 al primo trimestre 1945; il primo semestre 1944 delle cariche si legge
 * "604%" nella trascrizione ed è 6,4%.
 */
export function warRecord(input: SimInput): { text: string; min: number; max: number } {
  const w = weaponById(input.weaponId);
  if (w.kind === "contact") return { min: 7.5, max: 28.1, text: L("Hedgehog britannici, 1943–1945: dal 7,5% dei primi mesi al 28,1% di fine 1944.", "British Hedgehogs, 1943–1945: from 7.5% in the first months to 28.1% in late 1944.") };
  if (w.kind === "mortar")
    return input.pattern === "squid6"
      ? { min: 33.3, max: 62, text: L("Squid doppi britannici: 33,3% nel secondo semestre 1944; 62% a inizio 1945, singoli e doppi insieme. Sono poche decine di attacchi.", "British double Squids: 33.3% in the second half of 1944; 62% in early 1945, singles and doubles together. That is a few dozen attacks.") }
      : { min: 18.2, max: 18.2, text: L("Squid singoli britannici: 18,2% nel secondo semestre 1944, su pochissimi attacchi.", "British single Squids: 18.2% in the second half of 1944, on very few attacks.") };
  if (w.kind === "air") {
    // Tab. 5: battelli visibili, di giorno. Britannici aprile–ottobre 1943 (affondati), USA
    // gennaio–luglio 1943 (affondati o gravemente danneggiati, a qualsiasi immersione).
    const count = patternPoints(input.pattern, 1).length;
    const row = count <= 3 ? 0 : count === 4 ? 1 : count === 6 ? 2 : 3;
    const usa = w.id.startsWith("us-");
    const p = (usa ? [11, 27, 33, 36] : [20, 28, 37, 55])[row];
    const bombs = [L("due o tre bombe", "two or three bombs"), L("quattro bombe", "four bombs"), L("circa sei bombe", "about six bombs"), L("circa otto bombe", "about eight bombs")][row];
    const early = w.id === "mk8-amatol" ? L(" Sono bombe al Torpex regolate a 25 piedi: nel 1941, con amatolo e 50 piedi, andava molto peggio.", " These are Torpex bombs set to 25 feet: in 1941, with amatol and 50 feet, results were far worse.") : "";
    const caveat = count === 1 ? L(" Con una bomba sola il confronto non vale.", " With a single bomb the comparison does not hold.") : "";
    return usa
      ? { min: p, max: p, text: L(`Aerei americani, gennaio–luglio 1943, con ${bombs}: affondato o gravemente danneggiato il ${p}% dei battelli attaccati.${caveat}`, `American aircraft, January–July 1943, with ${bombs}: ${p}% of the boats attacked were sunk or severely damaged.${caveat}`) }
      : { min: p, max: p, text: L(`Aerei britannici, aprile–ottobre 1943, con ${bombs} su battelli visibili: affondato il ${p}%.${early}${caveat}`, `British aircraft, April–October 1943, with ${bombs} on visible boats: ${p}% sunk.${early}${caveat}`) };
  }
  return { min: 4, max: 7, text: L(`Attacchi britannici con cariche di profondità, 1943–1945: affondamento fra il 4 e il 7%.${input.pattern === "single" ? " Erano salve di più cariche: con una sola il confronto non vale." : ""}`, `British depth-charge attacks, 1943–1945: between 4 and 7% sank the boat.${input.pattern === "single" ? " Those were salvos of several charges: with a single one the comparison does not hold." : ""}`) };
}
