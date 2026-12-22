import { test } from "node:test";
import assert from "node:assert/strict";
import { writeWebm } from "@/render/webm";

/** Lettore EBML quanto basta: elementi con dimensione su 8 byte, come li scriviamo. */
function* elements(b: Uint8Array, from = 0, to = b.length) {
  let o = from;
  while (o < to) {
    const n = b[o] >= 0x80 ? 1 : b[o] >= 0x40 ? 2 : b[o] >= 0x20 ? 3 : 4;
    const id = b.slice(o, o + n).reduce((s, v) => s * 256 + v, 0);
    assert.equal(b[o + n], 0x01);
    const size = b.slice(o + n + 1, o + n + 8).reduce((s, v) => s * 256 + v, 0);
    const start = o + n + 8;
    yield { id, at: o, start, end: start + size };
    o = start + size;
  }
  assert.equal(o, to);
}

test("webm: durata, fotogrammi e indice coerenti", () => {
  const frames = Array.from({ length: 90 }, (_, i) => ({ data: new Uint8Array([i, 1, 2]), tMs: (i * 1000) / 30, key: i % 30 === 0 }));
  const b = writeWebm(frames, { width: 640, height: 360, fps: 30, codec: "V_VP9" });
  const [head, seg] = [...elements(b)];
  assert.equal(head.id, 0x1a45dfa3);
  assert.equal(seg.id, 0x18538067);
  const kids = [...elements(b, seg.start, seg.end)];
  assert.deepEqual(kids.map((k) => k.id), [0x114d9b74, 0x1549a966, 0x1654ae6b, 0x1f43b675, 0x1f43b675, 0x1f43b675, 0x1c53bb6b]);
  const dur = [...elements(b, kids[1].start, kids[1].end)].find((e) => e.id === 0x4489)!;
  assert.ok(Math.abs(new DataView(b.buffer).getFloat64(dur.start) - 3000) < 0.01);
  const num = (e: { start: number; end: number }) => b.slice(e.start, e.end).reduce((s, v) => s * 256 + v, 0);
  // SeekHead e Cues puntano davvero agli elementi (posizioni relative all'inizio del segmento).
  const seeks = [...elements(b, kids[0].start, kids[0].end)].map((s) => [...elements(b, s.start, s.end)].map(num));
  for (const [id, pos] of seeks) assert.equal(kids.find((k) => k.id === id)!.at, seg.start + pos);
  const cues = [...elements(b, kids[6].start, kids[6].end)];
  assert.equal(cues.length, 3);
  cues.forEach((c, i) => {
    const [time, where] = [...elements(b, c.start, c.end)];
    assert.equal(num(time), i * 1000);
    assert.equal(seg.start + num([...elements(b, where.start, where.end)][1]), kids[3 + i].at);
  });
  const blocks = kids.slice(3, 6).flatMap((k) => [...elements(b, k.start, k.end)].filter((e) => e.id === 0xa3));
  assert.equal(blocks.length, 90);
});
