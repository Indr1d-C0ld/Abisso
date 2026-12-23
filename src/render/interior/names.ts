import { L } from "@/i18n/lang";
import type { Family } from "@/data/types";

export type RoomKind = "poppa" | "motori" | "diesel" | "sottufficiali" | "centrale" | "ufficiali" | "alloggi" | "prua" | "mine" | "equipaggio";

/** Che cosa c'è in ogni locale del modello, classe per classe (fonti in docs/FONTI-INTERNI.md). */
export const KIND: Record<Family, Record<string, RoomKind>> = {
  II: { poppa: "motori", diesel: "diesel", centrale: "centrale", "batt-pr": "alloggi", prua: "prua" },
  VII: { poppa: "poppa", diesel: "diesel", "batt-pp": "sottufficiali", centrale: "centrale", "batt-pr": "ufficiali", prua: "prua" },
  IX: { poppa: "poppa", elettrici: "motori", diesel: "diesel", centrale: "centrale", "batt-pp": "ufficiali", "batt-pr": "sottufficiali", prua: "prua" },
  XB: { poppa: "poppa", elettrici: "motori", diesel: "diesel", "batt-pp": "sottufficiali", centrale: "centrale", "batt-pr": "ufficiali", "mine-pr": "mine" },
  XXI: { poppa: "motori", elettrici: "motori", diesel: "diesel", "batt-pp": "equipaggio", centrale: "centrale", "batt-pr": "ufficiali", prua: "prua" },
};

/** Nomi brevi per i pulsanti: quelli completi sono in `boats.ts`. */
export const ROOM_LABEL: Record<RoomKind, string> = {
  poppa: L("Poppa", "Stern"),
  motori: L("Motori elettrici", "Motor room"),
  diesel: L("Diesel", "Engine room"),
  sottufficiali: L("Sottufficiali", "Petty officers"),
  centrale: L("Centrale", "Control room"),
  ufficiali: L("Ufficiali e radio", "Officers, radio"),
  alloggi: L("Alloggio", "Quarters"),
  prua: L("Siluri di prua", "Bow torpedoes"),
  mine: L("Pozzi delle mine", "Mine shafts"),
  equipaggio: L("Equipaggio", "Crew"),
};

export const kindOf = (family: Family, id: string): RoomKind => KIND[family][id] ?? "alloggi";
