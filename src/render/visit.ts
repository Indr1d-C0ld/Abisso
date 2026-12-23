import { create } from "zustand";

/**
 * Visita a piedi dei locali: dove si trova chi guarda e dove vuole andare. Posizione e sguardo
 * cambiano a ogni fotogramma e li legge solo la camera; i pannelli seguono `room`.
 */
type VisitState = {
  /** Locale in cui ci si trova, o "torretta". */
  room: string | null;
  /** Richiesta di spostamento: il contatore distingue due clic sullo stesso locale. */
  goal: { id: string; n: number } | null;
  go: (id: string) => void;
  setRoom: (room: string | null) => void;
  /** Locali già arredati, su quanti: per dire a che punto è la costruzione. */
  built: { done: number; of: number } | null;
  setBuilt: (built: { done: number; of: number } | null) => void;
  /** Luce saltata nel locale in cui ci si trova: si va con la torcia. */
  torch: boolean;
  setTorch: (torch: boolean) => void;
};

/** `?dentro=x,direzione,altezza` apre la visita in un punto preciso (scatti di verifica; gradi). */
export const INSIDE = (() => {
  const v = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("dentro");
  const n = v?.split(",").map(Number) ?? [];
  return n.length >= 3 && n.every(Number.isFinite) ? n : null;
})();

export const useVisit = create<VisitState>((set, get) => ({
  room: null,
  goal: null,
  go: (id) => set({ goal: { id, n: (get().goal?.n ?? 0) + 1 } }),
  built: null,
  setBuilt: (built) => set({ built }),
  torch: false,
  setTorch: (torch) => get().torch !== torch && set({ torch }),
  setRoom: (room) => get().room !== room && set({ room }),
}));

export const TOWER = "torretta";
