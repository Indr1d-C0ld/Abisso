import { L } from "@/i18n/lang";
import { ALL_BOATS, boatById } from "@/data/boats";
import { EVENTS } from "@/data/events";
import type { Era, PatternId, SimInput } from "@/data/types";
import { PATTERN_LABEL, patternsFor, weaponById, WEAPONS } from "@/data/weapons";
import { surfacedDepth } from "@/sim/hydrostatics";
import { INSIDE } from "@/render/visit";
import type { HullProbe } from "@/sim/model";
import { decodeCase } from "@/state/link";
import { create } from "zustand";

export const DEFAULT_INPUT: SimInput = {
  boatId: "u96",
  weaponId: "mk7-heavy-torpex",
  pattern: "single",
  axisDepth: 70,
  burstDepth: 70,
  missX: 0,
  missZ: 14,
  spacing: 28,
  heading: 0,
  speedKn: 4,
  applyDrift: false,
  armWindow: 8,
  era: "1941",
  pumps: true,
  drive: true,
};

export type SavedCase = {
  id: string;
  title: string;
  at: number;
  input: SimInput;
  outcome: string;
};

const TAB_IDS = ["studio", "casi", "archivio", "metodo"] as const;
type Tab = (typeof TAB_IDS)[number];
type Mobile = "model" | "data" | "result";
type Cam = "quarter" | "beam" | "bow" | "stern" | "top" | "keel";
export type Finish = "controllo" | "atlantico";
export type Quality = "alta" | "media";
/** Interni: scafo chiuso, spaccato arredato, visita a piedi, schema a colori. */
export type InteriorView = "chiuso" | "spaccato" | "visita" | "schema";

export type ReportTab = "esito" | "danni" | "fisica" | "fonti";

type View = { skin: boolean; sea: boolean; quality: Quality; finish: Finish; legend: boolean };
const VIEW_KEY = "abisso.view.v1";
const DEFAULT_VIEW: View = { skin: true, sea: true, quality: "alta", finish: "atlantico", legend: true };

function loadView(): View {
  if (typeof window === "undefined") return DEFAULT_VIEW;
  try {
    const o = JSON.parse(localStorage.getItem(VIEW_KEY) || "null") as Partial<View> | null;
    if (!o) return DEFAULT_VIEW;
    return {
      skin: o.skin !== false,
      sea: o.sea !== false,
      quality: o.quality === "media" ? "media" : "alta",
      finish: o.finish === "controllo" ? "controllo" : "atlantico",
      legend: o.legend !== false,
    };
  } catch {
    return DEFAULT_VIEW;
  }
}

function saveView({ skin, sea, quality, finish, legend }: View) {
  try {
    localStorage.setItem(VIEW_KEY, JSON.stringify({ skin, sea, quality, finish, legend }));
  } catch {
    /* ignore */
  }
}

/** Oltre questa quota una bomba aerea regolata a 25 o 50 piedi non arriva comunque. */
export const AIR_MAX_M = 40;
/** 25 piedi: la regolazione bassa adottata dal 1942. */
export const AIR_SET_M = 7.6;

/** Quota dell'asse a battello emerso, al decimo di metro per eccesso. */
export function floatingDepth(boatId: string) {
  return Math.ceil(surfacedDepth(boatById(boatId)) * 10) / 10;
}

/**
 * Passare da un'arma di superficie a una bomba aerea, o viceversa, cambia tutto l'attacco: quote
 * da caccia per l'una, battello a galla per l'altra. Si riparte da un colpo sensato.
 */
function crossing(from: SimInput, p: Partial<SimInput>): Partial<SimInput> {
  if (p.weaponId === undefined || p.axisDepth !== undefined) return p;
  const was = weaponById(from.weaponId).kind === "air";
  const will = weaponById(p.weaponId).kind === "air";
  if (was === will) return p;
  const d = DEFAULT_INPUT;
  return will
    ? { axisDepth: floatingDepth(p.boatId ?? from.boatId), burstDepth: AIR_SET_M, pattern: "stick4", spacing: 23, heading: 30, missX: 0, missZ: 0, ...p }
    : { axisDepth: d.axisDepth, burstDepth: d.burstDepth, pattern: "single", spacing: d.spacing, heading: 0, missX: d.missX, missZ: d.missZ, ...p };
}

function sanitize(raw: unknown): SimInput {
  const d = DEFAULT_INPUT;
  if (!raw || typeof raw !== "object") return d;
  const o = raw as Partial<SimInput>;
  const boat = ALL_BOATS.find((b) => b.id === o.boatId) ?? ALL_BOATS.find((b) => b.id === d.boatId)!;
  const weapon = WEAPONS.find((w) => w.id === o.weaponId) ?? WEAPONS.find((w) => w.id === d.weaponId)!;
  const allowed = patternsFor(weapon.kind);
  const pattern = allowed.includes(o.pattern as PatternId) ? (o.pattern as PatternId) : allowed[0];
  const era: Era = o.era === "1944" ? "1944" : "1941";
  const num = (v: unknown, fallback: number, min: number, max: number) => {
    const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
    return Math.min(max, Math.max(min, n));
  };
  const air = weapon.kind === "air";
  const floating = floatingDepth(boat.id);
  return {
    boatId: boat.id,
    weaponId: weapon.id,
    pattern,
    // Un battello sorpreso dall'aereo può essere ancora a galla, mai più a fondo di AIR_MAX_M.
    axisDepth: air ? num(o.axisDepth, floating, floating, AIR_MAX_M) : num(o.axisDepth, d.axisDepth, 8, 340),
    burstDepth: air ? num(o.burstDepth, AIR_SET_M, 5, AIR_MAX_M) : num(o.burstDepth, d.burstDepth, 5, 360),
    missX: num(o.missX, d.missX, -80, 80),
    missZ: num(o.missZ, d.missZ, -80, 80),
    spacing: num(o.spacing, d.spacing, 8, 80),
    heading: num(o.heading, d.heading, -180, 180),
    speedKn: num(o.speedKn, d.speedKn, 0, 18),
    applyDrift: Boolean(o.applyDrift),
    armWindow: num(o.armWindow, d.armWindow, 0, 30),
    era,
    pumps: o.pumps !== false,
    drive: o.drive !== false,
  };
}

function loadInput(): SimInput {
  if (typeof window === "undefined") return DEFAULT_INPUT;
  try {
    return sanitize(JSON.parse(localStorage.getItem("abisso.input.v1") || "null"));
  } catch {
    return DEFAULT_INPUT;
  }
}

function loadCases(): SavedCase[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem("abisso.cases.v1") || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 16).map((c) => ({
      id: String(c.id),
      title: String(c.title),
      at: Number(c.at) || Date.now(),
      input: sanitize(c.input),
      outcome: String(c.outcome || ""),
    }));
  } catch {
    return [];
  }
}

type State = {
  tab: Tab;
  mobile: Mobile;
  input: SimInput;
  shot: number;
  xray: boolean;
  cut: boolean;
  interior: InteriorView;
  spheres: boolean;
  cam: Cam;
  finish: Finish;
  /** Rivestimento Thrixel al posto del fasciame parametrico. */
  skin: boolean;
  /** Superficie del mare nella resa Atlantico. */
  sea: boolean;
  quality: Quality;
  legend: boolean;
  /** Pannelli sopra la scena: spenti, resta solo l'immagine. */
  panels: boolean;
  reportTab: ReportTab;
  probe: HullProbe | null;
  selected: string | null;
  cases: SavedCase[];
  eventId: string | null;
  /** Che cosa è successo con il link aperto; null se non ce n'era uno. */
  linkNote: string | null;
  setTab: (t: Tab) => void;
  hydrate: () => void;
  /** Apre il caso contenuto nell'indirizzo, se c'è, e poi ripulisce l'indirizzo. */
  openLink: () => void;
  dismissLinkNote: () => void;
  setMobile: (m: Mobile) => void;
  patch: (p: Partial<SimInput>) => void;
  boom: () => void;
  setCam: (c: Cam) => void;
  setFinish: (f: Finish) => void;
  setProbe: (p: HullProbe | null) => void;
  toggle: (k: "xray" | "cut" | "spheres" | "interior" | "skin" | "sea" | "legend" | "panels") => void;
  setInterior: (v: InteriorView) => void;
  setReportTab: (t: ReportTab) => void;
  setQuality: (q: Quality) => void;
  select: (id: string | null) => void;
  saveCase: (title: string, outcome: string) => void;
  deleteCase: (id: string) => void;
  loadCase: (id: string) => void;
  loadEvent: (id: string) => void;
};

const LIVE_KEYS = new Set(["axisDepth", "burstDepth", "missX", "missZ", "spacing", "heading", "speedKn", "armWindow"]);

export const useAbisso = create<State>((set, get) => ({
  tab: "studio",
  mobile: "model",
  input: DEFAULT_INPUT,
  shot: 1,
  xray: false,
  cut: false,
  interior: INSIDE ? "visita" : "chiuso",
  spheres: false,
  cam: "quarter",
  ...DEFAULT_VIEW,
  panels: true,
  reportTab: "esito",
  probe: null,
  selected: null,
  cases: [],
  eventId: null,
  linkNote: null,
  setTab: (tab) => set({ tab }),
  setMobile: (mobile) => set({ mobile }),
  hydrate: () => {
    set({ input: loadInput(), cases: loadCases(), ...loadView() });
    get().openLink();
  },
  openLink: () => {
    const hash = window.location.hash;
    const found = decodeCase(hash);
    if (!found) return;
    // Il caso è ormai nello stato: lasciarlo nell'indirizzo lo riaprirebbe a ogni ricarica,
    // sopra le modifiche fatte nel frattempo.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (found === "guasto") return set({ linkNote: L("Il link non è valido o viene da un'altra versione: resta aperto il tuo ultimo caso.", "The link is not valid or comes from another version: your last case stays open.") });
    if ("eventId" in found) get().loadEvent(found.eventId);
    else {
      get().patch({ ...DEFAULT_INPUT, ...found.input });
      set({ eventId: null, tab: "studio", reportTab: "esito" });
    }
    // Chi arriva dall'altra lingua ritrova la sua scheda, e non ha aperto nessun link.
    const from = new URLSearchParams(hash.slice(1)).get("lingua");
    const tab = TAB_IDS.find((t) => t === from);
    set(tab ? { tab } : { linkNote: L("Caso aperto da un link.", "Case opened from a link.") });
  },
  dismissLinkNote: () => set({ linkNote: null }),
  patch: (p) => {
    const input = sanitize({ ...get().input, ...crossing(get().input, p) });
    try {
      localStorage.setItem("abisso.input.v1", JSON.stringify(input));
    } catch {
      /* ignore quota */
    }
    // Spostare un cursore non fa ripartire la ricostruzione: si resta nel punto che si sta
    // guardando e il danno cambia lì. Battello, arma, schema e colpi pronti ripartono.
    const keep = Object.keys(p).every((k) => LIVE_KEYS.has(k));
    set({ input, shot: keep ? get().shot : get().shot + 1, probe: null });
  },
  boom: () => set({ shot: get().shot + 1 }),
  setCam: (cam) => set({ cam }),
  setFinish: (finish) => {
    set({ finish });
    saveView(get());
  },
  setReportTab: (reportTab) => set({ reportTab }),
  // Chi indica un punto dello scafo vuole il suo danno.
  setProbe: (probe) => set(probe ? { probe, selected: probe.compId, reportTab: "danni" } : { probe, selected: null }),
  toggle: (k) => {
    if (k === "xray") set({ xray: !get().xray });
    if (k === "cut") set({ cut: !get().cut });
    if (k === "spheres") set({ spheres: !get().spheres });
    if (k === "panels") set({ panels: !get().panels });
    if (k === "skin" || k === "sea" || k === "legend") {
      set({ [k]: !get()[k] } as Pick<State, typeof k>);
      saveView(get());
    }
    if (k === "interior") {
      get().setInterior(get().interior === "chiuso" ? "spaccato" : "chiuso");
    }
  },
  // Lo schema a colori è la vecchia vista: scafo trasparente e tagliato.
  setInterior: (interior) => {
    if (interior === get().interior) return;
    set({ interior, cut: interior === "schema", xray: interior === "schema", ...(interior === "visita" ? { probe: null } : {}) });
  },
  setQuality: (quality) => {
    set({ quality });
    saveView(get());
  },
  select: (selected) => set({ selected }),
  saveCase: (title, outcome) => {
    const next: SavedCase = {
      id: `${Date.now()}`,
      title,
      at: Date.now(),
      input: get().input,
      outcome,
    };
    const cases = [next, ...get().cases].slice(0, 12);
    try {
      localStorage.setItem("abisso.cases.v1", JSON.stringify(cases));
    } catch {
      /* ignore */
    }
    set({ cases });
  },
  deleteCase: (id) => {
    const cases = get().cases.filter((c) => c.id !== id);
    try {
      localStorage.setItem("abisso.cases.v1", JSON.stringify(cases));
    } catch {
      /* ignore */
    }
    set({ cases });
  },
  loadCase: (id) => {
    const found = get().cases.find((c) => c.id === id);
    if (!found) return;
    const input = sanitize(found.input);
    try {
      localStorage.setItem("abisso.input.v1", JSON.stringify(input));
    } catch {
      /* ignore */
    }
    set({ input, tab: "studio", shot: get().shot + 1, probe: null, eventId: null });
  },
  loadEvent: (id) => {
    const found = EVENTS.find((e) => e.id === id);
    if (!found) return;
    if (!found.setup) {
      const input = sanitize({
        ...get().input,
        boatId: found.boatId,
        pattern: "single",
        weaponId: "mk7-heavy-torpex",
        missX: 0,
        missZ: 55,
        applyDrift: false,
      });
      try {
        localStorage.setItem("abisso.input.v1", JSON.stringify(input));
      } catch {
        /* ignore quota */
      }
      set({ input, eventId: id, tab: "studio", reportTab: "esito", shot: get().shot + 1, probe: null, mobile: "model" });
      return;
    }
    const input = sanitize({ ...DEFAULT_INPUT, ...found.setup });
    try {
      localStorage.setItem("abisso.input.v1", JSON.stringify(input));
    } catch {
      /* ignore quota */
    }
    set({ input, eventId: id, tab: "studio", reportTab: "esito", shot: get().shot + 1, probe: null, mobile: "model" });
  },
}));

export const CAM_LABEL: Record<Cam, string> = {
  quarter: L("Tre quarti", "Three-quarter"),
  beam: L("Traverso", "Abeam"),
  bow: L("Prua", "Bow"),
  stern: L("Poppa", "Stern"),
  top: L("Alto", "Above"),
  keel: L("Chiglia", "Keel"),
};

export { PATTERN_LABEL };
