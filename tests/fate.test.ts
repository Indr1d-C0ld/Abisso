import { test } from "node:test";
import assert from "node:assert/strict";
import { boatById } from "@/data/boats";
import { DEFAULT_INPUT, useAbisso } from "@/state/store";
import { fateOf, reasonsOf } from "@/sim/fate";
import { evaluate } from "@/sim/model";
import { buildTimeline, samePhase, segmentAt } from "@/sim/timeline";

const run = (patch: object) => {
  const input = { ...DEFAULT_INPUT, boatId: "vii-c", ...patch };
  const result = evaluate(input);
  const tl = buildTimeline(input, result);
  return { input, result, tl, fate: fateOf(input, result, tl) };
};

test("sorte: una sola lettura per ogni esito idrostatico", () => {
  assert.equal(run({ missZ: 60 }).fate.kind, "asciutto");
  assert.equal(run({ missZ: 4 }).fate.kind, "implode");
  assert.equal(run({ missZ: 12 }).fate.kind, "emerge");
  const deep = boatById("vii-c").collapseM + 20;
  assert.equal(run({ axisDepth: deep, burstDepth: deep }).fate.kind, "collassato");
});

test("perché: cita la distanza vera e il raggio di quella carica", () => {
  const { result } = run({ missZ: 12 });
  const near = result.charges.filter((c) => c.yield === "full").sort((a, b) => a.slantPh - b.slantPh)[0];
  const text = reasonsOf(result)[0];
  assert.ok(text.includes(near.slantPh.toFixed(1).replace(".", ",")), text);
  assert.ok(text.includes(near.rSplit.toFixed(1).replace(".", ",")), text);
});

test("cursore mosso: stessa fase e stessa frazione, o la fine", () => {
  const a = run({ missZ: 12 }).tl;
  const b = run({ missZ: 4 }).tl;
  for (const s of a.segments) {
    const d = samePhase(a, b, s.d0 + 0.4 * (s.d1 - s.d0));
    const m = segmentAt(b, d);
    assert.equal(m.id, s.id);
    assert.ok(Math.abs((d - m.d0) / (m.d1 - m.d0) - 0.4) < 1e-9);
  }
  assert.equal(samePhase(a, b, a.duration), b.duration);
  const dry = run({ missZ: 60 }).tl;
  const flood = a.segments.find((s) => s.id === "allagamento")!;
  assert.equal(samePhase(a, dry, flood.d0 + 1), dry.duration);
});

test("un cursore non fa ripartire la ricostruzione, un'altra arma sì", () => {
  const { patch } = useAbisso.getState();
  const before = useAbisso.getState().shot;
  patch({ missZ: 9 });
  assert.equal(useAbisso.getState().shot, before);
  patch({ weaponId: "squid" });
  assert.equal(useAbisso.getState().shot, before + 1);
});
