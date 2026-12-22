/**
 * Orologio della resa per ciò che si muove da sé (onde, raggi, nafta). Dal vivo è il tempo
 * reale; durante l'esportazione del video lo detta l'esportatore, così le onde scorrono
 * alla velocità giusta anche se ogni fotogramma richiede più o meno di 1/30 s.
 */
let forced: number | null = null;

export function setVisualTime(t: number | null) {
  forced = t;
}

export function visualTime() {
  return forced ?? performance.now() / 1000;
}
