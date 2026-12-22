// Fotogrammi dei casi storici con la regia, sulla GPU vera (senza finestra).
// Uso: node scripts/casi-shots.mjs [url] [cartella]; con …/en.html i fotogrammi escono in inglese.
// Env: CASI=0,3 (indici fra i ricostruibili), ISTANTI=0.45,1 (frazioni della barra),
//      VISTA=1600x900, SOLO=1 (toglie i pannelli dalla vista).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const url = process.argv[2] ?? "http://localhost:8080/";
const out = process.argv[3] ?? "test-results/casi";
mkdirSync(out, { recursive: true });
const en = new URL(url).pathname.endsWith("en.html");
const casi = (process.env.CASI ?? "0,1,2,3,4,5,6").split(",").map(Number);
const istanti = (process.env.ISTANTI ?? "0.15,0.45,0.62,0.85,1").split(",").map(Number);
const [width, height] = (process.env.VISTA ?? "1600x900").split("x").map(Number);
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"],
});
const errs = new Set();
const seek = (p, f) =>
  p.evaluate((f) => {
    const i = document.querySelector(".timeline input");
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, String(f * Number(i.max)));
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }, f);
const caso = async (k) => {
  const p = await b.newPage({ viewport: { width, height } });
  p.on("console", (m) => m.type() === "error" && errs.add(m.text().slice(0, 400)));
  p.on("pageerror", (e) => errs.add(e.message));
  await p.goto(`${url}?t=1`);
  await p.waitForSelector(".timeline input");
  await p.getByRole("button", { name: en ? "Cases" : "Casi", exact: true }).click();
  await p.locator(".hist", { hasText: en ? "Reconstruction available" : "Ipotesi richiamabile" }).nth(k).click();
  await p.getByRole("button", { name: en ? "Reconstruct in the studio" : "Ricostruisci nello studio" }).click();
  await p.getByRole("button", { name: en ? "Atlantic" : "Atlantico", exact: true }).click();
  if (process.env.SOLO) await p.addStyleTag({ content: ".hud,.overlay{display:none!important}" });
  await p.waitForTimeout(2500);
  for (const f of istanti) {
    await seek(p, f);
    await p.waitForTimeout(500);
    await p.locator(".viewport").screenshot({ path: `${out}/caso${k}-${Math.round(f * 100)}.png` });
  }
  await p.close();
};
for (let i = 0; i < casi.length; i += 4) await Promise.all(casi.slice(i, i + 4).map(caso));
console.log(errs.size ? [...errs].join("\n") : "nessun errore in console");
await b.close();
process.exit(errs.size ? 1 : 0);
