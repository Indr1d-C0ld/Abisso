// Smoke test visivo: apre l'app in Chromium headless (WebGL software), scatta alcune
// viste e fallisce se la pagina registra errori in console.
// Uso: node scripts/smoke.mjs [url] [cartella-output]
// Env: GPU=1 usa la scheda video invece del WebGL software (più veloce).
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
const shoot = async (name, viewport, steps = []) => {
  const page = await browser.newPage({ viewport });
  page.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text().slice(0, 240)}`));
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(url);
  await page.waitForTimeout(5000);
  for (const label of steps) {
    await page.locator("button").getByText(label, { exact: true }).first().click();
    await page.waitForTimeout(1500);
  }
  await page.screenshot({ path: `${out}/${name}.png` });
  await page.close();
};

const pc = { width: 1440, height: 900 };
// Viste indipendenti: si aprono insieme.
await Promise.all([
  shoot("studio", pc),
  shoot("controllo", pc, ["Controllo"]),
  shoot("danni", pc, ["Danni"]),
  shoot("fisica", pc, ["Fisica"]),
  shoot("fonti", pc, ["Fonti"]),
  shoot("archivio", pc, ["Archivio"]),
  shoot("casi", pc, ["Casi"]),
  shoot("mobile", { width: 390, height: 844 }),
]);
await browser.close();

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`OK: nessun errore in console. Screenshot in ${out}/`);
