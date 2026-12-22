import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { DROP_ALT_M, DROP_MPS, FALL_S } from "@/sim/fall";
import { surfacedDepth } from "@/sim/hydrostatics";

export const isAir = (input: SimInput) => weaponById(input.weaponId).kind === "air";

/** Direzione di volo nel piano (x verso prua, z a dritta): 0° è da poppa verso prua. */
export function trackDir(headingDeg: number): [number, number] {
  const a = (headingDeg * Math.PI) / 180;
  return [Math.cos(a), Math.sin(a)];
}

/** Il battello è a galla quando l'asse sta alla quota di emersione, con mezzo metro di agio. */
export function startsAfloat(boatId: string, axisDepth: number) {
  return axisDepth <= surfacedDepth(boatById(boatId)) + 0.5;
}

/** Posizione della bomba sganciata in (x, z) di caduta, `s` secondi dopo lo sgancio, sopra la superficie. */
export function fallAt(splash: [number, number, number], dir: [number, number], s: number): [number, number, number] {
  const u = Math.min(FALL_S, Math.max(0, s));
  const back = DROP_MPS * (FALL_S - u);
  return [splash[0] - dir[0] * back, splash[1] + DROP_ALT_M - 0.5 * 9.81 * u * u, splash[2] - dir[1] * back];
}
