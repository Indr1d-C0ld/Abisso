import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (p: string) => readFileSync(root + p, "utf8");

/** File raggiunti dagli import statici (non `import()`, non `import type`), con i pacchetti usati. */
function staticGraph(entry: string) {
  const files = new Set<string>();
  const packages = new Map<string, string>();
  const walk = (file: string) => {
    if (files.has(file)) return;
    files.add(file);
    for (const [, spec] of read(file).matchAll(/^(?:import|export)\s+(?!type\b)(?:[^"';]*?\sfrom\s+)?"([^"]+)"/gm)) {
      if (!spec.startsWith("@/")) {
        if (!spec.startsWith(".")) packages.set(spec, file);
        continue;
      }
      const base = "src/" + spec.slice(2);
      const found = [".ts", ".tsx", ""].map((e) => base + e).find((f) => existsSync(root + f));
      assert.ok(found, `${file}: ${spec} non trovato`);
      walk(found);
    }
  };
  walk(entry);
  return { files, packages };
}

test("motore 3D e grafici restano fuori dal codice iniziale", () => {
  const { files, packages } = staticGraph("src/main.tsx");
  assert.ok(files.has("src/components/abisso/Report.tsx"), "il percorso degli import si è interrotto");
  for (const [name, from] of packages) assert.ok(!/^(three|@react-three|postprocessing|recharts)/.test(name), `${name} arriva subito, da ${from}`);
});

test("ogni modello citato esiste ed è compresso", () => {
  const dir = root + "public/models/";
  const cited = ["boatModels", "chargeModels"].flatMap((f) => [...read(`src/components/abisso/${f}.ts`).matchAll(/url\("([^"]+\.glb)"\)/g)].map((m) => m[1]));
  assert.ok(cited.length >= 15);
  for (const f of cited) assert.ok(existsSync(dir + f), f);
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".glb"))) {
    const b = readFileSync(dir + f);
    const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
    assert.ok(json.extensionsUsed?.includes("EXT_meshopt_compression"), `${f}: lanciare node scripts/comprimi-modelli.mjs`);
  }
});
