import { CH } from "@/render/interior/channels";
import { KN } from "@/sim/crew";
import type { HydroSample } from "@/sim/hydrostatics";

const deg = Math.PI / 180;
/** Angolo su una scala da a0 a a1 gradi; oltre il fondo scala l'indice si appoggia al fermo. */
const on = (v: number, min: number, max: number, a0 = -135, a1 = 135) => {
  const u = Math.min(1.03, Math.max(-0.03, (v - min) / (max - min)));
  return (a0 + (a1 - a0) * u) * deg;
};

export type InstrumentState = {
  hydro: HydroSample;
  /** Velocità massima in immersione, m/s. */
  full: number;
  power: boolean;
  motors: boolean;
  afloat: boolean;
};

/** Scrive in `out` l'angolo di ogni indice (radianti, orari dall'alto) dai valori del calcolo. */
export function readInstruments(out: Float32Array, s: InstrumentState) {
  const h = s.hydro;
  const u = Math.min(1, Math.max(0, h.speed / s.full));
  out[CH.shallow] = on(h.depth, 0, 25);
  out[CH.deep] = on(h.depth, 0, 250);
  out[CH.pitch] = on(h.pitch / deg, -30, 30, -90, 90);
  out[CH.planeF] = on(h.fore / deg, -30, 30, -105, 105);
  out[CH.planeA] = on(h.aft / deg, -30, 30, -105, 105);
  out[CH.rudder] = 0;
  // I giri seguono la velocità, l'assorbimento il suo cubo (elica a passo fisso).
  out[CH.shaft] = on(s.motors ? 3.1 * u : 0, 0, 6);
  out[CH.amp] = on(s.motors && !s.afloat ? 45 * u ** 3 + 1.5 : 0, 0, 50, -60, 60);
  out[CH.volt] = on(s.power ? 118 - 9 * u ** 3 : 0, 0, 200, -60, 60);
  out[CH.log] = on(h.speed / KN, 0, 20);
  out[CH.room] = on(24, 0, 120);
  out[CH.compass] = 0.7;
  // Telegrafo di macchina: dieci ordini attorno al quadrante, da «Halt» in senso orario.
  const order = u < 0.03 ? 0 : u < 0.25 ? 1 : u < 0.45 ? 2 : u < 0.65 ? 3 : u < 0.88 ? 4 : 5;
  out[CH.order] = (order / 10) * 2 * Math.PI;
  out[CH.diesel] = on(s.afloat ? 4.7 * Math.max(0.25, u) : 0, 0, 6);
}
