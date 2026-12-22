/**
 * Lingua della pagina. La dice `<html lang>`: `index.html` è in italiano, `en.html` in inglese,
 * con lo stesso programma. Non cambia a pagina aperta, quindi anche le costanti dei moduli possono
 * usare `L`. Le due versioni di ogni testo stanno una accanto all'altra: si modificano insieme.
 */
export type Lang = "it" | "en";

function detect(): Lang {
  if (typeof document !== "undefined") return document.documentElement.lang === "en" ? "en" : "it";
  // Fuori dal browser (test): variabile d'ambiente.
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.ABISSO_LANG === "en" ? "en" : "it";
}

export const LANG: Lang = detect();
export const EN = LANG === "en";
export const LOCALE = EN ? "en-GB" : "it-IT";

/** Il testo nella lingua della pagina. */
export function L<T>(it: T, en: T): T {
  return EN ? en : it;
}
