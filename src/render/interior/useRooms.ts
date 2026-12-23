import { useEffect, useState } from "react";
import type { RoomData } from "@/render/interior/build";

/** Ultimi battelli costruiti: riaprire lo stesso interno non lo ricalcola. */
const cache = new Map<string, RoomData[]>();
const KEEP = 2;
/** Costruttori in parallelo: mezzo secondo di lavoro per locale, meglio non in fila. */
const crew = () => Math.min(3, Math.max(1, Math.floor((navigator.hardwareConcurrency || 2) / 2)));

/** I locali del battello, man mano che il worker li finisce, a partire da `first`. */
export function useRooms(boatId: string, count: number, first: number) {
  const [rooms, setRooms] = useState<{ boatId: string; list: RoomData[] }>({ boatId, list: cache.get(boatId) ?? [] });
  useEffect(() => {
    const had = cache.get(boatId);
    setRooms({ boatId, list: had ?? [] });
    if (had && had.length === count) return;
    const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => Math.abs(a - first) - Math.abs(b - first));
    const workers: Worker[] = [];
    let list: RoomData[] = [];
    const stop = () => workers.splice(0).forEach((w) => w.terminate());
    for (let i = 0; i < Math.min(crew(), count); i++) {
      const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
      const next = () => {
        const index = order.shift();
        if (index === undefined) worker.terminate();
        else worker.postMessage({ boatId, index });
      };
      worker.onmessage = (e: MessageEvent<RoomData>) => {
        list = [...list, e.data];
        setRooms({ boatId, list });
        next();
        if (list.length < count) return;
        cache.delete(boatId);
        cache.set(boatId, list);
        while (cache.size > KEEP) cache.delete(cache.keys().next().value as string);
      };
      worker.onerror = (e) => console.error("Interni:", e.message);
      workers.push(worker);
      next();
    }
    return stop;
    // `first` conta solo per l'ordine della prima costruzione.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boatId, count]);
  return rooms.boatId === boatId ? rooms.list : [];
}
