/**
 * Sgancio dall'aereo. Fonti e scelte: docs/FONTI-ARMI-AEREE.md.
 *
 * Quota e velocità sono quelle dell'attacco a U-569 (VC-9, 22 maggio 1943, primo attacco:
 * 100 ft, 175 nodi), uguali per tutti i casi. Con la caduta (2,5 s) e la discesa fino a 25 ft
 * danno i circa 5 s fra sgancio e scoppio di OEG Report 51, cap. 12.
 */
export const DROP_ALT_M = 100 * 0.3048;
export const DROP_MPS = 175 * 0.514444;
const G = 9.81;

/** Caduta in aria, s: senza resistenza, la bomba resta sotto l'aereo che l'ha sganciata. */
export const FALL_S = Math.sqrt((2 * DROP_ALT_M) / G);
