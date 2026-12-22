// La mira viene da una fonte: qui si controlla che la formula ne riproduca le prove e i risultati.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { SimInput } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { aimError, estimateOdds, luckOf, perIncident, REGAIN, share, startOdds, TRIALS, warRecord } from "@/sim/odds";
import { DEFAULT_INPUT } from "@/state/store";

const at = (p: Partial<SimInput>): SimInput => ({ ...DEFAULT_INPUT, boatId: "vii-c", axisDepth: 61, burstDepth: 61, speedKn: 3, spacing: 28, ...p });
const YD = 0.9144;

test("errore di mira: l'eq. 3 dell'OEG 51, e le sue prove entro il 20%", () => {
  // Nelle prove: contatto perso a 200 iarde, 25 s di discesa. Si sceglie la quota che dà lo stesso tempo cieco.
  const w = weaponById("us-mk6");
  const lost = (176 * YD) / (15 * 0.514444);
  const ref = (200 * YD) / (15 * 0.514444) + 25;
  const burstDepth = (ref - lost) * w.sinkMps;
  for (const [speedKn, evasive, yards] of [[0, false, 55], [3, false, 91], [5, false, 99], [7, false, 124], [5, true, 117], [7, true, 152]] as const) {
    const e = aimError(at({ weaponId: w.id, burstDepth, speedKn }), w, evasive).probableM / YD;
    const eq3 = Math.sqrt(60 ** 2 + 240 * speedKn ** 2 + (evasive ? 22 * speedKn ** 3 : 0));
    assert.ok(Math.abs(e - eq3) < 1e-6, `${speedKn} nodi: ${e} contro ${eq3}`);
    // La curva della fonte manca del 16% la sua prova a 3 nodi: non si può chiedere di più.
    assert.ok(Math.abs(e / yards - 1) < 0.2, `${speedKn} nodi: ${e.toFixed(0)} iarde contro ${yards}`);
  }
  const hh = weaponById("hedgehog");
  const e = aimError(at({ weaponId: "hedgehog", pattern: "hedgehog", axisDepth: 41 }), hh, true);
  assert.ok(Math.abs(e.probableM / YD - 41) < 2, `${e.probableM / YD}`);
});

test("l'errore cresce con quota, velocità e manovra", () => {
  const w = weaponById("mk7-amatol");
  const e = (p: Partial<SimInput>, ev = true) => aimError(at({ weaponId: w.id, ...p }), w, ev).probableM;
  assert.ok(e({ burstDepth: 120 }) > e({ burstDepth: 40 }));
  assert.ok(e({ speedKn: 6 }) > e({ speedKn: 2 }));
  assert.ok(e({}, true) > e({}, false));
  assert.equal(e({ speedKn: 0, burstDepth: 20 }), e({ speedKn: 0, burstDepth: 150 }));
});

test("i conteggi tornano, l'esito è ripetibile e a passi non cambia", () => {
  const input = at({});
  const a = estimateOdds(input);
  assert.equal(a.done, TRIALS);
  assert.equal(Object.values(a.count).reduce((s, x) => s + x, 0), TRIALS);
  const run = startOdds(input, true);
  while (!run.step(5));
  assert.deepEqual(run.odds, a);
});

test("ordine delle armi: carica singola < diamante < Hedgehog", () => {
  const p = (x: Partial<SimInput>) => {
    const o = estimateOdds(at(x));
    return share(o, o.close).p;
  };
  const one = p({ weaponId: "us-mk6" });
  const five = p({ weaponId: "us-mk6", pattern: "diamond5" });
  const hh = p({ weaponId: "hedgehog", pattern: "hedgehog" });
  assert.ok(one < five && five < hh, `${one} ${five} ${hh}`);
  // Tab. 4: 6% per nove cariche da 21 ft di raggio letale. Stesso ordine, non lo stesso conto.
  assert.ok(five > 0.02 && five < 0.12, `${five}`);
});

test("attacchi ripetuti: eq. 5", () => {
  assert.equal(perIncident(0.05, 0.54, 1), 0.05);
  const by = (pa: number, c: number, n: number) => Array.from({ length: n }, (_, i) => pa * Math.pow(c * (1 - pa), i)).reduce((s, x) => s + x, 0);
  assert.ok(Math.abs(perIncident(0.05, 0.54, 6) - by(0.05, 0.54, 6)) < 1e-12);
  assert.ok(perIncident(0.05, REGAIN["1944"].gruppo, 6) > perIncident(0.05, REGAIN["1944"].sola, 6));
});

test("fortuna: metà degli attacchi entro l'errore probabile", () => {
  const aim = aimError(at({}), weaponById(DEFAULT_INPUT.weaponId), true);
  assert.ok(Math.abs(luckOf(aim, aim.probableM) - 0.5) < 1e-9);
  assert.equal(luckOf(aim, 0), 0);
  for (const id of ["mk10", "hedgehog", "squid"]) assert.ok(warRecord(at({ weaponId: id })).text.length > 20);
});
