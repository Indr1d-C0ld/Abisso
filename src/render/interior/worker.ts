import { makeRoom, type RoomData } from "@/render/interior/build";

/** Costruisce un locale alla volta, a richiesta, senza fermare la scena. */
const post = (m: RoomData, transfer: Transferable[]) => (self as unknown as { postMessage: (m: unknown, t: Transferable[]) => void }).postMessage(m, transfer);

self.onmessage = (e: MessageEvent<{ boatId: string; index: number }>) => {
  const d = makeRoom(e.data.boatId, e.data.index);
  const g = d.geometry;
  post(d, [g.position.buffer, g.normal.buffer, g.color.buffer, g.uv.buffer, g.mat.buffer, g.index.buffer, d.light.a.buffer, d.light.b.buffer, d.light.open.buffer]);
};
