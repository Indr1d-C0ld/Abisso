import { CH, DIAL, Kit, P, PANEL } from "@/render/interior/kit";
import type { Label } from "@/render/interior/cells";
import { add, unit, type Paint, type V3 } from "@/render/interior/mesher";

/**
 * Macchine e impianti. Le proporzioni vengono dal piano generale del VIIC, dai manuali
 * M.Dv. 371/181 e 371/184 e dalle fotografie dell'U-570: non sono rilievi dei singoli
 * apparecchi. Tutte le funzioni disegnano nel riferimento corrente; quelle di fianco si
 * chiamano dentro `k.on(lato)`, con +z verso la murata.
 */
const UP: V3 = [0, 1, 0];
const IN: V3 = [0, 0, -1];

/** Diesel a sei o più cilindri in linea, visto dalla corsia. `z` è la mezzeria, `w` la larghezza. */
export function diesel(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, w: number, cylinders = 6) {
  const H = y1 - y0;
  const L = x1 - x0;
  const m = P.machine, d = P.machineDark;
  const zi = z - w / 2, zo = z + w / 2;
  const cx0 = x0 + L * 0.09, cx1 = x1 - L * 0.12;
  const pitch = (cx1 - cx0) / cylinders;
  // Basamento e incastellatura.
  k.box(x0, y0, zi + 0.02, x1, y0 + H * 0.2, zo, d, 0.02);
  k.box(x0 + 0.03, y0 + H * 0.2, zi + 0.05, x1 - 0.03, y0 + H * 0.47, zo - 0.04, m, 0.025);
  k.box(cx0 - 0.05, y0 + H * 0.47, zi + 0.14, cx1 + 0.05, y0 + H * 0.52, zo - 0.08, d, 0.01);
  const yc = y0 + H * 0.52;
  const yh = y0 + H * 0.77;
  for (let i = 0; i < cylinders; i++) {
    const c = cx0 + pitch * (i + 0.5);
    // Portella d'ispezione del carter, con le galletto agli angoli.
    const pw = pitch * 0.36;
    k.box(c - pw, y0 + H * 0.225, zi + 0.025, c + pw, y0 + H * 0.44, zi + 0.055, d, 0.012);
    k.box(c - pw * 0.82, y0 + H * 0.25, zi + 0.012, c + pw * 0.82, y0 + H * 0.415, zi + 0.03, m, 0.01);
    for (const sx of [-1, 1]) for (const sy of [0.24, 0.425]) k.cyl([c + sx * pw * 0.9, y0 + H * sy, zi + 0.03], [c + sx * pw * 0.9, y0 + H * sy, zi], 0.014, 0.012, P.steel, 6);
    // Cilindro: camicia e testa separate dalla vicina da una fessura.
    k.box(c - pitch * 0.43, yc, zi + 0.17, c + pitch * 0.43, yh, zo - 0.13, m, 0.03);
    k.box(c - pitch * 0.45, yh, zi + 0.12, c + pitch * 0.45, y0 + H * 0.87, zo - 0.1, d, 0.02);
    for (const sx of [-0.32, 0.32]) for (const sz of [0.16, w - 0.16]) k.cyl([c + sx * pitch, y0 + H * 0.87, zi + sz], [c + sx * pitch, y0 + H * 0.895, zi + sz], 0.022, 0.022, P.steel, 6);
    // Valvole con le molle, bilancieri, polverizzatore.
    for (const sx of [-0.2, 0.2]) {
      for (const sz of [0.36, 0.6]) {
        const p: V3 = [c + sx * pitch, y0 + H * 0.87, zi + w * sz];
        const prof: [number, number][] = [];
        for (let q = 0; q <= 8; q++) prof.push([q % 2 ? 0.034 : 0.026, q * 0.0125]);
        k.lathe(p, UP, prof, P.steel, 9);
        k.cyl(add(p, UP, 0.1), add(p, UP, 0.118), 0.03, 0.03, P.steelDark, 8);
      }
      k.box(c + sx * pitch - 0.02, y0 + H * 0.87 + 0.115, zi + w * 0.16, c + sx * pitch + 0.02, y0 + H * 0.87 + 0.15, zi + w * 0.64, P.steelDark, 0.008);
      // Aste delle punterie: la fila lucida che riempie la corsia nelle fotografie.
      k.cyl([c + sx * pitch, y0 + H * 0.5, zi + 0.05], [c + sx * pitch, y0 + H * 0.87 + 0.13, zi + 0.09], 0.0175, 0.0175, P.chrome, 8, "");
      k.cyl([c + sx * pitch, y0 + H * 0.5, zi + 0.05], [c + sx * pitch, y0 + H * 0.56, zi + 0.055], 0.03, 0.026, P.steelDark, 8);
      k.box(c + sx * pitch - 0.024, y0 + H * 0.87 + 0.11, zi + 0.05, c + sx * pitch + 0.024, y0 + H * 0.87 + 0.17, zi + w * 0.2, P.steelDark, 0.01);
    }
    k.cyl([c - pitch * 0.3, y0 + H * 0.87 + 0.075, zi + w * 0.26], [c + pitch * 0.3, y0 + H * 0.87 + 0.075, zi + w * 0.26], 0.02, 0.02, P.steel, 8);
    k.cyl([c, y0 + H * 0.87, zi + w * 0.48], [c, y0 + H * 0.87 + 0.13, zi + w * 0.48], 0.03, 0.02, P.brass, 8);
    k.pipe([[c, y0 + H * 0.87 + 0.12, zi + w * 0.48], [c, y0 + H * 0.87 + 0.19, zi + w * 0.4], [c + pitch * 0.12, y0 + H * 0.87 + 0.12, zi + 0.06], [c + pitch * 0.12, y0 + H * 0.6, zi + 0.07]], 0.007, P.copper, { segs: 5, bend: 0.06 });
    // Rubinetto indicatore sul lato corsia.
    k.cyl([c, y0 + H * 0.82, zi + 0.12], [c, y0 + H * 0.82, zi + 0.03], 0.013, 0.013, P.brass, 6);
    k.wheel([c, y0 + H * 0.82, zi + 0.02], IN, 0.032, P.black, 4);
    k.sphere([c, y0 + H * 0.82, zi + 0.07], 0.022, P.brass, 8);
    // Pompa del combustibile e il suo raccordo.
    k.box(c + pitch * 0.02, y0 + H * 0.535, zi + 0.04, c + pitch * 0.24, y0 + H * 0.61, zi + 0.16, P.machineDark, 0.012);
    k.cyl([c + pitch * 0.12, y0 + H * 0.605, zi + 0.09], [c + pitch * 0.12, y0 + H * 0.65, zi + 0.09], 0.022, 0.014, P.brass, 8);
    // Acqua di raffreddamento: curva dal collettore alla testa.
    k.pipe([[c - pitch * 0.24, y0 + H * 0.5, zi + 0.1], [c - pitch * 0.24, y0 + H * 0.8, zi + 0.08], [c - pitch * 0.24, y0 + H * 0.83, zi + 0.16]], 0.021, P.machineDark, { segs: 7, bend: 0.05 });
    // Scarico: dal lato murata al collettore coibentato.
    k.pipe([[c, y0 + H * 0.81, zo - 0.12], [c, y0 + H * 0.81, zo + 0.02], [c, y0 + H * 0.74, zo + 0.1]], 0.07, P.canvas, { segs: 10, bend: 0.12 });
  }
  // Collettori lungo il motore.
  k.cyl([cx0 - 0.1, y0 + H * 0.73, zo + 0.1], [cx1 + 0.25, y0 + H * 0.73, zo + 0.1], 0.13, 0.13, P.canvas, 14);
  for (let i = 1; i < cylinders; i++) k.cyl([cx0 + pitch * i - 0.012, y0 + H * 0.73, zo + 0.1], [cx0 + pitch * i + 0.012, y0 + H * 0.73, zo + 0.1], 0.137, 0.137, P.steelDark, 14, "");
  k.cyl([cx0 - 0.08, y0 + H * 0.5, zi + 0.1], [cx1 + 0.08, y0 + H * 0.5, zi + 0.1], 0.042, 0.042, P.machineDark, 10);
  k.cyl([cx0 - 0.08, y0 + H * 0.655, zi + 0.075], [cx1 + 0.08, y0 + H * 0.655, zi + 0.075], 0.016, 0.016, P.copper, 7);
  // Mancorrente di acciaio lucido lungo la corsia.
  const yr = y0 + H * 0.7;
  k.pipe([[cx0 - 0.06, yr, zi + 0.12], [cx0 - 0.06, yr, zi - 0.035], [cx1 + 0.06, yr, zi - 0.035], [cx1 + 0.06, yr, zi + 0.12]], 0.015, P.chrome, { segs: 8, bend: 0.06 });
  // Testata di manovra: volantino d'avviamento, leve, quadretto.
  const s = x1 - L * 0.055;
  k.box(x1 - L * 0.11, y0 + H * 0.47, zi + 0.1, x1 - 0.02, y0 + H * 0.74, zo - 0.2, m, 0.03);
  k.wheel([s, y0 + H * 0.62, zi + 0.02], IN, 0.15, P.steel, 5);
  k.cyl([s, y0 + H * 0.62, zi + 0.02], [s, y0 + H * 0.62, zi + 0.12], 0.024, 0.024, P.steel, 8);
  for (const dx of [-0.12, 0.12]) {
    k.cyl([s + dx, y0 + H * 0.47, zi + 0.07], [s + dx * 1.15, y0 + H * 0.47 + 0.3, zi - 0.01], 0.01, 0.01, P.chrome, 6);
    k.sphere([s + dx * 1.15, y0 + H * 0.47 + 0.31, zi - 0.012], 0.024, P.black, 8);
  }
  // Quadretto con i manometri di olio, acqua e aria, e la targa del costruttore.
  k.box(x1 - L * 0.108, y0 + H * 0.745, zi + 0.1, x1 - 0.03, y0 + H * 0.92, zi + 0.16, P.black, 0.01);
  for (let i = 0; i < 6; i++) {
    const gx = x1 - L * 0.108 + ((L * 0.108 - 0.03) * ((i % 3) + 0.5)) / 3;
    k.gauge([gx, y0 + H * (i < 3 ? 0.875 : 0.79), zi + 0.098], IN, 0.042, i === 1 ? DIAL.rpm : i % 2 ? DIAL.temp : DIAL.bar16, i === 1 ? CH.diesel : undefined, P.brass);
  }
  // Coperchio di testa con la corona di bulloni.
  k.box(x1 - 0.02, y0 + H * 0.5, zi + 0.14, x1 + 0.006, y0 + H * 0.72, zo - 0.48, d, 0.008);
  for (let i = 0; i < 5; i++) for (const y of [0.515, 0.705]) k.cyl([x1 + 0.004, y0 + H * y, zi + 0.17 + (i * (w - 0.68)) / 4], [x1 + 0.024, y0 + H * y, zi + 0.17 + (i * (w - 0.68)) / 4], 0.012, 0.012, P.steel, 6);
  for (let i = 0; i < 7; i++) for (const y of [0.24, 0.43]) k.cyl([x1 - 0.032, y0 + H * y, zi + 0.1 + (i * (w - 0.24)) / 6], [x1 - 0.012, y0 + H * y, zi + 0.1 + (i * (w - 0.24)) / 6], 0.014, 0.014, P.steel, 6);
  k.pipe([[x1 - 0.02, y0 + H * 0.34, zi + 0.3], [x1 + 0.12, y0 + H * 0.34, zi + 0.3], [x1 + 0.12, y0 + 0.02, zi + 0.3]], 0.05, P.seaGreen, { bend: 0.09 });
  k.pipe([[x1 - 0.02, y0 + H * 0.3, zo - 0.25], [x1 + 0.16, y0 + H * 0.3, zo - 0.25], [x1 + 0.16, y0 + H * 0.62, zo - 0.25]], 0.035, P.copper, { bend: 0.09 });
  // Volano e giunto verso poppa.
  k.cyl([x0 - 0.1, y0 + H * 0.3, z], [x0, y0 + H * 0.3, z], w * 0.42, w * 0.42, P.steelDark, 26);
  k.cyl([x0 - 0.34, y0 + H * 0.3, z], [x0 - 0.1, y0 + H * 0.3, z], 0.12, 0.16, P.steel, 14);
  // Turbina o soffiante di sovralimentazione in testa.
  k.lathe([x1 - 0.02, y0 + H * 0.63, zo - 0.22], [1, 0, 0], [[0.001, 0], [0.2, 0], [0.23, 0.04], [0.23, 0.15], [0.16, 0.24], [0.1, 0.27], [0.001, 0.27]], m, 18);
  k.box(x1 - 0.03, y0 + H * 0.2, zi + 0.12, x1 + 0.12, y0 + H * 0.44, zo - 0.1, d, 0.03);
}

/** Motore elettrico di propulsione: cassa a due metà con anelli, portelle delle spazzole, asse. */
export function eMotor(k: Kit, x0: number, x1: number, y: number, z: number, r: number, shaftTo: number, shaftFrom = x1 + 0.3) {
  const a: V3 = [x0, y, z];
  const L = x1 - x0;
  k.lathe(a, [1, 0, 0], [[0.12, 0], [r * 0.66, 0.02], [r * 0.9, 0.1], [r * 0.94, L * 0.24], [r, L * 0.24], [r, L * 0.76], [r * 0.94, L * 0.76], [r * 0.9, L - 0.1], [r * 0.66, L - 0.02], [0.12, L]], P.greyLight, 30);
  for (const f of [0.24, 0.5, 0.76]) k.cyl([x0 + L * f - 0.022, y, z], [x0 + L * f + 0.022, y, z], r * 1.045, r * 1.045, P.grey, 30);
  // Flangia orizzontale fra le due metà, bullonata.
  for (const s of [-1, 1]) {
    k.box(x0 + L * 0.06, y - 0.025, z + s * r * 0.96 - 0.05, x1 - L * 0.06, y + 0.025, z + s * r * 0.96 + 0.05, P.grey, 0.008);
    for (let i = 0; i < 9; i++) k.cyl([x0 + L * (0.1 + i * 0.1), y + 0.02, z + s * r * 1.0], [x0 + L * (0.1 + i * 0.1), y + 0.045, z + s * r * 1.0], 0.015, 0.015, P.steel, 6);
  }
  // Feritoie dell'aria e portelle del collettore.
  for (const f of [0.13, 0.87]) {
    for (let i = 0; i < 7; i++) {
      const th = -1.15 + i * 0.36;
      const c: V3 = [x0 + L * f, y + Math.cos(th) * r * 0.95, z + Math.sin(th) * r * 0.95];
      k.at(...c, () => {
        k.box(-L * 0.055, -0.01, -0.075, L * 0.055, 0.012, 0.075, P.grey, 0.006);
        for (let q = 0; q < 4; q++) k.box(-L * 0.04, 0.012, -0.055 + q * 0.033, L * 0.04, 0.016, -0.04 + q * 0.033, P.black);
      }, { x: th });
    }
  }
  k.box(x0 + L * 0.3, y + r * 0.94, z - 0.2, x1 - L * 0.3, y + r + 0.13, z + 0.2, P.grey, 0.02);
  // Le basi si fermano sul fasciame.
  const bed = (x: number, half: number, low: number) => Math.max(low, -k.wall(x, Math.abs(z) + half, 0.02));
  for (const f of [0.28, 0.72]) k.box(x0 + L * f - 0.07, bed(x0 + L * f, r * 0.85, y - r - 0.12), z - r * 0.85, x0 + L * f + 0.07, y - r * 0.45, z + r * 0.85, P.greyDark, 0.02);
  // Asse, cuscinetti e giunto.
  // L'asse esce dal corpo resistente dove la poppa si stringe: lì c'è il premistoppa.
  let out = shaftTo;
  while (out < x0 - 0.3 && Math.hypot(y, z) + 0.16 > k.R(out)) out += 0.05;
  if (out > shaftTo) {
    k.lathe([out, y, z], [1, 0, 0], [[0.088, 0], [0.16, 0], [0.16, 0.05], [0.12, 0.07], [0.12, 0.2], [0.15, 0.21], [0.15, 0.25], [0.088, 0.26]], P.brass, 18);
    shaftTo = out;
  }
  k.cyl([shaftTo, y, z], [x0, y, z], 0.085, 0.085, P.steel, 14);
  k.cyl([x1, y, z], [shaftFrom, y, z], 0.085, 0.085, P.steel, 14);
  for (let x = x0 - 0.45; x > shaftTo + 0.2; x -= 1.25) {
    k.box(x - 0.12, bed(x - 0.12, 0.17, y - 0.36), z - 0.17, x + 0.12, y + 0.02, z + 0.17, P.greyDark, 0.02);
    k.cyl([x - 0.1, y, z], [x + 0.1, y, z], 0.17, 0.17, P.grey, 14);
    k.cyl([x, y + 0.16, z], [x, y + 0.22, z], 0.025, 0.02, P.brass, 8);
  }
  k.cyl([x1 + 0.08, y, z], [x1 + 0.2, y, z], 0.2, 0.2, P.steelDark, 16);
}

/** Quadro di propulsione: pannelli inclinati con strumenti, coltelli e reostati. */
export function switchboard(k: Kit, x0: number, x1: number, y0: number, y1: number, zi: number, zo: number, names: Label[] = ["E-Masch. Stb"]) {
  k.box(x0, y0, zi + 0.02, x1, y1, zo, P.grey, 0.015);
  const n = Math.max(2, Math.round((x1 - x0) / 0.62));
  const w = (x1 - x0) / n;
  const H = y1 - y0;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w + 0.02, b = a + w - 0.04, c = (a + b) / 2;
    k.box(a, y0 + H * 0.36, zi, b, y1 - 0.03, zi + 0.03, P.marble, 0.006);
    k.box(a, y0 + 0.03, zi + 0.002, b, y0 + H * 0.33, zi + 0.03, P.greyLight, 0.01);
    k.gauge([c - w * 0.22, y1 - 0.15, zi - 0.004], IN, 0.085, DIAL.amp, CH.amp);
    k.gauge([c + w * 0.22, y1 - 0.15, zi - 0.004], IN, 0.085, i % 2 ? DIAL.volt : DIAL.rpm, i % 2 ? CH.volt : CH.shaft);
    // Sezionatori a coltello con le impugnature.
    for (let q = 0; q < 3; q++) {
      const x = c + (q - 1) * w * 0.26;
      const y = y0 + H * 0.52;
      const shut = (i + q) % 3 !== 0;
      for (const yy of [y - 0.07, y + 0.07]) k.box(x - 0.022, yy - 0.014, zi - 0.035, x + 0.022, yy + 0.014, zi, P.brass, 0.004);
      if (shut) k.box(x - 0.006, y - 0.09, zi - 0.045, x + 0.006, y + 0.09, zi - 0.02, P.copper);
      else k.box(x - 0.006, y - 0.075, zi - 0.16, x + 0.006, y - 0.055, zi - 0.02, P.copper);
      const g: V3 = shut ? [x, y + 0.1, zi - 0.05] : [x, y - 0.065, zi - 0.17];
      k.cyl(add(g, [1, 0, 0], -0.035), add(g, [1, 0, 0], 0.035), 0.013, 0.013, P.black, 8);
    }
    if (i % 2 === 0) {
      k.wheel([c, y0 + H * 0.185, zi - 0.075], IN, Math.min(0.13, H * 0.12), P.black, 5);
      k.cyl([c, y0 + H * 0.185, zi - 0.075], [c, y0 + H * 0.185, zi + 0.01], 0.018, 0.018, P.steel, 7);
    } else k.panel([c, y0 + H * 0.18, zi + 0.002], IN, w * 0.78, H * 0.24, i % 4 === 1 ? PANEL.fuses : PANEL.switches);
    k.label([c, y0 + H * 0.36 - 0.012, zi - 0.002], IN, names[i % names.length], Math.min(0.2, w * 0.4));
  }
  // Testate: sportello imbullonato con le feritoie, e i cavi che escono dall'alto.
  for (const [x, d] of [[x0, -1], [x1, 1]] as const) {
    const z0 = zi + 0.09, z1 = zo - 0.09;
    if (z1 - z0 < 0.15) continue;
    k.box(Math.min(x, x + d * 0.012), y0 + 0.1, z0, Math.max(x, x + d * 0.012), y1 - 0.1, z1, P.greyLight, 0.004);
    for (let i = 0; i < 6; i++) {
      const y = y0 + H * 0.24 + i * 0.045;
      k.box(Math.min(x + d * 0.012, x + d * 0.026), y, z0 + 0.06, Math.max(x + d * 0.012, x + d * 0.026), y + 0.016, z1 - 0.06, P.greyDark);
    }
    for (const y of [y0 + 0.13, (y0 + y1) / 2, y1 - 0.13]) for (const z of [z0 + 0.03, z1 - 0.03]) k.cyl([x + d * 0.01, y, z], [x + d * 0.022, y, z], 0.011, 0.011, P.steel, 6);
    k.pipe([[x + d * 0.03, y1 - 0.2, (z0 + z1) / 2 - 0.05], [x + d * 0.09, y1 - 0.2, (z0 + z1) / 2 - 0.05], [x + d * 0.09, y1 - 0.2, (z0 + z1) / 2 + 0.05], [x + d * 0.03, y1 - 0.2, (z0 + z1) / 2 + 0.05]], 0.009, P.steel, { segs: 6 });
    for (let i = 0; i < 4; i++) k.cyl([x - d * 0.12, y1 - 0.01, z0 + 0.04 + i * 0.05], [x - d * 0.12, y1 + 0.22, z0 + 0.08 + i * 0.05], 0.014, 0.014, P.black, 6, "");
  }
  k.pipe([[x0 + 0.05, y0 + H * 0.345, zi - 0.05], [x1 - 0.05, y0 + H * 0.345, zi - 0.05]], 0.014, P.brass, { segs: 7, caps: true });
}

/** Telegrafo di macchina: quadrante doppio su mensola. */
export function telegraph(k: Kit, c: V3, n: V3, r: number, name: Label) {
  k.gauge(c, n, r, DIAL.telegraph, CH.order);
  const d = unit(n);
  k.cyl(add(c, d, -r * 0.5), add(c, d, -r * 1.1), r * 0.7, r * 0.5, P.black, 14);
  k.label(add(add(c, UP, -r * 1.35), d, r * 0.05), n, name, r * 1.5);
}

/** Compressore elettrico d'aria ad alta pressione: motore, tre stadi, scambiatore. */
export function electricCompressor(k: Kit, x: number, floor: number, z: number) {
  k.box(x - 0.62, floor, z - 0.24, x + 0.62, floor + 0.1, z + 0.24, P.greyDark, 0.015);
  k.lathe([x - 0.58, floor + 0.38, z], [1, 0, 0], [[0.06, 0], [0.2, 0.02], [0.24, 0.07], [0.24, 0.44], [0.2, 0.5], [0.06, 0.52]], P.greyLight, 20);
  k.cyl([x - 0.06, floor + 0.38, z], [x + 0.06, floor + 0.38, z], 0.12, 0.12, P.steel, 14);
  k.box(x + 0.05, floor + 0.1, z - 0.19, x + 0.58, floor + 0.55, z + 0.19, P.machine, 0.04);
  [0.14, 0.3, 0.45].forEach((dx, i) => {
    const r = 0.11 - i * 0.022;
    const c: V3 = [x + dx, floor + 0.55, z];
    const prof: [number, number][] = [];
    for (let q = 0; q <= 10; q++) prof.push([q % 2 ? r : r * 0.84, q * 0.028]);
    k.lathe(c, UP, prof, P.machine, 14);
    k.cyl(add(c, UP, 0.28), add(c, UP, 0.35), r * 0.9, r * 0.6, P.machineDark, 12);
    k.pipe([add(c, UP, 0.34), add(c, UP, 0.45), [x + 0.55, floor + 0.95, z + 0.12], [x + 0.6, floor + 0.2, z + 0.16]], 0.013, P.copper, { segs: 6, bend: 0.07 });
  });
  for (let i = 0; i < 3; i++) k.gauge([x - 0.42 + i * 0.16, floor + 0.78, z - 0.1], IN, 0.062, DIAL.bar250, i === 0 ? CH.deep + 0 : undefined);
  k.box(x - 0.5, floor + 0.69, z - 0.09, x - 0.02, floor + 0.88, z - 0.06, P.grey, 0.01);
  k.wheel([x - 0.45, floor + 0.62, z - 0.2], IN, 0.05);
}

/** Compressore Junkers a pistoni liberi: un corpo cilindrico orizzontale con due testate. */
export function junkers(k: Kit, x: number, floor: number, z: number) {
  const y = floor + 0.55;
  for (const dx of [-0.42, 0.42]) k.box(x + dx - 0.07, floor, z - 0.2, x + dx + 0.07, y - 0.12, z + 0.2, P.greyDark, 0.015);
  k.lathe([x - 0.85, y, z], [1, 0, 0], [[0.001, 0], [0.13, 0], [0.15, 0.06], [0.15, 0.3], [0.21, 0.34], [0.21, 0.62], [0.25, 0.66], [0.25, 1.04], [0.21, 1.08], [0.21, 1.36], [0.15, 1.4], [0.15, 1.64], [0.13, 1.7], [0.001, 1.7]], P.machine, 22);
  for (let i = 0; i < 6; i++) k.cyl([x - 0.16 + i * 0.065, y, z], [x - 0.145 + i * 0.065, y, z], 0.27, 0.27, P.machineDark, 22);
  k.pipe([[x, y + 0.24, z], [x, y + 0.5, z], [x, y + 0.75, z + 0.16]], 0.055, P.canvas, { bend: 0.16 });
  for (const s of [-1, 1]) {
    k.pipe([[x + s * 0.7, y + 0.13, z], [x + s * 0.7, y + 0.36, z], [x + s * 0.2, y + 0.36, z + 0.05], [x + s * 0.2, y + 0.24, z + 0.05]], 0.016, P.copper, { bend: 0.06 });
    k.valve([x + s * 0.55, y + 0.05, z - 0.15], IN, 0.045, P.black, P.brass, 0.09);
  }
  k.gauge([x - 0.12, y + 0.36, z - 0.12], IN, 0.06, DIAL.bar250);
  k.gauge([x + 0.05, y + 0.36, z - 0.12], IN, 0.06, DIAL.temp);
}

/** Pompa centrifuga con motore verticale o orizzontale: sentina, assetto, circolazione. */
export function pump(k: Kit, x: number, floor: number, z: number, s = 1, name?: Label) {
  k.box(x - 0.34 * s, floor, z - 0.18 * s, x + 0.4 * s, floor + 0.08 * s, z + 0.18 * s, P.greyDark, 0.01);
  k.lathe([x - 0.32 * s, floor + 0.3 * s, z], [1, 0, 0], [[0.05 * s, 0], [0.17 * s, 0.02 * s], [0.19 * s, 0.06 * s], [0.19 * s, 0.32 * s], [0.17 * s, 0.36 * s], [0.05 * s, 0.38 * s]], P.greyLight, 18);
  k.lathe([x + 0.1 * s, floor + 0.3 * s, z], [1, 0, 0], [[0.05 * s, 0], [0.2 * s, 0.03 * s], [0.23 * s, 0.09 * s], [0.2 * s, 0.16 * s], [0.09 * s, 0.19 * s], [0.09 * s, 0.28 * s]], P.machine, 18);
  k.torus([x + 0.39 * s, floor + 0.3 * s, z], [1, 0, 0], 0.1 * s, 0.018 * s, P.machineDark, 16, 6);
  k.pipe([[x + 0.18 * s, floor + 0.48 * s, z], [x + 0.18 * s, floor + 0.95 * s, z], [x + 0.18 * s, floor + 1.05 * s, z + 0.25 * s]], 0.055 * s, P.seaGreen, { bend: 0.1 * s });
  k.gauge([x - 0.1 * s, floor + 0.72 * s, z - 0.1 * s], IN, 0.06, DIAL.bar16);
  k.cyl([x - 0.1 * s, floor + 0.48 * s, z - 0.08 * s], [x - 0.1 * s, floor + 0.68 * s, z - 0.08 * s], 0.01, 0.01, P.brass, 6);
  if (name) k.label([x - 0.13 * s, floor + 0.3 * s, z - 0.195 * s], IN, name, 0.17 * s);
}

/** Siluro da 53,3 cm (G7a o G7e): 7,16 m, testa a prora di `dir`. */
export function torpedo(k: Kit, tail: number, dir: 1 | -1, y: number, z: number, length = 7.16, q: Paint = P.steelDark) {
  const r = 0.2665;
  k.lathe([tail, y, z], [dir, 0, 0], [[0.03, 0.02], [0.05, 0.16], [0.1, 0.34], [0.17, 0.62], [0.235, 1.0], [r, 1.5], [r, length - 1.55]], q, 22);
  k.lathe([tail, y, z], [dir, 0, 0], [[r, length - 1.55], [r, length - 0.42], [0.25, length - 0.24], [0.2, length - 0.1], [0.12, length - 0.02], [0.001, length]], P.greyDark, 22);
  for (const f of [length - 1.55, length * 0.42, length * 0.6]) k.cyl([tail + dir * f, y, z], [tail + dir * (f + 0.02), y, z], r * 1.008, r * 1.008, P.steel, 22, "");
  // Eliche controrotanti e impennaggi.
  for (const [at, s] of [[0.04, 1], [0.15, -1]] as const) {
    for (let i = 0; i < 2; i++) {
      const a = i * Math.PI + (s > 0 ? 0.5 : 1.9);
      const c = Math.cos(a), g = Math.sin(a);
      k.grid(3, 2, P.brass, (u, v) => {
        const rad = 0.04 + u * 0.18;
        const w = (v - 0.5) * (0.07 + 0.09 * Math.sin(u * Math.PI));
        return { p: [tail + dir * (at + w * 0.6 * s), y + c * rad - g * w, z + g * rad + c * w], n: [dir * 0.8, -g * 0.5 * s, c * 0.5 * s] };
      });
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    k.at(tail + dir * 0.42, y, z, () => k.box(-0.16, 0.06, -0.006, 0.16, 0.262, 0.006, q, 0.003), { x: a });
  }
}

/** Culatta di un tubo di lancio: canna, portello bombato, cerniera, volantino e targa. */
export function tubeBreech(k: Kit, xDoor: number, dir: 1 | -1, y: number, z: number, xEnd: number, name: Label, hinge: 1 | -1 = 1) {
  const r = 0.3;
  const n: V3 = [-dir, 0, 0];
  k.cyl([xDoor, y, z], [xEnd, y, z], r, r, P.white, 26, "");
  for (let i = 0; i < 4; i++) {
    const x = xDoor + dir * (0.03 + i * 0.42);
    if ((xEnd - x) * dir < 0.05) break;
    k.cyl([x, y, z], [x + dir * 0.045, y, z], r + 0.05, r + 0.05, P.white, 26);
    for (let b = 0; b < 12; b++) {
      const a = (b / 12) * Math.PI * 2;
      k.cyl([x - dir * 0.014, y + Math.cos(a) * (r + 0.026), z + Math.sin(a) * (r + 0.026)], [x, y + Math.cos(a) * (r + 0.026), z + Math.sin(a) * (r + 0.026)], 0.013, 0.013, P.steel, 6);
    }
  }
  // Portello come sull'U-570: disco bianco quasi piatto, anello nero, volantino a cinque lobi.
  k.torus([xDoor - dir * 0.015, y, z], [1, 0, 0], r + 0.03, 0.028, P.black, 36, 7);
  k.lathe([xDoor - dir * 0.02, y, z], n, [[r + 0.012, 0], [r + 0.004, 0.03], [r - 0.02, 0.044], [r * 0.6, 0.058], [0.001, 0.064]], P.white, 36);
  const hx = xDoor - dir * 0.115;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    k.torus([hx, y + Math.cos(a) * 0.034, z + 0.04 + Math.sin(a) * 0.034], n, 0.019, 0.0065, P.black, 12, 5);
  }
  k.cyl([xDoor - dir * 0.08, y, z + 0.04], [hx - dir * 0.01, y, z + 0.04], 0.014, 0.018, P.black, 10);
  k.pipe([[xDoor - dir * 0.08, y + 0.08, z - hinge * (r - 0.07)], [xDoor - dir * 0.15, y + 0.08, z - hinge * (r - 0.07)], [xDoor - dir * 0.15, y - 0.08, z - hinge * (r - 0.07)], [xDoor - dir * 0.08, y - 0.08, z - hinge * (r - 0.07)]], 0.012, P.black, { segs: 7, bend: 0.03 });
  k.lathe([xDoor - dir * 0.075, y + r * 0.72, z], n, [[0.045, 0], [0.045, 0.012], [0.001, 0.014]], P.black, 16);
  k.box(xDoor - dir * 0.06, y - 0.12, z + hinge * (r - 0.02), xDoor + dir * 0.05, y + 0.12, z + hinge * (r + 0.09), P.steelDark, 0.012);
  k.plate([xDoor - dir * 0.088, y + 0.015, z - hinge * 0.12], n, 0.13, 0.075, P.atlas, [PANEL.tube[0] + 0.02, PANEL.tube[1] + 0.02, PANEL.tube[0] + 0.98, PANEL.tube[1] + 0.98]);
  k.label([xDoor - dir * 0.088, y - r * 0.55, z], n, name, 0.12);
  // Cassetta del meccanismo di lancio, sopra la canna, con i suoi volantini.
  k.box(xDoor + dir * 0.12, y + r + 0.03, z - 0.09, xDoor + dir * 0.62, y + r + 0.17, z + 0.09, P.white, 0.015);
  k.cyl([xDoor + dir * 0.2, y + r + 0.17, z], [xDoor + dir * 0.2, y + r + 0.24, z], 0.012, 0.012, P.steel, 6);
  k.wheel([xDoor + dir * 0.2, y + r + 0.24, z], UP, 0.05, P.red, 4);
  k.gauge([xDoor + dir * 0.1, y + r + 0.12, z - 0.1 * hinge], n, 0.05, DIAL.bar16);
}

/** Paranco a catena su rotaia. */
export function chainHoist(k: Kit, x: number, y: number, z: number, drop: number) {
  k.box(x - 0.09, y - 0.05, z - 0.045, x + 0.09, y + 0.05, z + 0.045, P.greyDark, 0.012);
  for (const s of [-1, 1]) k.cyl([x + s * 0.05, y + 0.06, z - 0.03], [x + s * 0.05, y + 0.06, z + 0.03], 0.03, 0.03, P.steel, 10);
  k.cyl([x, y - 0.13, z - 0.04], [x, y - 0.13, z + 0.04], 0.085, 0.085, P.steelDark, 16);
  for (const [dx, d] of [[-0.03, drop], [0.05, drop * 0.7], [0.075, drop * 0.7]] as const) {
    const n = Math.round(d / 0.034);
    for (let i = 0; i < n; i++) {
      k.at(x + dx, y - 0.2 - i * 0.034, z, () => k.torus([0, 0, 0], [1, 0, 0], 0.011, 0.0036, P.steel, 6, 3), { y: i % 2 ? Math.PI / 2 : 0 }, [1, 1.7, 1]);
    }
  }
  const hy = y - 0.22 - drop;
  k.pipe([[x - 0.03, hy + 0.04, z], [x - 0.03, hy - 0.02, z], [x + 0.03, hy - 0.07, z], [x + 0.045, hy - 0.01, z]], 0.012, P.steel, { segs: 6, bend: 0.03 });
}

/** Rotaia a T per caricare i siluri. */
export function rail(k: Kit, x0: number, x1: number, y: number, z: number) {
  k.box(x0, y, z - 0.045, x1, y + 0.01, z + 0.045, P.steelDark);
  k.box(x0, y + 0.01, z - 0.006, x1, y + 0.1, z + 0.006, P.steelDark);
  k.box(x0, y + 0.1, z - 0.035, x1, y + 0.11, z + 0.035, P.steelDark);
}

/** Canna del periscopio con pressatrecce, funi di sollevamento e, se serve, la testata oculare. */
export function periscope(k: Kit, x: number, z: number, y0: number, y1: number, ceiling: number, eye?: { y: number; yaw: number }) {
  k.cyl([x, y0, z], [x, y1, z], 0.09, 0.09, P.chrome, 22, "");
  k.lathe([x, ceiling - 0.3, z], UP, [[0.092, 0], [0.15, 0], [0.16, 0.03], [0.16, 0.08], [0.135, 0.1], [0.135, 0.2], [0.19, 0.22], [0.19, 0.3]], P.white, 22);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.cyl([x + Math.cos(a) * 0.135, ceiling - 0.315, z + Math.sin(a) * 0.135], [x + Math.cos(a) * 0.135, ceiling - 0.28, z + Math.sin(a) * 0.135], 0.012, 0.012, P.steel, 6);
  }
  for (const s of [-1, 1]) k.cyl([x, y0, z + s * 0.16], [x, ceiling, z + s * 0.16], 0.007, 0.007, P.steel, 5, "");
  k.box(x - 0.05, y0, z - 0.2, x + 0.05, y0 + 0.08, z + 0.2, P.steelDark, 0.012);
  if (!eye) return;
  k.at(x, eye.y, z, () => {
    k.lathe([0, -0.28, 0], UP, [[0.09, 0], [0.13, 0.02], [0.14, 0.08], [0.14, 0.42], [0.12, 0.5], [0.09, 0.54]], P.black, 22);
    // Oculare con la conchiglia di gomma, maniglie ripiegabili, corona dei rilevamenti.
    k.cyl([0.11, 0.06, 0], [0.24, 0.06, 0], 0.045, 0.04, P.black, 14);
    k.lathe([0.24, 0.06, 0], [1, 0, 0], [[0.036, 0], [0.05, 0.02], [0.056, 0.05], [0.03, 0.045], [0.026, 0.012]], P.rubber, 14);
    for (const s of [-1, 1]) {
      k.cyl([0.02, -0.1, s * 0.13], [0.02, -0.1, s * 0.2], 0.03, 0.026, P.black, 10);
      k.pipe([[0.02, -0.1, s * 0.19], [0.06, -0.1, s * 0.32], [0.1, -0.12, s * 0.36]], 0.017, P.black, { segs: 8, bend: 0.05, caps: true });
    }
    k.gauge([0.135, -0.14, 0], [1, 0, 0], 0.04, DIAL.compass);
  }, { y: eye.yaw });
}

/** Pozzo del periscopio: tubo che attraversa la centrale fino al fondo. */
export function periscopeWell(k: Kit, x: number, z: number, y0: number, y1: number, r = 0.2) {
  k.cyl([x, y0, z], [x, y1, z], r, r, P.white, 26, "b");
  k.torus([x, y1, z], UP, r, 0.022, P.white, 26, 6);
  for (const y of [y0 + 0.02, y1 - 0.12]) k.cyl([x, y, z], [x, y + 0.03, z], r + 0.035, r + 0.035, P.white, 26);
}

/**
 * Posto dei timonieri di profondità: due grandi ruote, cassette dei comandi elettrici, gli
 * indicatori dei timoni, i manometri di quota e la colonna di precisione. Guarda verso la
 * murata: si chiama dentro `k.on(lato)`.
 */
export function planesStation(k: Kit, x: number, floor: number, z: number) {
  const zi = z;
  for (const [s, name, ch, cell] of [[-1, "Tiefenruder hinten", CH.planeA, DIAL.planeA], [1, "Tiefenruder vorn", CH.planeF, DIAL.planeF]] as const) {
    const c = x + s * 0.42;
    k.box(c - 0.17, floor + 0.48, zi, c + 0.17, floor + 0.92, zi + 0.24, P.black, 0.02);
    k.wheel([c, floor + 0.72, zi - 0.13], IN, 0.25, P.steel, 5, 0.018);
    k.cyl([c, floor + 0.72, zi - 0.13], [c, floor + 0.72, zi + 0.02], 0.032, 0.036, P.steel, 10);
    k.cyl([c, floor, zi + 0.12], [c, floor + 0.48, zi + 0.12], 0.05, 0.05, P.greyDark, 10, "");
    // Comando elettrico a pulsanti: due bottoni su una cassetta nera.
    k.box(c - 0.09, floor + 0.97, zi - 0.02, c + 0.09, floor + 1.05, zi + 0.08, P.black, 0.01);
    for (const q of [-1, 1]) k.cyl([c + q * 0.045, floor + 1.01, zi - 0.02], [c + q * 0.045, floor + 1.01, zi - 0.045], 0.024, 0.022, q > 0 ? P.red : P.seaGreen, 12);
    k.gauge([c, floor + 1.22, zi - 0.02], IN, 0.115, cell, ch);
    k.label([c, floor + 1.075, zi - 0.005], IN, name, 0.22);
    k.stool(c, floor, zi - 0.55);
  }
  k.box(x - 0.72, floor + 1.06, zi, x + 0.72, floor + 1.72, zi + 0.05, P.white, 0.012);
  k.gauge([x, floor + 1.53, zi - 0.012], IN, 0.165, DIAL.deep, CH.deep);
  k.gauge([x - 0.37, floor + 1.52, zi - 0.012], IN, 0.115, DIAL.shallow, CH.shallow);
  k.gauge([x + 0.37, floor + 1.52, zi - 0.012], IN, 0.115, DIAL.pitch, CH.pitch);
  k.plate([x, floor + 1.2, zi - 0.006], IN, 0.17, 0.3, P.atlas, [PANEL.papenberg[0] + 0.18, PANEL.papenberg[1] + 0.02, PANEL.papenberg[0] + 0.82, PANEL.papenberg[1] + 0.98]);
  k.box(x - 0.1, floor + 1.03, zi - 0.02, x + 0.1, floor + 1.05, zi, P.brass);
  k.gauge([x - 0.62, floor + 1.6, zi - 0.01], IN, 0.06, DIAL.shallow, CH.shallow);
  k.gauge([x + 0.62, floor + 1.6, zi - 0.01], IN, 0.06, DIAL.log, CH.log);
}

/** Cassetta delle valvole: file di volantini con le targhette, su collettori. */
export function manifold(k: Kit, x0: number, x1: number, y0: number, rows: number, z: number, names: Label[], o: { r?: number; red?: number; pitch?: number; big?: boolean } = {}) {
  const r = o.r ?? 0.055;
  const pitch = o.pitch ?? r * 2.6;
  const n = Math.max(1, Math.floor((x1 - x0) / pitch));
  const w = (x1 - x0) / n;
  for (let j = 0; j < rows; j++) {
    const y = y0 + j * (r * 2 + 0.085);
    k.cyl([x0 - 0.04, y, z + 0.06], [x1 + 0.04, y, z + 0.06], 0.042, 0.042, P.white, 12);
    for (let i = 0; i < n; i++) {
      const x = x0 + w * (i + 0.5);
      const q = j < (o.red ?? 0) ? P.red : (i * 7 + j * 3) % 11 === 0 ? P.brass : P.black;
      k.valve([x, y, z + 0.03], IN, r * (o.big && i === 0 && j === 0 ? 1.9 : 1), q, P.white, 0.12);
      k.label([x, y - r - 0.035, z - 0.012], IN, names[(i + j * n) % names.length], Math.min(0.12, w * 0.9));
      k.cyl([x, y, z + 0.08], [x, y + r * 2 + 0.06, z + 0.11], 0.013, 0.013, j % 2 ? P.copper : P.white, 6, "");
    }
  }
}

/** Quadro d'aria: manometri su lamiera, con il rubinetto sotto ciascuno. */
export function gaugeBoard(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, o: { cells?: (readonly [number, number])[]; r?: number; q?: Paint; clock?: boolean } = {}) {
  const r = o.r ?? 0.07;
  const cells = o.cells ?? [DIAL.bar250, DIAL.bar16];
  k.box(x0, y0, z, x1, y1, z + 0.03, o.q ?? P.black, 0.008);
  const n = Math.max(1, Math.floor((x1 - x0 - 0.04) / (r * 2.6)));
  const m = Math.max(1, Math.floor((y1 - y0 - 0.02) / (r * 2.75)));
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < n; i++) {
      const c: V3 = [x0 + ((x1 - x0) * (i + 0.5)) / n, y0 + ((y1 - y0) * (j + 0.55)) / m, z - 0.006];
      if (o.clock && j === m - 1 && i === n - 1) k.gauge(c, IN, r, DIAL.clock, CH.clock, P.brass);
      else k.gauge(c, IN, r, cells[(i + j) % cells.length]);
    }
  }
}

/** Radio, idrofoni, macchina cifrante: apparati su un tavolino con lo sgabello. */
export function radioRoom(k: Kit, x0: number, x1: number, floor: number, zi: number, zo: number, kind: "radio" | "horch") {
  const y = floor + 0.74;
  k.box(x0, y - 0.03, zi, x1, y, zo, P.woodLight, 0.006);
  k.cabinet(x0, x0 + 0.42, floor, y - 0.03, zi + 0.05, zo, 1, 3, { drawers: true });
  const n = Math.max(1, Math.round((x1 - x0) / 0.44));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 2; j++) {
      const a = x0 + i * w + 0.01;
      const h = j ? 0.42 : 0.4;
      const yy = y + 0.02 + j * 0.42;
      const back = zi + (j ? 0.32 : 0.26);
      k.box(a, yy, back, a + w - 0.02, yy + h - 0.02, zo, P.greyDark, 0.012);
      const cell = kind === "horch" && i === 0 && j === 0 ? PANEL.hydrophone : (i + j) % 2 ? PANEL.radioB : PANEL.radioA;
      k.panel([a + w / 2 - 0.01, yy + h / 2 - 0.01, back], IN, w * 0.9, h * 0.9, cell);
      for (const s of [-1, 1]) k.pipe([[a + w / 2 - 0.01 + s * w * 0.42, yy + 0.06, back], [a + w / 2 - 0.01 + s * w * 0.42, yy + 0.06, back - 0.035], [a + w / 2 - 0.01 + s * w * 0.42, yy + 0.16, back - 0.035], [a + w / 2 - 0.01 + s * w * 0.42, yy + 0.16, back]], 0.005, P.steel, { segs: 5, bend: 0.012 });
    }
  }
  const xm = (x0 + x1) / 2;
  if (kind === "radio") {
    k.box(xm - 0.14, y, zi + 0.03, xm + 0.14, y + 0.13, zi + 0.25, P.woodDark, 0.01);
    k.plate([xm, y + 0.131, zi + 0.14], [0, 1, 0], 0.26, 0.2, P.atlas, [PANEL.keys[0] + 0.03, PANEL.keys[1] + 0.03, PANEL.keys[0] + 0.97, PANEL.keys[1] + 0.97], [0, 0, 1]);
    k.cyl([x1 - 0.16, y, zi + 0.1], [x1 - 0.16, y + 0.03, zi + 0.1], 0.045, 0.045, P.black, 12);
    k.cyl([x1 - 0.16, y + 0.03, zi + 0.1], [x1 - 0.16, y + 0.05, zi + 0.1], 0.02, 0.02, P.bakelite, 10);
  } else {
    k.wheel([xm, y + 0.18, zi + 0.18], IN, 0.12, P.black, 5);
    k.cyl([xm, y + 0.18, zi + 0.18], [xm, y + 0.18, zi + 0.27], 0.02, 0.02, P.steel, 8);
  }
  // Cuffie sul gancio.
  k.torus([x0 + 0.13, y + 0.02, zi + 0.12], [0.2, 1, 0], 0.075, 0.006, P.steel, 14, 5, Math.PI);
  for (const s of [-1, 1]) k.cyl([x0 + 0.13 + s * 0.075, y + 0.015, zi + 0.1], [x0 + 0.13 + s * 0.075, y + 0.045, zi + 0.12], 0.034, 0.034, P.black, 12);
  k.panel([x1 - 0.12, y + 0.95, zi + 0.36], IN, 0.18, 0.18, PANEL.sheet);
  k.stool(xm, floor, zi - 0.22);
}

/** Cucina: fornelli elettrici, forno, pentole trattenute dalla ringhiera. */
export function stove(k: Kit, x0: number, x1: number, floor: number, zi: number, zo: number) {
  const y = floor + 0.86;
  k.box(x0, floor + 0.06, zi, x1, y, zo, P.steelDark, 0.015);
  const n = Math.max(1, Math.round((x1 - x0) / 0.45));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const c = x0 + w * (i + 0.5);
    k.box(c - w * 0.42, floor + 0.14, zi - 0.018, c + w * 0.42, floor + 0.62, zi, P.black, 0.012);
    k.pipe([[c - w * 0.3, floor + 0.55, zi - 0.015], [c - w * 0.3, floor + 0.55, zi - 0.055], [c + w * 0.3, floor + 0.55, zi - 0.055], [c + w * 0.3, floor + 0.55, zi - 0.015]], 0.009, P.chrome, { segs: 6, bend: 0.02 });
    for (let q = 0; q < 3; q++) k.cyl([c + (q - 1) * 0.09, floor + 0.74, zi], [c + (q - 1) * 0.09, floor + 0.74, zi - 0.028], 0.022, 0.018, P.black, 10);
    k.cyl([c, y, zi + 0.2], [c, y + 0.014, zi + 0.2], 0.14, 0.14, P.black, 20);
    const pot = i % 2 === 0;
    const r = pot ? 0.13 : 0.1;
    const h = pot ? 0.21 : 0.13;
    k.lathe([c, y + 0.014, zi + 0.2], UP, [[0.001, 0.002], [r, 0.002], [r, h], [r + 0.008, h + 0.004], [r + 0.008, h + 0.012], [r * 0.6, h + 0.028], [0.001, h + 0.034]], P.steel, 20);
    k.sphere([c, y + h + 0.06, zi + 0.2], 0.017, P.black, 8);
    for (const s of [-1, 1]) k.torus([c + s * (r + 0.012), y + h * 0.75, zi + 0.2], [0, 0, 1], 0.025, 0.005, P.steel, 10, 4);
  }
  k.pipe([[x0 + 0.02, y, zi + 0.02], [x0 + 0.02, y + 0.09, zi + 0.02], [x1 - 0.02, y + 0.09, zi + 0.02], [x1 - 0.02, y, zi + 0.02]], 0.01, P.chrome, { segs: 7, bend: 0.03 });
}

export function sink(k: Kit, x0: number, x1: number, floor: number, zi: number, zo: number) {
  const y = floor + 0.84;
  k.cabinet(x0, x1, floor, y - 0.03, zi + 0.02, zo, 1, 1, { louvre: true });
  k.box(x0, y - 0.03, zi, x1, y, zi + 0.05, P.steel, 0.006);
  k.box(x0, y - 0.03, zo - 0.05, x1, y, zo, P.steel, 0.006);
  k.box(x0, y - 0.03, zi + 0.05, x0 + 0.05, y, zo - 0.05, P.steel);
  k.box(x1 - 0.05, y - 0.03, zi + 0.05, x1, y, zo - 0.05, P.steel);
  k.box(x0 + 0.05, y - 0.17, zi + 0.05, x1 - 0.05, y - 0.16, zo - 0.05, P.steel);
  for (const [i, n] of [[0, P.brass], [1, P.brass], [2, P.brass]] as const) {
    const x = x0 + (x1 - x0) * (0.28 + i * 0.22);
    k.pipe([[x, y, zo - 0.03], [x, y + 0.17, zo - 0.03], [x, y + 0.18, zo - 0.14], [x, y + 0.13, zo - 0.15]], 0.011, n, { segs: 7, bend: 0.03 });
    k.wheel([x, y + 0.21, zo - 0.03], UP, 0.026, n, 4);
  }
}

export function toilet(k: Kit, x: number, floor: number, z: number) {
  k.lathe([x, floor, z], UP, [[0.001, 0], [0.13, 0], [0.12, 0.06], [0.1, 0.18], [0.17, 0.32], [0.2, 0.38], [0.2, 0.4], [0.14, 0.4], [0.1, 0.24], [0.001, 0.2]], P.white, 20);
  k.torus([x, floor + 0.415, z], UP, 0.165, 0.024, P.woodDark, 24, 7);
  k.cyl([x + 0.24, floor, z + 0.1], [x + 0.24, floor + 0.7, z + 0.1], 0.045, 0.045, P.brass, 12);
  k.pipe([[x + 0.24, floor + 0.7, z + 0.1], [x + 0.24, floor + 0.95, z + 0.1], [x + 0.24, floor + 0.98, z - 0.12]], 0.014, P.steel, { bend: 0.04, caps: true });
  for (let i = 0; i < 3; i++) k.valve([x - 0.22, floor + 0.35 + i * 0.22, z + 0.16], IN, 0.045, i === 1 ? P.red : P.black, P.brass, 0.1);
}

/** Elementi di batteria nel pozzo sotto il pavimento, con sbarre e passerella a carrello. */
export function batteryCells(k: Kit, x0: number, x1: number, y0: number, h: number, halfW: (x: number) => number, rows = 6) {
  const px = 0.42;
  const n = Math.floor((x1 - x0) / px);
  const off = (x1 - x0 - n * px) / 2;
  for (let i = 0; i < n; i++) {
    const a = x0 + off + i * px;
    const w = halfW(a + px / 2);
    const pz = 0.3;
    for (let j = 0; j < rows; j++) {
      const z = (j - (rows - 1) / 2) * pz;
      if (Math.abs(z) + pz / 2 > w) continue;
      k.side = z < -0.02 ? -1 : z > 0.02 ? 1 : 0;
      k.box(a + 0.008, y0, z - pz / 2 + 0.008, a + px - 0.008, y0 + h, z + pz / 2 - 0.008, P.ebonite, 0.012, "-y");
      for (const s of [-1, 1]) k.cyl([a + px / 2 + s * 0.11, y0 + h, z], [a + px / 2 + s * 0.11, y0 + h + 0.04, z], 0.022, 0.018, P.steel, 8);
      k.cyl([a + px / 2, y0 + h, z], [a + px / 2, y0 + h + 0.03, z], 0.03, 0.026, P.minium, 8);
      if (j + 1 < rows && Math.abs(z + pz) + pz / 2 <= w) k.box(a + px / 2 + (j % 2 ? 0.09 : -0.13), y0 + h + 0.036, z, a + px / 2 + (j % 2 ? 0.13 : -0.09), y0 + h + 0.046, z + pz, P.copper);
      k.side = 0;
    }
  }
}

/** Pozzo mina verticale del XB: tubo che attraversa lo scafo, con flange e coperchi d'ispezione. */
export function mineShaft(k: Kit, x: number, z: number, y0: number, y1: number, r = 0.55, n: V3 = [0, 0, -1]) {
  k.cyl([x, y0, z], [x, y1, z], r, r, P.white, 36, "");
  const m = Math.max(2, Math.round((y1 - y0) / 0.8));
  for (let i = 1; i < m; i++) {
    const y = y0 + ((y1 - y0) * i) / m;
    k.cyl([x, y - 0.018, z], [x, y + 0.018, z], r + 0.045, r + 0.045, P.white, 36);
  }
  const d = unit(n);
  const c = add([x, (y0 + y1) / 2 + 0.1, z], d, r - 0.01);
  k.lathe(c, d, [[0.19, 0], [0.19, 0.035], [0.17, 0.045], [0.001, 0.05]], P.greyLight, 20);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const u: V3 = [-d[2], 0, d[0]];
    const p = add(add(add(c, u, Math.cos(a) * 0.165), UP, Math.sin(a) * 0.165), d, 0.04);
    k.cyl(p, add(p, d, 0.02), 0.012, 0.012, P.steel, 6);
  }
}

/** Girobussola nella sua sospensione. */
export function gyro(k: Kit, x: number, floor: number, z: number) {
  k.lathe([x, floor, z], UP, [[0.26, 0], [0.26, 0.05], [0.2, 0.08], [0.18, 0.5], [0.24, 0.56], [0.26, 0.62], [0.26, 0.86], [0.2, 0.96], [0.1, 1.0], [0.001, 1.01]], P.greyLight, 24);
  k.gauge([x, floor + 0.985, z], UP, 0.15, DIAL.compass, CH.compass, P.brass, [1, 0, 0]);
  k.torus([x, floor + 0.62, z], UP, 0.275, 0.013, P.brass, 24, 5);
}

/** Tavolo da carteggio con cassettiera, lampada snodata, squadre e la carta aperta. */
export function chartTable(k: Kit, x0: number, x1: number, floor: number, zi: number, zo: number) {
  const y = floor + 0.94;
  k.cabinet(x0, x1, floor + 0.06, y - 0.03, zi + 0.03, zo, 1, 7, { drawers: true });
  k.box(x0 - 0.02, y - 0.03, zi, x1 + 0.02, y, zo, P.woodLight, 0.008);
  const w = Math.min(x1 - x0 - 0.08, (zo - zi - 0.06) * 2);
  k.plate([(x0 + x1) / 2, y + 0.003, (zi + zo) / 2], UP, w, w / 2, P.atlas, [PANEL.chart[0] + 0.01, PANEL.chart[1] + 0.01, PANEL.chart[0] + 1.99, PANEL.chart[1] + 0.99], [0, 0, 1]);
  k.box(x0 + 0.12, y + 0.006, zi + 0.12, x0 + 0.5, y + 0.012, zi + 0.16, P.woodDark, 0.002);
  k.cyl([x1 - 0.2, y + 0.004, zi + 0.15], [x1 - 0.08, y + 0.012, zi + 0.22], 0.004, 0.003, P.yellow, 6);
  k.pipe([[x1 - 0.05, y, zo - 0.06], [x1 - 0.05, y + 0.32, zo - 0.08], [x1 - 0.28, y + 0.42, zo - 0.2]], 0.009, P.brass, { bend: 0.06 });
  k.lathe([x1 - 0.28, y + 0.43, zo - 0.2], [-0.2, -1, -0.1], [[0.012, 0], [0.03, 0.03], [0.06, 0.09]], P.black, 14);
}

/** Tavolo con piano di vetro della centrale di tiro, in torretta. */
export function fireControl(k: Kit, x: number, floor: number, z: number) {
  k.box(x - 0.3, floor + 0.62, z, x + 0.3, floor + 1.28, z + 0.2, P.greyDark, 0.02);
  k.panel([x, floor + 1.0, z], IN, 0.54, 0.5, PANEL.tdc);
  k.panel([x, floor + 0.7, z], IN, 0.3, 0.12, PANEL.switches);
  for (const s of [-1, 1]) {
    k.wheel([x + s * 0.2, floor + 0.7, z - 0.07], IN, 0.05, P.black, 1);
    k.cyl([x + s * 0.2, floor + 0.7, z - 0.07], [x + s * 0.2, floor + 0.7, z], 0.01, 0.01, P.steel, 6);
  }
}
