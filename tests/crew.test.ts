import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { EVENTS } from "@/data/events";
import type { SimInput } from "@/data/types";
import { steeringOf } from "@/render/steering";
import { crewLabel, DIRECT_HEAD_M, KN, otherCrew, pipeFactor, planeLiftT, PLANES, pumpM3s, STAGED_HEAD_M } from "@/sim/crew";
import { fateOf } from "@/sim/fate";
import { boatById } from "@/data/boats";
import { emergedLoss, hullStations, hydroAt } from "@/sim/hydrostatics";
import { evaluate, inflowM3s } from "@/sim/model";
import { buildTimeline } from "@/sim/timeline";
import { decodeCase, encodeCase } from "@/state/link";
import { DEFAULT_INPUT } from "@/state/store";

const run = (p: Partial<SimInput>) => {
  const input = { ...DEFAULT_INPUT, ...p };
  const result = evaluate(input);
  const tl = buildTimeline(input, result);
  return { input, result, tl, h: tl.hydro, fate: fateOf(input, result, tl) };
};
const event = (id: string) => EVENTS.find((e) => e.id === id)!.setup!;
const near = (a: number, b: number, tol: number, what = "") => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} ≠ ${b}`);

test("pompe: i punti dichiarati dalle fonti tornano", () => {
  // VIIC, M.Dv. 371,181: 1300 + 358 l/min contro 15 m; 500 l/min più il 40% contro 105 m.
  near(pumpM3s("VII", 15) * 60000, 1658, 0.5);
  near(pumpM3s("VII", 105) * 60000, 700, 0.5);
  // XXI, Portsmouth: 88 gpm per pompa misurati a 300 m.
  near(pumpM3s("XXI", 300) * 60000, 2 * 88 * 3.785, 1);
});

test("pompe: rendono sempre meno con la quota, e oltre un limite niente", () => {
  for (const f of ["II", "VII", "IX", "XB", "XXI"] as const) {
    let prev = Infinity;
    for (let d = 0; d <= 300; d += 5) {
      const q = pumpM3s(f, d);
      assert.ok(q <= prev + 1e-9, `${f} a ${d} m`);
      prev = q;
    }
  }
  assert.ok(pumpM3s("VII", DIRECT_HEAD_M + 5) < pumpM3s("VII", DIRECT_HEAD_M));
  assert.ok(pumpM3s("VII", STAGED_HEAD_M) > 0);
  assert.equal(pumpM3s("VII", STAGED_HEAD_M + 1), 0);
});

test("condotte: strozzano da lontano solo alle basse prevalenze", () => {
  assert.equal(pipeFactor(0, 15), 1);
  near(pipeFactor(-20, 15), 700 / 1300, 1e-9);
  near(pipeFactor(20, 15), 550 / 1300, 1e-9);
  assert.equal(pipeFactor(-20, 57), 1);
});

test("timoni: la spinta va con il quadrato della velocità e fermi non spingono", () => {
  assert.equal(planeLiftT("VII", 0), 0);
  near(planeLiftT("VII", 4) / planeLiftT("VII", 2), 4, 1e-9);
  const v = planeLiftT("VII", 8 * KN);
  assert.ok(v > 5 && v < 12, `${v} t a 8 nodi`);
  assert.equal(PLANES.VII.fore, 2 * 2.4);
  assert.equal(PLANES.VII.aft, 2 * 2.25);
});

test("senza equipaggio l'acqua dei primi secondi è quella della legge d'efflusso", () => {
  const { h, result, input } = run({ pumps: false, drive: false });
  const s = hydroAt(h, h.t0 + 4);
  const want = result.flood.rows.reduce((sum, r) => sum + inflowM3s(r.holeCm2 / 1e4, r.volumeM3, 0, input.axisDepth) * 4 * 1.025, 0);
  near(s.waterT / want, 1, 0.05);
  assert.equal(s.pumpedT, 0);
  near(s.speed, 0, 0.01);
});

test("bilancio: acqua a bordo uguale ai riempimenti, e le pompe non creano acqua", () => {
  const { h, result } = run(event("u118-1943-06-12"));
  const last = h.samples[h.samples.length - 1];
  const sum = result.flood.rows.reduce((s, r, i) => s + last.fills[i] * r.volumeM3 * 1.025, 0);
  near(last.waterT, sum, 0.01);
  for (const s of h.samples) {
    assert.ok(s.fills.every((f) => f >= 0 && f <= 1));
    assert.ok(s.pumpedT >= 0 && s.waterT >= 0);
  }
});

test("pompe: a galla l'acqua a bordo è di meno", () => {
  // Coppia spostata di 6 m a prora: con la centrale e i due alloggi aperti le pompe non bastano più.
  const set = { ...event("u118-1943-06-12"), missX: 11 };
  const on = run({ ...set, pumps: true });
  const off = run({ ...set, pumps: false });
  assert.ok(on.fate.waterT < 0.8 * off.fate.waterT, `${on.fate.waterT} contro ${off.fate.waterT}`);
});

test("U-570: senza corrente emerge, con l'equipaggio al lavoro resterebbe sotto", () => {
  const set = event("u570-1941-08-27");
  assert.equal(run(set).fate.kind, "emerge");
  assert.equal(run({ ...set, pumps: true, drive: true }).fate.kind, "quota");
});

test("il caso iniziale: chi reagisce scende meno di chi soffia soltanto", () => {
  const deep = (p: Partial<SimInput>) => Math.max(...run(p).h.samples.map((s) => s.depth));
  assert.ok(deep({}) < deep({ pumps: false, drive: false }) - 5);
});

test("timoni e velocità restano nei limiti", () => {
  for (const boatId of ["ii-b", "vii-c", "ix-c", "xb", "xxi"]) {
    const { h } = run({ boatId, missZ: 14 });
    for (const s of h.samples) {
      assert.ok(Math.abs(s.fore) < (31 * Math.PI) / 180 && Math.abs(s.aft) < (36 * Math.PI) / 180, boatId);
      assert.ok(Math.abs(s.speed) < 15 && Math.abs(s.pitch) <= (75 * Math.PI) / 180 + 1e-9, `${boatId} ${s.speed}`);
    }
  }
});

test("danni che tolgono i mezzi: centrale sfondata, niente pompe né timoni", () => {
  const { h, result } = run({ missZ: 8 });
  assert.equal(result.compartments.find((c) => c.id === "centrale")?.level, "rottura");
  const what = h.losses.map((l) => l.what);
  assert.ok(what.includes("pompe") && what.includes("timoni"));
  assert.ok(h.samples.every((s) => s.pumpM3h === 0));
});

test("casi storici con i motori fermi: la scheda lo dichiara", () => {
  const still = EVENTS.filter((e) => e.setup?.drive === false);
  assert.ok(still.length >= 5);
  for (const e of still) assert.ok(e.assumed?.some((x) => /motori/i.test(x) && /timoni/i.test(x)), e.id);
});

test("link: la reazione viaggia, e i link vecchi restano con l'equipaggio al lavoro", () => {
  for (const pumps of [true, false])
    for (const drive of [true, false]) {
      const back = decodeCase(encodeCase({ ...DEFAULT_INPUT, pumps, drive }, null));
      assert.ok(back && back !== "guasto" && "input" in back);
      assert.equal(back.input.pumps, pumps);
      assert.equal(back.input.drive, drive);
    }
  assert.ok(!/[&#]r=/.test(encodeCase(DEFAULT_INPUT, null)));
});

test("etichette e confronto", () => {
  assert.equal(crewLabel({ pumps: true, drive: true }), "Pompe, timoni e motori");
  assert.deepEqual(otherCrew({ pumps: true, drive: false }), { pumps: false, drive: false });
  assert.deepEqual(otherCrew({ pumps: false, drive: false }), { pumps: true, drive: true });
});

test("la stessa richiesta non si ricalcola", () => {
  const { input, result, tl } = run({});
  assert.equal(buildTimeline(input, result), tl);
  const other = otherCrew(input);
  assert.notEqual(buildTimeline(other, result), tl);
  assert.equal(buildTimeline(input, result), tl);
});

test("parti emerse: niente in profondità, tutto il battello in aria, la poppa fuori spinge giù la poppa", () => {
  const boat = boatById("vii-c");
  const st = hullStations(boat);
  assert.deepEqual(emergedLoss(st, 20, 0), { t: 0, tm: 0 });
  near(emergedLoss(st, -10, 0).t, boat.dispSub, 0.01);
  const half = emergedLoss(st, 0, 0);
  near(half.t, boat.dispSub / 2, 0.01);
  const bowDown = emergedLoss(st, 10, -0.6);
  assert.ok(bowDown.t > 0 && bowDown.tm < 0);
});

test("chi emerge arriva a pelo d'acqua quasi in piano, non ritto fuori dall'acqua", () => {
  for (const p of [{ missZ: 14 }, { missZ: 18 }, event("u202-1943-06-02"), event("u175-1943-04-17")]) {
    const { h } = run(p);
    assert.ok(h.tSurface !== null);
    const s = hydroAt(h, h.t0 + h.tSurface);
    assert.ok(Math.abs(s.pitch) < (25 * Math.PI) / 180, `${JSON.stringify(p)} ${(s.pitch * 180) / Math.PI}`);
  }
});

test("modello 3D: i timoni ruotano sul loro perno, l'elica sul mozzo", () => {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.rotation.y = Math.PI / 2;
  pivot.scale.y = 1.2;
  root.add(pivot);
  const box = (name: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 1));
    m.name = name;
    m.position.set(x, y, z);
    pivot.add(m);
    return m;
  };
  const bow = box("bow_planes", 0, 1, 25);
  const screw = box("propeller_port", 1.5, -1, -30);
  const s = steeringOf(root);
  const h = { fore: 0.5, aft: 0, speed: 4 } as never;
  s.update(h, 0, 4);
  s.update(h, 0.1, 4);
  root.updateMatrixWorld(true);
  const c = (m: THREE.Mesh) => new THREE.Box3().setFromObject(m, true).getCenter(new THREE.Vector3());
  // I perni non si spostano: +Z del modello è +X della scena, e la quota è scalata.
  near(c(bow).distanceTo(new THREE.Vector3(25, 1.2, 0)), 0, 1e-6);
  near(c(screw).distanceTo(new THREE.Vector3(-30, -1.2, -1.5)), 0, 1e-6);
  // Angolo positivo: il bordo verso prua si alza.
  const lead = new THREE.Vector3(0, 0, 0.5).applyMatrix4(bow.matrixWorld);
  assert.ok(lead.x > 25 && lead.y > 1.2);
});
