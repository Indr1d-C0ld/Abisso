import * as THREE from "three";
import { DIAL, LABELS, PANEL } from "@/render/interior/cells";
import { ATLAS_N } from "@/render/interior/mesher";

/**
 * Atlante degli strumenti e delle targhette, disegnato al volo su una tela 2D: niente file da
 * scaricare. Scale e diciture seguono le fotografie prese a bordo dell'U-570 (US Navy, 1941),
 * il manuale M.Dv. 371/181 e lo Skizzenbuch del IXC. Gli indici non sono disegnati qui: li
 * muove lo shader (canale `mat.z`), così segnano i valori del calcolo.
 */
const C = 256;

const deg = Math.PI / 180;

export function drawAtlas(ctx: CanvasRenderingContext2D) {
  const N = ATLAS_N;
  ctx.fillStyle = "#cfc8b4";
  ctx.fillRect(0, 0, C * N, C * N);
  const cell = (p: readonly [number, number], f: () => void) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(p[0] * C, p[1] * C, C, C);
    ctx.clip();
    ctx.translate(p[0] * C + C / 2, p[1] * C + C / 2);
    f();
    ctx.restore();
  };
  const text = (s: string, x: number, y: number, px: number, color = "#16140f", weight = 600, align: CanvasTextAlign = "center") => {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${px}px "DIN 1451", "Bahnschrift", "DIN Alternate", "Arial Narrow", Arial, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(s, x, y);
  };
  /** Quadrante tondo: scala da a0 ad a1 (gradi, orari dall'alto), tacche e numeri. */
  const dial = (
    p: readonly [number, number],
    o: { a0?: number; a1?: number; ticks: number; sub?: number; nums?: (string | number)[]; unit?: string; face?: string; ink?: string; red?: [number, number]; r?: number },
  ) =>
    cell(p, () => {
      const { a0 = -135, a1 = 135, ticks, sub = 5, face = "#ece6d2", ink = "#17150f", r = 104 } = o;
      ctx.fillStyle = "#0d0d0c";
      ctx.beginPath();
      ctx.arc(0, 0, 126, 0, 7);
      ctx.fill();
      ctx.fillStyle = face;
      ctx.beginPath();
      ctx.arc(0, 0, 114, 0, 7);
      ctx.fill();
      if (o.red) {
        ctx.strokeStyle = "#a5281c";
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(0, 0, r - 4, (o.red[0] - 90) * deg, (o.red[1] - 90) * deg);
        ctx.stroke();
      }
      const total = ticks * sub;
      for (let i = 0; i <= total; i++) {
        const a = (a0 + ((a1 - a0) * i) / total) * deg;
        const big = i % sub === 0;
        ctx.strokeStyle = ink;
        ctx.lineWidth = big ? 4 : 1.8;
        ctx.beginPath();
        ctx.moveTo(Math.sin(a) * r, -Math.cos(a) * r);
        ctx.lineTo(Math.sin(a) * (r - (big ? 17 : 9)), -Math.cos(a) * (r - (big ? 17 : 9)));
        ctx.stroke();
        if (big && o.nums) {
          const s = o.nums[i / sub];
          if (s !== undefined && s !== "") text(String(s), Math.sin(a) * (r - 33), -Math.cos(a) * (r - 33), 21, ink);
        }
      }
      if (o.unit) text(o.unit, 0, 52, 17, ink, 500);
    });

  dial(DIAL.shallow, { ticks: 5, nums: [0, 5, 10, 15, 20, 25], unit: "m Wassersäule" });
  dial(DIAL.deep, { ticks: 5, nums: [0, 50, 100, 150, 200, 250], unit: "Tiefe  m", red: [81, 135] });
  dial(DIAL.bar250, { ticks: 5, nums: [0, 50, 100, 150, 200, 250], unit: "kg/cm²", red: [86, 92] });
  dial(DIAL.bar16, { ticks: 4, nums: [0, 4, 8, 12, 16], unit: "kg/cm²" });
  dial(DIAL.amp, { a0: -60, a1: 60, ticks: 4, nums: [0, "", 25, "", 50], unit: "A × 100" });
  dial(DIAL.volt, { a0: -60, a1: 60, ticks: 4, nums: [0, "", 100, "", 200], unit: "V" });
  dial(DIAL.rpm, { ticks: 6, nums: [0, 1, 2, 3, 4, 5, 6], unit: "U/min × 100" });
  dial(DIAL.temp, { ticks: 6, nums: [0, 20, 40, 60, 80, 100, 120], unit: "°C" });
  dial(DIAL.log, { ticks: 5, sub: 4, nums: [0, 4, 8, 12, 16, 20], unit: "sm/h" });
  for (const [p, name] of [[DIAL.rudder, "Seitenruder"], [DIAL.planeF, "vorn"], [DIAL.planeA, "hinten"]] as const) {
    dial(p, { a0: -105, a1: 105, ticks: 6, sub: 5, nums: [30, 20, 10, 0, 10, 20, 30], unit: name, face: "#e7e1cd" });
  }
  dial(DIAL.pitch, { a0: -90, a1: 90, ticks: 6, sub: 5, nums: [30, 20, 10, 0, 10, 20, 30], unit: "Lastigkeit" });
  cell(DIAL.telegraph, () => {
    ctx.fillStyle = "#0d0d0c";
    ctx.beginPath();
    ctx.arc(0, 0, 126, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#ece6d2";
    ctx.beginPath();
    ctx.arc(0, 0, 116, 0, 7);
    ctx.fill();
    const orders = ["Halt", "Kleine F.", "Langs. F.", "Halbe F.", "Große F.", "2 × AK", "Zurück AK", "Halbe zur.", "Langs. zur.", "Achtung"];
    const n = orders.length;
    orders.forEach((s, i) => {
      const a = (i / n) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.strokeStyle = "#17150f";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.rotate(Math.PI / n);
      ctx.moveTo(0, -36);
      ctx.lineTo(0, -114);
      ctx.stroke();
      ctx.rotate(-Math.PI / n);
      if (i > 5 && i < 9) {
        ctx.fillStyle = "#1d1b16";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 114, -Math.PI / 2 - Math.PI / n, -Math.PI / 2 + Math.PI / n);
        ctx.fill();
      }
      ctx.translate(0, -76);
      ctx.rotate(-Math.PI / 2);
      text(s, 0, 0, 17, i > 5 && i < 9 ? "#ece6d2" : "#17150f");
      ctx.restore();
    });
  });
  cell(DIAL.clock, () => {
    ctx.fillStyle = "#141311";
    ctx.beginPath();
    ctx.arc(0, 0, 126, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#eee9d8";
    ctx.beginPath();
    ctx.arc(0, 0, 112, 0, 7);
    ctx.fill();
    for (let i = 0; i < 60; i++) {
      const a = i * 6 * deg;
      ctx.strokeStyle = "#17150f";
      ctx.lineWidth = i % 5 ? 1.5 : 5;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * 106, -Math.cos(a) * 106);
      ctx.lineTo(Math.sin(a) * (i % 5 ? 100 : 94), -Math.cos(a) * (i % 5 ? 100 : 94));
      ctx.stroke();
      if (i % 5 === 0) text(String(i ? i / 5 : 12), Math.sin(a) * 77, -Math.cos(a) * 77, 25);
    }
  });
  cell(DIAL.compass, () => {
    ctx.fillStyle = "#0e0e0d";
    ctx.beginPath();
    ctx.arc(0, 0, 126, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#e9e3cf";
    ctx.beginPath();
    ctx.arc(0, 0, 112, 0, 7);
    ctx.fill();
    for (let i = 0; i < 72; i++) {
      const a = i * 5 * deg;
      ctx.strokeStyle = "#17150f";
      ctx.lineWidth = i % 2 ? 1.2 : 3;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * 108, -Math.cos(a) * 108);
      ctx.lineTo(Math.sin(a) * (i % 2 ? 100 : 95), -Math.cos(a) * (i % 2 ? 100 : 95));
      ctx.stroke();
      if (i % 6 === 0) text(["N", "", "", "O", "", "", "S", "", "", "W", "", ""][i / 6] || String(i / 2), Math.sin(a) * 78, -Math.cos(a) * 78, i % 18 ? 17 : 26);
    }
  });

  // Targhette.
  LABELS.forEach((s, i) => {
    const x = (i >> 3) * C;
    const y = 2 * C + (i & 7) * (C / 8);
    const dark = i % 3 !== 1;
    const warn = s === "Rauchen verboten" || s === "Vorsicht Säure" || s === "Nur bei Alarm";
    ctx.fillStyle = warn ? "#efe9d8" : dark ? "#15140f" : "#ddd6c0";
    ctx.fillRect(x, y, C, C / 8);
    ctx.strokeStyle = warn ? "#9c241a" : dark ? "#cfc8b2" : "#26231b";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 5, y + 4, C - 10, C / 8 - 8);
    for (const k of [12, C - 12]) {
      ctx.fillStyle = "#8d866f";
      ctx.beginPath();
      ctx.arc(x + k, y + C / 16, 3, 0, 7);
      ctx.fill();
    }
    text(s, x + C / 2, y + C / 16 + 1, 20, warn ? "#9c241a" : dark ? "#e8e2cf" : "#1a1812");
  });

  const rect = (p: readonly [number, number], color: string, w = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(p[0] * C, p[1] * C, C * w, C);
  };
  const free = (p: readonly [number, number], f: (x: number, y: number) => void) => f(p[0] * C, p[1] * C);
  const knob = (x: number, y: number, r: number, a = 0.6) => {
    ctx.fillStyle = "#0b0b0a";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    ctx.strokeStyle = "#5d594d";
    ctx.lineWidth = Math.max(1.5, r * 0.14);
    ctx.stroke();
    ctx.strokeStyle = "#ded8c4";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(a) * r * 0.9, y - Math.cos(a) * r * 0.9);
    ctx.stroke();
  };
  const small = (x: number, y: number, r: number, a: number) => {
    ctx.fillStyle = "#0c0c0b";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#ebe5d2";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.86, 0, 7);
    ctx.fill();
    ctx.strokeStyle = "#1a1812";
    ctx.lineWidth = 1.4;
    for (let i = 0; i <= 8; i++) {
      const b = (-120 + i * 30) * deg;
      ctx.beginPath();
      ctx.moveTo(x + Math.sin(b) * r * 0.78, y - Math.cos(b) * r * 0.78);
      ctx.lineTo(x + Math.sin(b) * r * 0.62, y - Math.cos(b) * r * 0.62);
      ctx.stroke();
    }
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(a) * r * 0.7, y - Math.cos(a) * r * 0.7);
    ctx.stroke();
  };

  rect(PANEL.speaker, "#a9aca2");
  free(PANEL.speaker, (x, y) => {
    ctx.fillStyle = "#0f0f0e";
    ctx.beginPath();
    ctx.arc(x + 128, y + 128, 92, 0, 7);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "#c3c5ba";
    ctx.lineWidth = 5;
    for (let k = -90; k <= 90; k += 18) {
      ctx.beginPath();
      ctx.moveTo(x + 128 + k, y + 30);
      ctx.lineTo(x + 128 + k, y + 226);
      ctx.moveTo(x + 30, y + 128 + k);
      ctx.lineTo(x + 226, y + 128 + k);
      ctx.stroke();
    }
    ctx.restore();
  });
  rect(PANEL.radioA, "#40453f");
  free(PANEL.radioA, (x, y) => {
    ctx.fillStyle = "#e6dfc8";
    ctx.fillRect(x + 46, y + 28, 164, 46);
    ctx.strokeStyle = "#1c1a14";
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 32; i++) {
      ctx.beginPath();
      ctx.moveTo(x + 50 + i * 4.9, y + 72);
      ctx.lineTo(x + 50 + i * 4.9, y + (i % 4 ? 62 : 52));
      ctx.stroke();
    }
    ctx.strokeStyle = "#a32a1e";
    ctx.beginPath();
    ctx.moveTo(x + 132, y + 30);
    ctx.lineTo(x + 132, y + 73);
    ctx.stroke();
    knob(x + 128, y + 138, 42, 0.8);
    for (const [k, h] of [[34, 110], [34, 172], [222, 110], [222, 172], [84, 218], [128, 222], [172, 218]] as const) knob(x + k, y + h, 14, k);
    small(x + 34, y + 226, 18, 0.4);
    small(x + 222, y + 226, 18, -0.7);
  });
  rect(PANEL.radioB, "#4a4d45");
  free(PANEL.radioB, (x, y) => {
    for (let i = 0; i < 3; i++) small(x + 48 + i * 80, y + 48, 30, -0.9 + i * 0.7);
    for (let i = 0; i < 4; i++) knob(x + 38 + i * 60, y + 118, 21, i);
    ctx.fillStyle = "#121211";
    ctx.fillRect(x + 24, y + 156, 208, 78);
    ctx.strokeStyle = "#75736a";
    ctx.lineWidth = 3;
    for (let i = 0; i < 13; i++) {
      ctx.beginPath();
      ctx.moveTo(x + 32 + i * 16, y + 162);
      ctx.lineTo(x + 32 + i * 16, y + 228);
      ctx.stroke();
    }
  });
  rect(PANEL.switches, "#1b1b19");
  free(PANEL.switches, (x, y) => {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const cx = x + 30 + c * 49;
        const cy = y + 34 + r * 62;
        ctx.fillStyle = "#2d2d29";
        ctx.fillRect(cx - 18, cy - 24, 36, 48);
        ctx.fillStyle = "#b18a4a";
        ctx.fillRect(cx - 3, cy - 18, 6, 30);
        ctx.fillStyle = "#0a0a09";
        ctx.fillRect(cx - 9, cy + ((r + c) % 3 ? -18 : 6), 18, 11);
      }
    }
  });
  rect(PANEL.fuses, "#d8d1bb");
  free(PANEL.fuses, (x, y) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.fillStyle = "#f1ece0";
        ctx.beginPath();
        ctx.arc(x + 30 + c * 39, y + 32 + r * 48, 13, 0, 7);
        ctx.fill();
        ctx.strokeStyle = "#6e6857";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = ["#a5281c", "#2b4d86", "#3c6b3a", "#c9a227"][(r * 5 + c) % 4];
        ctx.beginPath();
        ctx.arc(x + 30 + c * 39, y + 32 + r * 48, 4, 0, 7);
        ctx.fill();
        ctx.fillStyle = "#26231b";
        ctx.fillRect(x + 18 + c * 39, y + 49 + r * 48, 24, 5);
      }
    }
  });
  const lines = (x: number, y: number, w: number, h: number, step: number, seed: number) => {
    ctx.fillStyle = "#3a362c";
    for (let k = 0; k * step < h; k++) {
      const q = Math.abs(Math.sin((k + 1) * 12.9898 + seed) * 43758.5453) % 1;
      ctx.fillRect(x, y + k * step, w * (0.45 + 0.55 * q), 2.2);
    }
  };
  rect(PANEL.sheet, "#e7e0cb");
  free(PANEL.sheet, (x, y) => {
    text("Tauchanweisung", x + 128, y + 24, 22);
    lines(x + 22, y + 48, 212, 190, 11, 1.7);
  });
  rect(PANEL.table, "#e4ddc7");
  free(PANEL.table, (x, y) => {
    text("Trimmtafel", x + 128, y + 22, 21);
    ctx.strokeStyle = "#4a4538";
    ctx.lineWidth = 1.6;
    for (let i = 0; i <= 8; i++) {
      ctx.strokeRect(x + 18, y + 44, 220, 196);
      ctx.beginPath();
      ctx.moveTo(x + 18 + i * 27.5, y + 44);
      ctx.lineTo(x + 18 + i * 27.5, y + 240);
      ctx.moveTo(x + 18, y + 44 + i * 24.5);
      ctx.lineTo(x + 238, y + 44 + i * 24.5);
      ctx.stroke();
    }
    for (let r = 1; r < 8; r++) for (let c = 0; c < 8; c++) text(String((r * 37 + c * 53) % 90), x + 32 + c * 27.5, y + 57 + r * 24.5, 13, "#2c281f", 500);
  });
  rect(PANEL.books, "#1a130c");
  free(PANEL.books, (x, y) => {
    let k = 4;
    const tint = ["#6b1f1a", "#1f3557", "#2f4a33", "#4d3a20", "#26231f", "#7a6a45"];
    for (let i = 0; k < 246; i++) {
      const w = 13 + ((i * 7) % 13);
      const h = 178 + ((i * 29) % 58);
      ctx.fillStyle = tint[(i * 5 + 1) % 6];
      ctx.fillRect(x + k, y + 252 - h, w, h);
      ctx.fillStyle = "#c6ab6a";
      ctx.fillRect(x + k + 2, y + 270 - h, w - 4, 3);
      ctx.fillRect(x + k + 2, y + 300 - h, w - 4, 10);
      k += w + 1;
    }
  });
  // Carta dell'Atlantico del Nord: reticolo e coste di massima (due caselle).
  rect(PANEL.chart, "#ddd8c0", 2);
  free(PANEL.chart, (x, y) => {
    const at = (lon: number, lat: number): [number, number] => [x + ((lon + 70) / 80) * 512, y + ((66 - lat) / 40) * 256];
    ctx.fillStyle = "#b9ae86";
    const land = (pts: [number, number][]) => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(...at(...p)) : ctx.moveTo(...at(...p))));
      ctx.fill();
      ctx.strokeStyle = "#5b5337";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };
    land([[-70, 66], [-62, 66], [-64, 60], [-56, 53], [-60, 47], [-53, 47], [-56, 51], [-66, 49], [-61, 45], [-70, 42], [-70, 26]]);
    land([[-24, 66], [-14, 65], [-15, 64], [-20, 63.4], [-23, 64.5]]);
    land([[-10, 52], [-6, 52], [-5.5, 55], [-9, 55]]);
    land([[-5, 50], [1, 51], [0, 54], [-2, 57.5], [-5, 58.5], [-5, 55], [-3, 54], [-4.5, 52.5]]);
    land([[10, 58], [3, 51], [-1.5, 49.5], [-4.7, 48.3], [-1.5, 46], [-1.8, 43.5], [-9, 43], [-9, 37], [-6, 36.5], [10, 37]]);
    land([[-6, 35.5], [-10, 30], [-14, 26], [10, 26], [10, 36.5]]);
    ctx.strokeStyle = "rgba(60,72,84,.45)";
    ctx.lineWidth = 1;
    for (let lon = -70; lon <= 10; lon += 5) {
      ctx.beginPath();
      ctx.moveTo(...at(lon, 66));
      ctx.lineTo(...at(lon, 26));
      ctx.stroke();
    }
    for (let lat = 30; lat <= 65; lat += 5) {
      ctx.beginPath();
      ctx.moveTo(...at(-70, lat));
      ctx.lineTo(...at(10, lat));
      ctx.stroke();
    }
    ctx.strokeStyle = "#22406e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    [[-3.4, 47.7], [-9, 47], [-18, 50], [-27, 55], [-33, 57], [-31, 52], [-38, 49]].forEach((p, i) => (i ? ctx.lineTo(...at(p[0], p[1])) : ctx.moveTo(...at(p[0], p[1]))));
    ctx.stroke();
  });
  rect(PANEL.keys, "#23201b");
  free(PANEL.keys, (x, y) => {
    ctx.fillStyle = "#3b2513";
    ctx.fillRect(x, y, C, C);
    ctx.fillStyle = "#171614";
    ctx.fillRect(x + 14, y + 12, 228, 232);
    const rows = ["QWERTZUIO", "ASDFGHJK", "PYXCVBNML"];
    rows.forEach((s, r) => {
      [...s].forEach((ch, i) => {
        const cx = x + 32 + i * 24 + (r === 1 ? 12 : 0);
        for (const [yy, on] of [[70 + r * 26, 0], [160 + r * 28, 1]] as const) {
          ctx.fillStyle = on ? "#0b0b0a" : "#2c2b27";
          ctx.beginPath();
          ctx.arc(cx, y + yy, 10, 0, 7);
          ctx.fill();
          ctx.strokeStyle = on ? "#b9b4a4" : "#4b483f";
          ctx.lineWidth = 1.6;
          ctx.stroke();
          text(ch, cx, y + yy + 1, 12, on ? "#e9e4d3" : "#8d8877");
        }
      });
    });
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = "#77736a";
      ctx.fillRect(x + 62 + i * 36, y + 20, 13, 28);
    }
  });
  rect(PANEL.photo, "#3a2413");
  free(PANEL.photo, (x, y) => {
    ctx.fillStyle = "#e5dfcd";
    ctx.fillRect(x + 20, y + 20, 216, 216);
    const g = ctx.createLinearGradient(x, y + 44, x, y + 210);
    g.addColorStop(0, "#c9c2b0");
    g.addColorStop(0.55, "#a39c8a");
    g.addColorStop(1, "#5d584c");
    ctx.fillStyle = g;
    ctx.fillRect(x + 40, y + 44, 176, 164);
    // Una barca a vela in porto: un ricordo di casa.
    ctx.fillStyle = "#f0ebdd";
    ctx.beginPath();
    ctx.moveTo(x + 128, y + 66);
    ctx.lineTo(x + 128, y + 150);
    ctx.lineTo(x + 82, y + 150);
    ctx.fill();
    ctx.fillStyle = "#39352c";
    ctx.beginPath();
    ctx.moveTo(x + 74, y + 156);
    ctx.lineTo(x + 176, y + 156);
    ctx.lineTo(x + 160, y + 172);
    ctx.lineTo(x + 88, y + 172);
    ctx.fill();
  });
  rect(PANEL.calendar, "#ece7d8");
  free(PANEL.calendar, (x, y) => {
    ctx.fillStyle = "#8c2018";
    ctx.fillRect(x, y, C, 62);
    text("1941", x + 128, y + 32, 40, "#f3eee0");
    for (let i = 0; i < 31; i++) text(String(i + 1), x + 28 + (i % 7) * 33, y + 92 + Math.floor(i / 7) * 33, 19, i % 7 === 6 ? "#a5281c" : "#26231b");
  });
  rect(PANEL.gyro, "#c9c9bf");
  free(PANEL.gyro, (x, y) => {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = "#10100f";
      ctx.fillRect(x + 28 + i * 72, y + 30, 54, 120);
      ctx.fillStyle = "#ece6d2";
      ctx.fillRect(x + 35 + i * 72, y + 38, 40, 104);
      for (let k = 0; k < 7; k++) text(String((k * 10 + i * 20) % 180), x + 55 + i * 72, y + 48 + k * 14, 11, "#17150f", 500);
    }
    text("Schußwinkel", x + 128, y + 186, 22);
    knob(x + 60, y + 222, 16);
    knob(x + 196, y + 222, 16, 2);
  });
  rect(PANEL.hydrophone, "#3f433c");
  free(PANEL.hydrophone, (x, y) => {
    ctx.fillStyle = "#0d0d0c";
    ctx.beginPath();
    ctx.arc(x + 128, y + 112, 96, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#e9e3cf";
    ctx.beginPath();
    ctx.arc(x + 128, y + 112, 88, 0, 7);
    ctx.fill();
    for (let i = 0; i < 72; i++) {
      const a = i * 5 * deg;
      ctx.strokeStyle = i < 36 ? "#2d5c39" : "#8d2219";
      ctx.lineWidth = i % 6 ? 1.4 : 3.4;
      ctx.beginPath();
      ctx.moveTo(x + 128 + Math.sin(a) * 86, y + 112 - Math.cos(a) * 86);
      ctx.lineTo(x + 128 + Math.sin(a) * (i % 6 ? 77 : 70), y + 112 - Math.cos(a) * (i % 6 ? 77 : 70));
      ctx.stroke();
    }
    text("Bb", x + 88, y + 112, 22, "#8d2219");
    text("Stb", x + 170, y + 112, 22, "#2d5c39");
    for (let i = 0; i < 5; i++) knob(x + 32 + i * 48, y + 232, 14, i * 1.3);
  });
  rect(PANEL.tdc, "#5a5e57");
  free(PANEL.tdc, (x, y) => {
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) small(x + 48 + c * 80, y + 48 + r * 76, 31, r + c * 0.8);
    for (let c = 0; c < 5; c++) knob(x + 32 + c * 48, y + 206, 18, c);
  });
  rect(PANEL.tube, "#e9e4d4");
  free(PANEL.tube, (x, y) => {
    ctx.fillStyle = "#14130f";
    ctx.fillRect(x + 20, y + 30, 216, 196);
    lines(x + 34, y + 48, 188, 160, 15, 3.1);
    ctx.fillStyle = "#d8d2bd";
    for (let k = 0; k < 11; k++) ctx.fillRect(x + 36, y + 46 + k * 15.5, 100 + ((k * 47) % 84), 4);
  });
  rect(PANEL.crate, "#a98556");
  free(PANEL.crate, (x, y) => {
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k % 2 ? "#9d7a4c" : "#b18d5d";
      ctx.fillRect(x, y + k * 43, C, 40);
    }
    text("PROVIANT", x + 128, y + 104, 38, "#3a2a14", 700);
    text("Brot  ·  30 Stck.", x + 128, y + 150, 22, "#3a2a14");
  });
  rect(PANEL.tins, "#3a3a36");
  free(PANEL.tins, (x, y) => {
    const tint = ["#b24a2c", "#d3b24a", "#5f7d4c", "#c9c2ae", "#8d3a2a"];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        ctx.fillStyle = "#a7a69d";
        ctx.fillRect(x + 6 + c * 50, y + 8 + r * 84, 44, 74);
        ctx.fillStyle = tint[(r * 2 + c) % 5];
        ctx.fillRect(x + 6 + c * 50, y + 18 + r * 84, 44, 52);
        ctx.fillStyle = "#efe9d8";
        ctx.fillRect(x + 12 + c * 50, y + 32 + r * 84, 32, 14);
      }
    }
  });
  rect(PANEL.papenberg, "#1a1916");
  free(PANEL.papenberg, (x, y) => {
    ctx.fillStyle = "#eae4d0";
    ctx.fillRect(x + 56, y + 8, 144, 240);
    for (let i = 0; i <= 40; i++) {
      ctx.fillStyle = "#17150f";
      ctx.fillRect(x + 60, y + 12 + i * 5.8, i % 5 ? 26 : 48, 2);
      if (i % 5 === 0) text(String(8 + i / 5), x + 134, y + 14 + i * 5.8, 17);
    }
    ctx.fillStyle = "#7fa9a0";
    ctx.fillRect(x + 164, y + 96, 26, 152);
    ctx.fillStyle = "#8f887a";
    ctx.fillRect(x + 164, y + 8, 26, 88);
  });
  rect(PANEL.valves, "#b9b7ab");
  free(PANEL.valves, (x, y) => {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      ctx.fillStyle = r === 0 ? "#7c1d15" : "#1b1a17";
      ctx.beginPath();
      ctx.arc(x + 34 + c * 62, y + 34 + r * 62, 20, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#e8e2cf";
      ctx.fillRect(x + 16 + c * 62, y + 58 + r * 62, 36, 6);
    }
  });
}

let shared: THREE.CanvasTexture | null = null;

/** Una tela sola per tutta la pagina: la stessa per ogni battello e per il confronto. */
export function atlasTexture() {
  if (shared) return shared;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = C * ATLAS_N;
  drawAtlas(canvas.getContext("2d")!);
  shared = new THREE.CanvasTexture(canvas);
  shared.colorSpace = THREE.SRGBColorSpace;
  shared.anisotropy = 8;
  shared.generateMipmaps = true;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  return shared;
}
