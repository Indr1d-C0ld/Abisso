// Primi piani di scafo, danno, armi e scoppio, sulla GPU vera (senza finestra).
// Uso: node scripts/primi-piani.mjs [url] [cartella] ; env SOLO=nome,nome sceglie gli scatti.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const url = process.argv[2] ?? "http://localhost:8080/";
const out = process.argv[3] ?? "test-results/primi-piani";
mkdirSync(out, { recursive: true });
const base = { boatId: "vii-c", weaponId: "mk7-heavy-torpex", pattern: "single", axisDepth: 30, burstDepth: 30, missX: 0, missZ: 9, spacing: 28, heading: 0, speedKn: 4, applyDrift: false, armWindow: 8, era: "1941" };
// nome: [istante, occhio(6), modifiche all'ingresso, vista]
const S = {
  prua: [0.5, [44, 4.5, 15, 22, 0.5, 0], {}],
  fianco: [0.5, [4, 1.2, 15, 0, 0.3, 0], {}],
  poppa: [0.5, [-43, 0.5, 13, -29, -0.8, 0], {}],
  torre: [0.5, [12, 7, 9, 3, 4.2, 0], {}],
  squarcio: [19, [2.5, 1.2, 8.5, 0, 0, 2.5], {}],
  "squarcio-largo": [19, [9, 3, 17, 0, 0, 0], {}],
  basso: [19, [3.5, 0.5, 9.5, -0.4, -1.6, 2.4], { axisDepth: 12, burstDepth: 16, missZ: 8 }],
  chiglia: [19, [4, -8.5, 6, 0, -2.2, 0], { burstDepth: 44, missZ: 3 }],
  controllo: [19, [6, 2, 12, 0, 0, 0], {}, { finish: "controllo" }],
  xxi: [0.5, [40, 5, 20, 14, 0, 0], { boatId: "xxi", era: "1944" }],
  xb: [0.5, [44, 7, 24, 14, 0, 0], { boatId: "xb" }],
  ixc: [0.5, [14, 7, 14, 0, 2, 0], { boatId: "ix-c", era: "1944" }],
  carica: [6, [3.4, 11.5, 14.5, 0, 10.5, 9], { axisDepth: 40, burstDepth: 40 }],
  lampo: [6.06, [16, 3, 34, 0, 0, 4], {}],
  onda: [6.9, [16, 3, 34, 0, 0, 4], {}],
  bolla: [14, [16, 3, 34, 0, 0, 4], {}],
  // Il getto dura un attimo attorno al primo collasso: gli istanti vengono dalla linea del tempo.
  getto: [13.12, [14, 2, 22, 0, 2, 5], {}],
  "getto-pieno": [13.23, [14, 2, 22, 0, 2, 5], {}],
  "getto-scafo": [14.6, [12, -5, 19, 0, -2, 2], { burstDepth: 38, missZ: 4 }],
  "getto-controllo": [13.2, [14, 2, 22, 0, 2, 5], {}, { finish: "controllo" }],
  collasso: [16.7, [16, 3, 34, 0, 0, 4], {}],
  emerso: [27.9, [30, 5.5, 20, 6, 2, 0], { missZ: 14 }],
};
const only = process.env.SOLO?.split(",") ?? Object.keys(S);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium", args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
const errs = new Set();
const shot = async (name) => {
  const [t, eye, patch, view] = S[name];
  const p = await b.newPage({ viewport: { width: 1580, height: 860 } });
  p.on("console", (m) => m.type() === "error" && errs.add(name + ": " + m.text().slice(0, 700)));
  p.on("pageerror", (e) => errs.add(name + ": " + e.message));
  await p.addInitScript(([i, v]) => { localStorage.setItem("abisso.input.v1", i); localStorage.setItem("abisso.view.v1", v); }, [JSON.stringify({ ...base, ...patch }), JSON.stringify({ finish: "atlantico", ...view })]);
  await p.goto(`${url}?t=${t}&occhio=${eye.join(",")}`);
  await p.waitForSelector(".timeline input");
  await p.addStyleTag({ content: ".hud,.overlay{display:none!important}" });
  await p.waitForTimeout(4200);
  await p.locator(".viewport").screenshot({ path: `${out}/${name}.png` });
  await p.close();
};
for (let i = 0; i < only.length; i += 5) await Promise.all(only.slice(i, i + 5).map(shot));
console.log(errs.size ? [...errs].join("\n") : "nessun errore in console");
await b.close();
process.exit(errs.size ? 1 : 0);
