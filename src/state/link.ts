import { ALL_BOATS } from "@/data/boats";
import { eventById, eventIntact } from "@/data/events";
import type { SimInput } from "@/data/types";
import { WEAPONS } from "@/data/weapons";

/**
 * Un caso in un indirizzo: `#caso=1&b=vii-c&a=mk7-heavy-torpex&...`. Sta dopo il cancelletto,
 * quindi il browser non lo manda al server. Un caso storico intatto viaggia con il suo nome.
 */
const VERSION = "1";

const NUMBERS = {
  q: "axisDepth",
  s: "burstDepth",
  x: "missX",
  z: "missZ",
  d: "spacing",
  o: "heading",
  v: "speedKn",
  u: "armWindow",
} as const satisfies Record<string, keyof SimInput>;

export type Shared = { eventId: string } | { input: Partial<SimInput> };

export function encodeCase(input: SimInput, eventId: string | null): string {
  const p = new URLSearchParams({ caso: VERSION });
  const event = eventById(eventId);
  if (event && eventIntact(event, input)) {
    p.set("e", event.id);
    return p.toString();
  }
  p.set("b", input.boatId);
  p.set("a", input.weaponId);
  p.set("p", input.pattern);
  for (const [k, name] of Object.entries(NUMBERS)) p.set(k, String(Math.round(input[name] * 100) / 100));
  p.set("m", input.applyDrift ? "1" : "0");
  p.set("t", input.era);
  // Solo se l'equipaggio non fa tutto: i link di prima, senza la chiave, restano validi.
  if (!input.pumps || !input.drive) p.set("r", `${input.pumps ? "p" : ""}${input.drive ? "t" : ""}`);
  return p.toString();
}

/**
 * Legge un indirizzo. `null` se non contiene un caso; "guasto" se lo contiene ma non si può
 * aprire: meglio dirlo che mostrare in silenzio un caso diverso. I limiti dei valori li
 * applica lo stato, come per ogni altro ingresso.
 */
export function decodeCase(hash: string): Shared | "guasto" | null {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  if (!p.has("caso")) return null;
  if (p.get("caso") !== VERSION) return "guasto";
  const e = p.get("e");
  if (e !== null) return eventById(e)?.setup ? { eventId: e } : "guasto";
  const boatId = p.get("b");
  const weaponId = p.get("a");
  if (!ALL_BOATS.some((b) => b.id === boatId) || !WEAPONS.some((w) => w.id === weaponId)) return "guasto";
  const input: Record<string, unknown> = { boatId, weaponId, pattern: p.get("p"), applyDrift: p.get("m") === "1", era: p.get("t") };
  const crew = p.get("r") ?? "pt";
  Object.assign(input, { pumps: crew.includes("p"), drive: crew.includes("t") });
  for (const [k, name] of Object.entries(NUMBERS)) {
    const raw = p.get(k);
    const v = raw === null || raw.trim() === "" ? NaN : Number(raw);
    if (!Number.isFinite(v)) return "guasto";
    input[name] = v;
  }
  return { input: input as Partial<SimInput> };
}

/** Indirizzo completo della pagina con il caso; senza `?t=` e simili, che servono solo alle verifiche. */
export function caseUrl(input: SimInput, eventId: string | null) {
  return `${window.location.origin}${window.location.pathname}#${encodeCase(input, eventId)}`;
}
