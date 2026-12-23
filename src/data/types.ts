export type Family = "II" | "VII" | "IX" | "XB" | "XXI";

export type CompDef = {
  id: string;
  name: string;
  /** 0 = poppa del Druckkörper, 1 = prua. */
  a: number;
  b: number;
  systems: string[];
  battery?: boolean;
};

export type Boat = {
  id: string;
  name: string;
  klass: string;
  family: Family;
  historical: boolean;
  loa: number;
  beam: number;
  draft: number;
  phLength: number;
  phKnown: boolean;
  phDiameter: number;
  /** Rastremazione alle estremità: lunghezza, m, e raggio alla calotta in frazione di quello a centro nave. */
  phTaper: { aftM: number; aftK: number; foreM: number; foreK: number };
  plateMm: number;
  /** Profondità di collasso usata dal modello, in metri. */
  collapseM: number;
  constructionM: number;
  testM: number;
  dispSurf: number;
  dispSub: number;
  speedSurf: number;
  speedSub: number;
  rangeNm: number;
  rangeKn: number;
  rangeSubNm: number;
  crew: string;
  tubes: string;
  power: string;
  bowFine: number;
  sternFine: number;
  /** Frazione di lunghezza da poppa a prua. */
  towerAt: number;
  towerL: number;
  towerW: number;
  towerH: number;
  twin: boolean;
  deckGun: boolean;
  plateNote: string;
  depthNote: string;
  blurb: string;
  fate?: string;
  sources: string[];
  compartments: CompDef[];
};

export type Explosive = "amatol" | "tnt" | "minol" | "torpex";

export type WeaponKind = "dc" | "contact" | "mortar" | "air";

export type AircraftId = "a29" | "hudson" | "avenger" | "liberator";

export type Weapon = {
  id: string;
  name: string;
  short: string;
  service: string;
  kind: WeaponKind;
  chargeKg: number;
  explosive: Explosive;
  /** Rendimento relativo al TNT in peso, prima del fattore di servizio sul raggio. */
  re: number;
  sinkMps: number;
  totalKg: number;
  maxSetM: number;
  year: string;
  summary: string;
  notes: string[];
  sources: string[];
  /** Raggio letale citato dalle fonti d'epoca, se esiste, solo come confronto. */
  eraRadiusM?: number;
  eraRadiusLabel?: string;
  /** Bombe aeree: chi la portava, quando il caso non dice altro. */
  aircraft?: AircraftId;
  /** Bombe aeree: dispersione lungo e di traverso alla rotta, m (scarto probabile). */
  dispersionM?: number;
  /** Bombe aeree: quanto più a fondo della regolazione scoppiavano davvero, m [minimo, più frequente, massimo]. */
  fuzeLateM?: [number, number, number];
};

export type PatternId =
  | "single"
  | "diamond5"
  | "line5"
  | "line10"
  | "hedgehog"
  | "hedgehog-us"
  | "squid3"
  | "squid6"
  | "stick2"
  | "stick3"
  | "stick4"
  | "stick6"
  | "stick8";

export type Era = "1941" | "1944";

export type SimInput = {
  boatId: string;
  weaponId: string;
  pattern: PatternId;
  axisDepth: number;
  burstDepth: number;
  missX: number;
  missZ: number;
  spacing: number;
  heading: number;
  speedKn: number;
  applyDrift: boolean;
  armWindow: number;
  era: Era;
  /** Pompe di sentina in funzione dopo lo scoppio. */
  pumps: boolean;
  /** Motori, timoni di profondità e casse d'estremità usati per tenere quota e assetto. */
  drive: boolean;
};
