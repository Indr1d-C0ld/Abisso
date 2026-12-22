// Un caso condiviso deve riaprirsi identico, e un indirizzo guasto non deve aprirne un altro.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ALL_BOATS } from "@/data/boats";
import { EVENTS } from "@/data/events";
import type { SimInput } from "@/data/types";
import { patternsFor, WEAPONS } from "@/data/weapons";
import { decodeCase, encodeCase } from "@/state/link";
import { DEFAULT_INPUT } from "@/state/store";

const roundTrip = (input: SimInput) => {
  const back = decodeCase(`#${encodeCase(input, null)}`);
  assert.ok(back && back !== "guasto" && "input" in back);
  return back.input;
};

test("ogni battello, arma e schema torna uguale", () => {
  for (const b of ALL_BOATS)
    for (const w of WEAPONS)
      for (const pattern of patternsFor(w.kind)) {
        const input: SimInput = { ...DEFAULT_INPUT, boatId: b.id, weaponId: w.id, pattern, missX: -12, missZ: 7, heading: -45, speedKn: 3.5, applyDrift: true, era: "1944" };
        assert.deepEqual(roundTrip(input), input);
      }
});

test("un caso storico intatto viaggia con il suo nome, uno modificato con i valori", () => {
  const e = EVENTS.find((x) => x.setup)!;
  const input = { ...DEFAULT_INPUT, ...e.setup };
  assert.deepEqual(decodeCase(encodeCase(input, e.id)), { eventId: e.id });
  const moved = { ...input, missZ: input.missZ + 1 };
  const back = decodeCase(encodeCase(moved, e.id));
  assert.ok(back && back !== "guasto" && "input" in back && back.input.missZ === moved.missZ);
});

test("indirizzi senza caso o guasti", () => {
  assert.equal(decodeCase(""), null);
  assert.equal(decodeCase("#studio"), null);
  const good = encodeCase(DEFAULT_INPUT, null);
  for (const bad of [good.replace("caso=1", "caso=9"), good.replace("b=u96", "b=u999"), good.replace("q=70", "q=abc"), good.replace("q=70", "q="), good.replace("&q=70", ""), "caso=1&e=inventato"])
    assert.equal(decodeCase(bad), "guasto", bad);
});
