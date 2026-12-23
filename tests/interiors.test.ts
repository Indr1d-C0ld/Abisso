import { test } from "node:test";
import assert from "node:assert/strict";
import { boatById, BOATS } from "@/data/boats";
import type { Family } from "@/data/types";
import { makeRoom } from "@/render/interior/build";
import { MAT } from "@/render/interior/mesher";
import { ROOM_LABEL } from "@/render/interior/names";
import { planOf, walkAt } from "@/render/interior/plan";
import { buildRoom } from "@/render/interior/rooms";

/** Un battello per famiglia: gli interni dipendono dalla famiglia, non dalla variante. */
const ONE: Record<Family, string> = { II: "ii-b", VII: "vii-c", IX: "ix-c", XB: "xb", XXI: "xxi" };
const TOP = Math.max(...Object.values(MAT));

test("pianta: ogni battello ha un locale per compartimento, contigui da poppa a prua", () => {
  for (const b of BOATS) {
    const p = planOf(b);
    assert.deepEqual(p.rooms.map((r) => r.id), b.compartments.map((c) => c.id), b.id);
    assert.equal(p.bulkheads.length, p.rooms.length - 1);
    p.rooms.forEach((r, i) => {
      assert.ok(r.x1 - r.x0 > 2, `${b.id} ${r.id} lungo ${r.x1 - r.x0}`);
      if (i > 0) assert.ok(Math.abs(r.x0 - p.rooms[i - 1].x1) < 1e-6);
      assert.ok(ROOM_LABEL[r.kind], r.kind);
    });
    const c = p.rooms.find((r) => r.kind === "centrale")!;
    assert.ok(p.tower.x0 >= c.x0 && p.tower.x1 <= c.x1, `${b.id}: la torretta sta sulla centrale`);
  }
});

test("pianta: i locali del VIIC tornano con volumi e centri del manuale M.Dv. 371/181", () => {
  const b = boatById("vii-c");
  const p = planOf(b);
  // [volume m³, centro m] delle camere stagne dichiarate; qui il volume è quello geometrico lordo.
  const manual: Record<string, [number, number]> = { poppa: [62, -18.75], diesel: [88, -10.95], "batt-pp": [47, -4.55], centrale: [45, 2.3], "batt-pr": [77, 9.65], prua: [72, 18.85] };
  for (const r of p.rooms) {
    let v = 0, m = 0;
    for (let i = 0; i < 200; i++) {
      const x = r.x0 + ((i + 0.5) / 200) * (r.x1 - r.x0);
      const a = Math.PI * p.R(x) ** 2 * ((r.x1 - r.x0) / 200);
      v += a;
      m += a * x;
    }
    const [vol, at] = manual[r.id];
    assert.ok(Math.abs(m / v - at) < 0.75, `${r.id}: centro ${(m / v).toFixed(2)} contro ${at}`);
    // Il manuale dà il volume libero: arredi e macchine ne tolgono fino a due terzi (centrale, sotto il pavimento).
    assert.ok(vol < v && vol > 0.33 * v, `${r.id}: ${vol} su ${v.toFixed(0)} m³ lordi`);
  }
});

test("visita: l'occhio resta dentro lo scafo e passa in mezzo ai portelli", () => {
  for (const id of Object.values(ONE)) {
    const p = planOf(boatById(id));
    const lane = p.rooms.flatMap((r) => r.walk);
    for (let x = lane[0][0]; x < lane[lane.length - 1][0]; x += 0.05) {
      const w = walkAt(p, x);
      assert.ok(Math.hypot(w.eye, w.z) < p.R(x) - 0.12, `${id} x ${x.toFixed(2)}: occhio a ${w.eye.toFixed(2)}`);
      assert.ok(w.eye > w.floor + 0.55, `${id} x ${x.toFixed(2)}: ${(w.eye - w.floor).toFixed(2)} m dal pavimento`);
    }
    for (const b of p.bulkheads) {
      const w = walkAt(p, b.x + b.dish);
      const dy = Math.abs(w.eye - b.opening.y), dz = Math.abs(w.z - b.opening.z);
      const [ry, rz] = b.opening.kind === "round" ? [b.opening.r, b.opening.r] : [b.opening.h / 2, b.opening.w / 2];
      assert.ok(dy < ry - 0.08 && dz < rz - 0.08, `${id}: paratia a ${b.x.toFixed(1)}, scarto ${dy.toFixed(2)} ${dz.toFixed(2)}`);
    }
  }
});

for (const [family, id] of Object.entries(ONE)) {
  test(`arredi ${family}: finiti, dentro il corpo resistente, entro il limite di triangoli`, () => {
    const p = planOf(boatById(id));
    let total = 0;
    p.rooms.forEach((r, i) => {
      const k = buildRoom(p, i);
      const g = k.build();
      total += k.triangles;
      assert.ok(k.triangles > 8000, `${id} ${r.id}: solo ${k.triangles} triangoli`);
      assert.ok(new Set(k.lamps.map((l) => l.group)).size === 2, `${id} ${r.id}: due gruppi di lampade`);
      const n = g.position.length / 3;
      let out = 0, worst = 0;
      for (let v = 0; v < n; v++) {
        const x = g.position[v * 3], y = g.position[v * 3 + 1], z = g.position[v * 3 + 2];
        assert.ok(Number.isFinite(x + y + z), `${id} ${r.id}: vertice ${v}`);
        assert.ok(g.mat[v * 4] <= TOP);
        const over = Math.hypot(y, z) - p.rim(x, Math.atan2(z, y));
        // Sopra la centrale c'è la torretta; alle estremità i fondi bombati e i tubi escono.
        // Fondi e labbri del taglio seguono le paratie, che sul XXI chiudono anche il lobo.
        if (over > 0.09 && g.mat[v * 4] !== MAT.shell && g.mat[v * 4] !== MAT.cut && !(r.kind === "centrale" && y > 0) && Math.abs(x) < p.half) {
          out++;
          worst = Math.max(worst, over);
        }
      }
      assert.ok(out < n * 0.0005 && worst < 0.2, `${id} ${r.id}: ${out} vertici su ${n} fuori, fino a ${worst.toFixed(2)} m`);
      for (const v of g.index) if (v >= n) assert.fail(`${id} ${r.id}: indice ${v}`);
    });
    assert.ok(total > 200_000 && total < 620_000, `${id}: ${total} triangoli`);
  });
}

test("luce: il locale è illuminato, il buio resta fuori, e i valori sono finiti", () => {
  const p = planOf(boatById("vii-c"));
  const i = p.rooms.findIndex((r) => r.id === "batt-pp");
  const { light, lamps } = makeRoom("vii-c", i, p);
  assert.ok(lamps >= 4);
  const [nx, ny, nz] = light.dims;
  assert.equal(light.a.length, nx * ny * nz * 4);
  assert.equal(light.open.length, nx * ny * nz);
  // Mezza precisione: esponente 31 vorrebbe dire infinito o NaN.
  for (const q of [light.a, light.b]) for (const v of q) if ((v & 0x7c00) === 0x7c00) assert.fail("valore non finito");
  const at = (x: number, y: number, z: number) => {
    const c = [x, y, z].map((v, k) => Math.floor(((v - light.min[k]) / light.size[k]) * light.dims[k]));
    return ((c[2] * ny + c[1]) * nx + c[0]) * 4 + 3;
  };
  const mid = (p.rooms[i].x0 + p.rooms[i].x1) / 2;
  assert.ok(light.a[at(mid, 1.2, 0)] + light.b[at(mid, 1.2, 0)] > 0, "luce diffusa in mezzo al locale");
});
