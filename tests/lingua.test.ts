import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import type { SimInput } from "@/data/types";

// La lingua si decide al primo import di "@/i18n/lang": qui si caricano i dati in inglese.
process.env.ABISSO_LANG = "en";
const { EVENTS } = await import("@/data/events");
const { ALL_BOATS } = await import("@/data/boats");
const { WEAPONS } = await import("@/data/weapons");
const { INTERIOR } = await import("@/data/interior").then((m) => ({ INTERIOR: m }));
const { evaluate } = await import("@/sim/model");
const { fateOf } = await import("@/sim/fate");
const { buildTimeline } = await import("@/sim/timeline");
const { DEFAULT_INPUT } = await import("@/state/store");

const root = fileURLToPath(new URL("../", import.meta.url));

/** Parole che in una frase italiana mancano di rado e in una inglese non esistono. */
const ITALIAN =
  /(?<![\p{L}])(il|lo|la|le|gli|un|una|uno|di|del|dello|della|dei|degli|delle|dal|dalla|nel|nella|sul|sulla|che|non|con|sono|è|più|già|può|ma|se|da|alla|ai|anche|senza|fra|tra|battello|scafo|scoppio|carica|cariche|quota|lamiera|falle|acqua|poppa|prua|nessun|nessuna|nodi|locale|esito|danno|tipo|armi|prova)(?![\p{L}])|\p{L}+(zione|zioni|mento|menti|aggio|ità)(?![\p{L}])/iu;
/** Titoli, nomi e citazioni che restano come sono anche in inglese; e parole che sono identificatori. */
const ALLOWED = /^timoni di (prora|poppa)$|useLook fuori da una scena|FONTI-[A-Z-]+\.md|Mar del Plata|Rio de Oro|Paukenschlag|Das Boot|Druckkörper|Marinearchiv/g;
const italian = (s: string) => s.replace(ALLOWED, "").match(ITALIAN)?.[0];

const files = (readdirSync(root + "src", { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".d.ts"));

type Text = { file: string; line: number; text: string; side: "it" | "en" | "sola" };

/** I testi del programma: dentro `L(italiano, inglese)` con il loro lato, altrimenti "sola". */
function texts(file: string) {
  const sf = ts.createSourceFile(file, readFileSync(root + "src/" + file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: Text[] = [];
  const visit = (n: ts.Node, side: Text["side"]): void => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isTypeNode(n)) return;
    if (ts.isCallExpression(n) && n.expression.getText(sf) === "L") {
      visit(n.arguments[0], "it");
      visit(n.arguments[1], "en");
      return;
    }
    const isText = ts.isJsxText(n) || ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n);
    if (isText && n.text.trim()) out.push({ file, line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, text: n.text, side });
    ts.forEachChild(n, (c) => visit(c, side));
  };
  visit(sf, "sola");
  return out;
}
const all = files.flatMap(texts);
const list = (bad: (Text & { word?: string })[]) => bad.map((b) => `${b.file}:${b.line} «${b.word}» in: ${b.text.trim().slice(0, 90)}`).join("\n");

test("ogni frase italiana ha accanto il suo inglese", () => {
  assert.ok(all.filter((t) => t.side === "en").length > 900, "l'estrazione dei testi si è interrotta");
  // Una frase: almeno due parole e niente codice di shader. Gli identificatori restano in italiano.
  const alone = all.filter((t) => t.side === "sola" && /\p{L}{2,}[ ’']+\p{L}{2,}/u.test(t.text) && !/gl_|uniform |vec[234]|#include|float |\+=|;\n/.test(t.text));
  const bad = alone.map((t) => ({ ...t, word: italian(t.text) })).filter((t) => t.word);
  assert.equal(bad.length, 0, list(bad));
});

test("nelle traduzioni non resta italiano", () => {
  const ids = /^[a-z0-9-]+$/;
  const bad = all.filter((t) => t.side === "en" && !ids.test(t.text)).map((t) => ({ ...t, word: italian(t.text) })).filter((t) => t.word);
  assert.equal(bad.length, 0, list(bad));
});

test("fuori dalle traduzioni non ci sono numeri con la virgola", () => {
  const bad = all.filter((t) => t.side !== "it" && /(?<![\d,(])\d+,\d+(?![\d,]*\))/.test(t.text.replace(/M\.Dv\. 371,181|\d,\d{3}(?!\d)|^[\d\s,.-]+$/g, "")) && !/gl_|uniform |vec[234]|rgba|float /.test(t.text));
  assert.equal(bad.length, 0, list(bad));
});

/** Tutte le frasi di un oggetto, a qualunque profondità. */
function phrases(o: unknown, key = ""): string[] {
  if (typeof o === "string") return / /.test(o) || ["name", "label"].includes(key) ? [o] : [];
  if (Array.isArray(o)) return o.flatMap((x) => phrases(x, key));
  if (o && typeof o === "object") return Object.entries(o).flatMap(([k, v]) => phrases(v, k));
  return [];
}

test("schede e risultati escono in inglese, con i numeri all'inglese", () => {
  const shown = new Set(phrases([EVENTS, ALL_BOATS, WEAPONS, INTERIOR]));
  const cases: SimInput[] = [DEFAULT_INPUT, ...EVENTS.filter((e) => e.setup).map((e) => ({ ...DEFAULT_INPUT, ...e.setup }) as SimInput)];
  for (const boatId of ["ii-b", "ix-c", "xb", "xxi"]) cases.push({ ...DEFAULT_INPUT, boatId });
  cases.push({ ...DEFAULT_INPUT, axisDepth: 300 }, { ...DEFAULT_INPUT, missZ: 70 });
  for (const input of cases) {
    const r = evaluate(input);
    const tl = buildTimeline(input, r);
    phrases([r, tl.segments, tl.hydro.losses, fateOf(input, r, tl)]).forEach((p) => shown.add(p));
  }
  assert.ok(shown.size > 500);
  for (const p of shown) {
    assert.equal(italian(p), undefined, p.slice(0, 160));
    assert.ok(!/\d,\d{1,2}(?!\d)/.test(p.replace(/M\.Dv\. 371,181/g, "")), `virgola decimale: ${p.slice(0, 160)}`);
  }
});

test("le due pagine caricano lo stesso programma e si indicano a vicenda", () => {
  const [it, en] = ["index.html", "en.html"].map((f) => readFileSync(root + f, "utf8"));
  const entry = '<script type="module" src="/src/main.tsx"></script>';
  for (const page of [it, en]) {
    assert.ok(page.includes(entry));
    assert.match(page, /hreflang="it" href="https:\/\/timrouter\.dns\.army\/abisso\/"/);
    assert.match(page, /hreflang="en" href="https:\/\/timrouter\.dns\.army\/abisso\/en\.html"/);
  }
  assert.match(it, /<html lang="it">/);
  assert.match(en, /<html lang="en">/);
  const image = (p: string) => p.match(/og\.jpg\?v=\d+/)?.[0];
  assert.equal(image(it), image(en));
});
