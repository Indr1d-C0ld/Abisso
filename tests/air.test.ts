// Bombe d'aereo: tempi, raggi, fila, battello a galla e probabilità, contro le fonti in docs/FONTI-ARMI-AEREE.md.
import assert from "node:assert/strict";
import { test } from "node:test";
import { boatById } from "@/data/boats";
import { EVENTS, eventIntact } from "@/data/events";
import type { SimInput } from "@/data/types";
import { patternsFor, weaponById, WEAPONS } from "@/data/weapons";
import { jetsOf } from "@/render/effects/plumeJets";
import { startsAfloat, trackDir } from "@/sim/airdrop";
import { DROP_ALT_M, FALL_S } from "@/sim/fall";
import { evaluate, rSplitOf } from "@/sim/model";
import { airError, estimateOdds, share, warRecord } from "@/sim/odds";
import { bubbleRadius, buildTimeline, chargeState } from "@/sim/timeline";
import { AIR_MAX_M, DEFAULT_INPUT, floatingDepth, useAbisso } from "@/state/store";

const AIR = WEAPONS.filter((w) => w.kind === "air");
const at = (p: Partial<SimInput>): SimInput => ({ ...DEFAULT_INPUT, boatId: "vii-c", weaponId: "mk11-torpex", pattern: "single", axisDepth: 2, burstDepth: 7.6, missX: 0, missZ: 0, spacing: 23, heading: 0, speedKn: 4, applyDrift: false, ...p });
const lineOf = (i: SimInput) => buildTimeline(i, evaluate(i));

test("dallo sgancio allo scoppio passano circa 5 s, e prima dello sgancio la bomba non c'è", () => {
  const tl = lineOf(at({ pattern: "stick4" }));
  assert.ok(Math.abs(FALL_S - 2.5) < 0.1);
  for (const tr of tl.tracks) {
    assert.ok(tr.air);
    assert.ok(Math.abs(tr.tEnd - tr.air.tDrop - 5) < 0.6, `${tr.tEnd - tr.air.tDrop}`);
    const high = chargeState(tr, tr.air.tDrop + 1e-6).pos;
    assert.ok(Math.abs(high[1] - tr.start[1] - DROP_ALT_M) < 0.05, "parte alla quota dell'aereo");
    const splash = chargeState(tr, tr.air.tSplash).pos;
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(splash[k] - tr.start[k]) < 1e-6, "entra in acqua dove deve");
  }
  assert.ok(tl.tracks[3].air!.tDrop > tl.tracks[0].air!.tDrop);
});

test("la fila sta sulla rotta dell'aereo, con il passo scelto", () => {
  for (const heading of [0, 30, 90]) {
    const c = evaluate(at({ pattern: "stick4", heading, axisDepth: 30, burstDepth: 12 })).charges;
    const [dx, dz] = trackDir(heading);
    assert.ok(Math.abs(Math.hypot(dx, dz) - 1) < 1e-9);
    assert.equal(c.length, 4);
    for (let i = 1; i < 4; i++) {
      assert.ok(Math.abs(c[i].x - c[i - 1].x - 23 * dx) < 1e-6, `${heading}° x`);
      assert.ok(Math.abs(c[i].z - c[i - 1].z - 23 * dz) < 1e-6, `${heading}° z`);
    }
  }
});

test("una bomba che cadrebbe sul ponte scoppia accanto allo scafo, non dentro", () => {
  const boat = boatById("vii-c");
  const c = evaluate(at({})).charges[0];
  assert.equal(c.yield, "full");
  assert.ok(Math.abs(c.z) >= boat.phDiameter / 2 && Math.abs(c.z) < boat.beam, `z ${c.z}`);
});

test("raggio di rottura: 0,75–0,9 volte il raggio letale d'epoca, senza ritocchi", () => {
  const era = AIR.filter((w) => w.eraRadiusM);
  assert.equal(era.length, 3);
  for (const w of era) {
    const k = rSplitOf(boatById("vii-c"), w, 2, 1) / w.eraRadiusM!;
    assert.ok(k > 0.75 && k < 0.9, `${w.id}: ${k.toFixed(3)}`);
  }
});

test("a galla: resta su finché l'acqua non supera la riserva, e non soffia", () => {
  const boat = boatById("vii-c");
  assert.ok(startsAfloat("vii-c", floatingDepth("vii-c")) && !startsAfloat("vii-c", 10));
  const none = lineOf(at({ missZ: 60 })).hydro;
  assert.ok(none.afloat && none.tFounder === null);
  const hit = lineOf(at({ pattern: "stick8", spacing: 9, missZ: 3 })).hydro;
  const reserve = boat.dispSub - boat.dispSurf;
  for (const s of hit.samples) if (hit.tFounder === null || s.t < hit.tFounder - 1) assert.ok(s.waterT <= reserve * 1.02, `${s.waterT}`);
  assert.equal(hit.tSurface, null, "non deve riemergere: era già su");
});

test("vicino alla superficie: la bolla sfoga una volta sola e la colonna parte dopo lo scoppio", () => {
  const i = at({ missZ: 12, burstDepth: 6 });
  const r = evaluate(i);
  const tl = buildTimeline(i, r);
  const tr = tl.tracks[0];
  assert.ok(tr.vents);
  assert.equal(bubbleRadius(tr, r.charges[0].periodS * 1.4), 0);
  const jets = jetsOf(tl, r.weq);
  assert.equal(jets.length, 2, "ingresso in acqua e colonna");
  assert.ok(jets[1].t0 > tr.tEnd && jets[1].v > jets[0].v);
  // Una carica profonda di nave non alza colonne.
  const deep = { ...DEFAULT_INPUT };
  const rd = evaluate(deep);
  assert.equal(jetsOf(buildTimeline(deep, rd), rd.weq).length, 0);
});

test("errori di mira: le medie della tab. 6 dell'OEG 51", () => {
  const FT = 0.3048;
  // Errore medio di una gaussiana: σ √(2/π).
  const mean = (s: number) => (s * Math.sqrt(2 / Math.PI)) / FT;
  for (const [h, along, across] of [[0, 139, 66], [45, 155, 75], [90, 124, 75]] as const) {
    const e = airError(h, false);
    assert.ok(Math.abs(mean(e.along) / along - 1) < 0.03 && Math.abs(mean(e.across) / across - 1) < 0.03, `${h}°: ${mean(e.along)} ${mean(e.across)}`);
  }
  assert.ok(airError(0, true).along > airError(0, false).along);
});

test("non calibrata: con quattro bombe la stima sta entro un fattore 1,8 dalla guerra", () => {
  for (const [weaponId, burstDepth] of [["mk11-torpex", 7.6], ["us-mk17", 7.6]] as const) {
    const i = at({ weaponId, burstDepth, pattern: "stick4", heading: 30 });
    const o = estimateOdds(i, false);
    const p = share(o, o.count.perdita).p;
    const w = warRecord(i);
    const mid = (w.min + w.max) / 200;
    assert.ok(p > mid / 1.8 && p < mid * 1.8, `${weaponId}: ${p.toFixed(3)} contro ${mid.toFixed(3)}`);
  }
});

test("cambiare fra arma di nave e bomba d'aereo riparte da un colpo sensato", () => {
  const s = useAbisso.getState();
  s.patch({ weaponId: "mk7-heavy-torpex", axisDepth: 120, burstDepth: 120 });
  s.patch({ weaponId: "mk11-torpex" });
  let i = useAbisso.getState().input;
  assert.equal(i.axisDepth, floatingDepth(i.boatId));
  assert.ok(i.burstDepth <= AIR_MAX_M && patternsFor("air").includes(i.pattern));
  s.patch({ weaponId: "mk7-heavy-torpex" });
  i = useAbisso.getState().input;
  assert.ok(i.axisDepth >= 10 && i.pattern === "single");
});

test("i casi aerei: aereo dichiarato, colpo integro, quote da attacco aereo", () => {
  const air = EVENTS.filter((e) => e.aircraft);
  assert.deepEqual(air.map((e) => e.boat.slice(0, 5)).sort(), ["U-118", "U-569", "U-570", "U-701"]);
  for (const e of air) {
    useAbisso.getState().loadEvent(e.id);
    const i = useAbisso.getState().input;
    assert.ok(eventIntact(e, i), e.id);
    assert.equal(weaponById(i.weaponId).kind, "air");
    assert.ok(i.axisDepth <= 12);
  }
  // U-570 si arrese a galla: il modello non lo deve affondare.
  useAbisso.getState().loadEvent("u570-1941-08-27");
  const u570 = useAbisso.getState().input;
  assert.notEqual(evaluate(u570).outcome, "perdita");
});
