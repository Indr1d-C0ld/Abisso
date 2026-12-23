// Smoke test visivo: apre l'app in Chromium headless (WebGL software), scatta alcune
// viste e fallisce se la pagina registra errori in console.
// Uso: node scripts/smoke.mjs [url] [cartella-output]
// Env: GPU=1 usa la scheda video invece del WebGL software (più veloce). Senza, la scena gira sul
// processore: qualità media, due pagine per volta e la resa Atlantico solo dove è la scena a
// contare, o i clic non trovano mai un momento libero.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const url = process.argv[2] ?? "http://localhost:8080/";
const out = process.argv[3] ?? "test-results";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  args: process.env.GPU
    ? ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"]
    : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const errors = [];
const together = process.env.GPU ? 8 : 2;
const patience = process.env.GPU ? 30_000 : 90_000;
const shoot = async (name, viewport, steps = [], file = "") => {
  const page = await browser.newPage({ viewport });
  page.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text().slice(0, 240)}`));
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  page.setDefaultTimeout(patience);
  if (!process.env.GPU) {
    const view = { quality: "media", finish: steps.length ? "controllo" : "atlantico" };
    await page.addInitScript((v) => localStorage.setItem("abisso.view.v1", v), JSON.stringify(view));
  }
  await page.goto(new URL(file, url).href);
  await page.waitForSelector(".viewport canvas", { state: "attached" });
  await page.waitForTimeout(5000);
  for (const label of steps) {
    // "=testo": aspetta che la riga dei locali lo mostri (gli arredi si costruiscono in disparte).
    if (label.startsWith("=")) {
      await page.locator(".rooms-hint").getByText(label.slice(1)).waitFor({ timeout: 2 * patience });
      await page.waitForTimeout(1500);
      continue;
    }
    await page.locator("button, a.lang").getByText(label, { exact: true }).first().click({ force: !process.env.GPU });
    await page.waitForTimeout(1500);
  }
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("vista", name);
  await page.close();
};

const pc = { width: 1440, height: 900 };
// Viste indipendenti: si aprono insieme, quante la macchina ne regge.
const views = [
  () => shoot("studio", pc),
  () => shoot("controllo", pc, ["Controllo"]),
  () => shoot("danni", pc, ["Danni"]),
  () => shoot("spaccato", pc, ["Vista ▾", "Spaccato", "=fianco verso di te", "Diesel"]),
  () => shoot("visita", pc, ["Vista ▾", "Visita", "=per camminare", "Ufficiali e radio"]),
  () => shoot("fisica", pc, ["Fisica"]),
  () => shoot("fonti", pc, ["Fonti"]),
  () => shoot("archivio", pc, ["Archivio"]),
  () => shoot("casi", pc, ["Casi"]),
  () => shoot("mobile", { width: 390, height: 844 }),
  () => shoot("en-damage", pc, ["Damage"], "en.html"),
  () => shoot("en-interior", pc, ["View ▾", "Walk", "=to walk", "Leave (Esc)", "=side facing you"], "en.html"),
  // Il passaggio di lingua conserva il caso e la scheda aperta.
  () => shoot("en-da-italiano", pc, ["Metodo", "English", "Cases"]),
];
await Promise.all(
  Array.from({ length: together }, async () => {
    for (let next = views.shift(); next; next = views.shift()) await next();
  }),
);
await browser.close();

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`OK: nessun errore in console. Screenshot in ${out}/`);
