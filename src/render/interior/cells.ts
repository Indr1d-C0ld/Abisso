/** Caselle dell'atlante (atlas.ts): qui solo gli indici, senza three, perché servano anche al worker. */

/** Caselle [colonna, riga]. Le prime due righe sono quadranti con l'indice mobile. */
export const DIAL = {
  shallow: [0, 0],
  deep: [1, 0],
  telegraph: [2, 0],
  bar250: [3, 0],
  bar16: [4, 0],
  amp: [5, 0],
  volt: [6, 0],
  rpm: [7, 0],
  rudder: [0, 1],
  planeF: [1, 1],
  planeA: [2, 1],
  clock: [3, 1],
  compass: [4, 1],
  pitch: [5, 1],
  temp: [6, 1],
  log: [7, 1],
} as const satisfies Record<string, readonly [number, number]>;

export const PANEL = {
  speaker: [0, 3],
  radioA: [1, 3],
  radioB: [2, 3],
  switches: [3, 3],
  fuses: [4, 3],
  sheet: [5, 3],
  table: [6, 3],
  books: [7, 3],
  chart: [0, 4],
  chart2: [1, 4],
  keys: [2, 4],
  photo: [3, 4],
  calendar: [4, 4],
  gyro: [5, 4],
  hydrophone: [6, 4],
  tdc: [7, 4],
  tube: [0, 5],
  crate: [1, 5],
  tins: [2, 5],
  papenberg: [3, 5],
  valves: [4, 5],
} as const satisfies Record<string, readonly [number, number]>;

/** Diciture a bordo: riga 2 dell'atlante, otto targhette per casella. */
export const LABELS = [
  "Hauptlenzpumpe", "Hilfslenzpumpe", "Trimmpumpe", "Fluten", "Lenzen", "Anblasen", "Notluft", "Hauptluft",
  "Tauchzelle 1", "Tauchbunker 2", "Tauchzelle 3", "Tauchbunker 4", "Tauchzelle 5", "Regelzelle 1", "Regelzelle 2", "Untertrieb",
  "MT Bb", "MT Stb", "E-Masch. Bb", "E-Masch. Stb", "Diesel Bb", "Diesel Stb", "Kupplung", "Aus  –  Ein",
  "Rohr I", "Rohr II", "Rohr III", "Rohr IV", "Rohr V", "Rohr VI", "Mündungsklappe", "Ausstoß",
  "Bugraum", "Hecktorpedoraum", "Zentrale", "Dieselraum", "E-Maschinenraum", "Offizierraum", "Unteroffizierraum", "Kombüse",
  "Funkraum", "Horchraum", "Kommandant", "Rauchen verboten", "Akku 1", "Akku 2", "Selbstschalter", "Trinkwasser",
  "Waschwasser", "Kraftstoff", "Schmieröl", "Kühlwasser", "Sauerstoff", "Preßluft 205 atü", "Zuluft", "Abluft",
  "Seitenruder", "Tiefenruder vorn", "Tiefenruder hinten", "Sehrohr", "Schott dicht", "Nur bei Alarm", "Vorsicht Säure", "Minenschacht",
] as const;

export type Label = (typeof LABELS)[number];

/** Ritaglio dell'atlante per una targhetta, in caselle. */
export function labelCell(text: Label): [number, number, number, number] {
  const i = LABELS.indexOf(text);
  const c = i >> 3;
  const k = i & 7;
  return [c + 0.01, 2 + (k + 0.06) / 8, c + 0.99, 2 + (k + 0.94) / 8];
}

export function panelCell(p: readonly [number, number], w = 1): [number, number, number, number] {
  return [p[0] + 0.01, p[1] + 0.01, p[0] + w - 0.01, p[1] + 0.99];
}

