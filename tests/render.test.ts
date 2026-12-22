// Il danno disegnato nello shader deve coincidere con quello calcolato dal modello.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chargeTerms, GLSL_EFFECT_FROM_U, GLSL_HOLE_EDGE, holeEdge } from "@/render/hullMaterial";
import { effectFromU, evaluate, severityAtPoint } from "@/sim/model";
import { DEFAULT_INPUT } from "@/state/store";

/** Traduce la funzione GLSL in JS (corpo fatto solo di if/return su float). */
function glslEffect(): (u: number) => number {
  const body = GLSL_EFFECT_FROM_U.replace(/float effectFromU\(\s*float u\s*\)/, "return function (u)");
  return new Function(body.replace(/(\d)\.0\b/g, "$1"))() as (u: number) => number;
}

test("effectFromU in GLSL è identica a quella del modello", () => {
  const f = glslEffect();
  for (let u = -0.5; u <= 8; u += 0.01) assert.ok(Math.abs(f(u) - effectFromU(u)) < 1e-9, `u=${u}`);
});

test("chargeTerms riproduce severityAtPoint sul fasciame esterno", () => {
  for (const patch of [{}, { pattern: "diamond5" as const, weaponId: "mk7-amatol" }, { armWindow: 0, missZ: 0 }]) {
    const r = evaluate({ ...DEFAULT_INPUT, ...patch });
    for (let i = 0; i < 400; i++) {
      const x = (i % 20) * 4 - 40;
      const y = ((i * 7) % 11) - 5;
      const z = ((i * 13) % 17) - 8;
      let m = 0;
      for (const c of r.charges) {
        const t = chargeTerms(c);
        if (!t) continue;
        m = Math.max(m, effectFromU(Math.hypot(x - c.x, y - c.y, z - c.z) / t.radius) * t.k);
      }
      assert.ok(Math.abs(m - severityAtPoint(r.charges, x, y, z, "outer")) < 1e-9);
    }
  }
});

test("costanti GLSL della frusta = quelle della forma modale in response.ts", async () => {
  const { BETA_L } = await import("@/sim/response");
  const src = (await import("node:fs")).readFileSync(new URL("../src/render/hullMaterial.ts", import.meta.url), "utf8");
  const beta = Number(/float b = ([\d.]+) \*/.exec(src)?.[1]);
  const sigma = Number(/- ([\d.]+) \* \( sinh/.exec(src)?.[1]);
  const expected = (Math.cosh(BETA_L) - Math.cos(BETA_L)) / (Math.sinh(BETA_L) - Math.sin(BETA_L));
  assert.ok(Math.abs(beta - BETA_L) < 1e-8, `beta ${beta}`);
  assert.ok(Math.abs(sigma - expected) < 1e-8, `sigma ${sigma} vs ${expected}`);
});

test("contorno dello squarcio: shader e petali usano la stessa curva", () => {
  // Il corpo GLSL si traduce in JavaScript e si confronta con la copia TypeScript.
  const body = GLSL_HOLE_EDGE.replace(/float holeEdge\([^)]*\) \{/, "").replace(/\}\s*$/, "").replace(/float /g, "const ").replace(/\b(pow|cos|sin)\(/g, "Math.$1(");
  const glsl = new Function("th", "petals", "phase", body) as (th: number, petals: number, phase: number) => number;
  for (const petals of [0, 4, 5, 6])
    for (const phase of [0, 1.7, 5.1])
      for (let th = -3.1; th < 3.1; th += 0.37) {
        const v = holeEdge(th, petals, phase);
        assert.ok(Math.abs(v - glsl(th, petals, phase)) < 1e-9);
        assert.ok(v > 0.75 && v < 1.3, `raggio ${v}`);
      }
});
