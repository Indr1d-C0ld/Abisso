import { Kit, P } from "@/render/interior/kit";
import { add, MAT, paint, unit, type Paint, type V3 } from "@/render/interior/mesher";

/**
 * Guscio dei locali: fasciame visto da dentro, ordinate, paratie con i loro passaggi, pavimenti
 * e, per lo spaccato, il bordo tagliato. Tutto segue il raggio di `stationRadii`.
 */
export type Opening =
  | { kind: "round"; y: number; z: number; r: number }
  | { kind: "door"; y: number; z: number; w: number; h: number };

export type BulkheadShape = {
  x: number;
  /** Freccia della calotta, m: positiva se si gonfia verso prora, 0 se piana. */
  dish: number;
  pressure: boolean;
  opening: Opening;
};

const CUT = paint("#a33a26", MAT.cut);
const shellPaint = (q: Paint): Paint => ({ c: q.c, m: q.m === MAT.wood ? MAT.woodShell : MAT.shell });

/** Fasciame e ordinate fra x0 e x1. `frames` = passo delle ordinate interne, 0 se sono esterne. */
export function hullSkin(k: Kit, x0: number, x1: number, floor: number, frames: number, upper: Paint = P.white, lower: Paint = P.bilge) {
  const n = Math.max(2, Math.round((x1 - x0) / 0.3));
  const at = (x: number) => Math.acos(Math.max(-0.98, Math.min(0.98, floor / k.R(x))));
  const arc = (segs: number, q: Paint, f: (x: number, v: number) => number) =>
    k.grid(n, segs, shellPaint(q), (u, v) => {
      const x = x0 + (x1 - x0) * u;
      const th = f(x, v);
      return { p: k.ring(x, th), n: [0, -Math.cos(th), -Math.sin(th)], uv: [x, th * k.R(x)] };
    });
  arc(44, upper, (x, v) => -at(x) + v * 2 * at(x));
  arc(20, lower, (x, v) => at(x) + v * 2 * (Math.PI - at(x)));
  if (frames <= 0) return;
  // Ordinate a bulbo, dentro lo scafo.
  const first = Math.ceil((x0 + 0.12) / frames) * frames;
  for (let x = first; x < x1 - 0.1; x += frames) {
    const web = 0.13;
    const a = at(x);
    // Mezza ordinata per lato: nello spaccato quella verso chi guarda si toglie intera.
    for (const [q, b0, b1, segs, side] of [[upper, -a, 0, 20, -1], [upper, 0, a, 20, 1], [lower, a, Math.PI, 7, 1], [lower, Math.PI, 2 * Math.PI - a, 7, -1]] as const) {
      k.side = side;
      for (const s of [-1, 1]) {
        k.grid(segs, 1, q, (u, v) => {
          const th = b0 + (b1 - b0) * u;
          const p = k.ring(x, th, v * web);
          return { p: [x + s * 0.006, p[1], p[2]], n: [s, 0, 0] };
        });
      }
      k.grid(segs, 4, q, (u, v) => {
        const th = b0 + (b1 - b0) * u;
        const ph = (v - 0.5) * Math.PI * 1.5;
        const p = k.ring(x, th, web + Math.cos(ph) * 0.016);
        return { p: [x + Math.sin(ph) * 0.019, p[1], p[2]], n: unit([Math.sin(ph), -Math.cos(ph) * Math.cos(th), -Math.cos(ph) * Math.sin(th)]) };
      });
    }
    k.side = 0;
  }
}

/** Bordo dell'apertura nella direzione φ (0 = dritta, π/2 = alto), dal centro dell'apertura. */
function edgeOf(o: Opening, ph: number, grow = 0): [number, number] {
  const c = Math.cos(ph), s = Math.sin(ph);
  if (o.kind === "round") return [o.y + s * (o.r + grow), o.z + c * (o.r + grow)];
  // Rettangolo ad angoli tondi: superellisse, abbastanza squadrata per una porta.
  const e = 6;
  const a = o.w / 2 + grow, b = o.h / 2 + grow;
  const k = 1 / Math.pow(Math.pow(Math.abs(c / a), e) + Math.pow(Math.abs(s / b), e), 1 / e);
  return [o.y + s * k, o.z + c * k];
}

/** Direzione del punto u del contorno: più fitto negli angoli, dove una porta curva davvero. */
function around(o: Opening, u: number) {
  const t = u * Math.PI * 2;
  if (o.kind === "round") return t;
  const e = 1 / 3;
  const c = Math.cos(t), s = Math.sin(t);
  return Math.atan2(Math.sign(s) * Math.abs(s) ** e * o.h, Math.sign(c) * Math.abs(c) ** e * o.w);
}

/** Paratia forata: due facce, bordo del passaggio, costole e rivetti; bombata se resistente. */
export function bulkhead(k: Kit, b: BulkheadShape, aft: Paint | null, fore: Paint | null) {
  const R = k.R(b.x) - 0.004;
  const o = b.opening;
  const t = b.pressure ? 0.03 : 0.012;
  const dome = (y: number, z: number) => b.dish * (1 - Math.min(1, (y * y + z * z) / (R * R)));
  const outer = (ph: number): [number, number] => {
    const c = Math.cos(ph), s = Math.sin(ph);
    const B = o.y * s + o.z * c;
    const C = o.y * o.y + o.z * o.z - R * R;
    const l = -B + Math.sqrt(Math.max(0, B * B - C));
    return [o.y + s * l, o.z + c * l];
  };
  // Una faccia null la costruisce il locale accanto, con la sua luce.
  for (const [side, q] of [[-1, aft], [1, fore]] as const) {
    if (!q) continue;
    k.grid(72, 7, shellPaint(q), (u, v) => {
      const ph = around(o, u);
      const [y0, z0] = edgeOf(o, ph);
      const [y1, z1] = outer(ph);
      const y = y0 + (y1 - y0) * v;
      const z = z0 + (z1 - z0) * v;
      const g = (-2 * b.dish) / (R * R);
      return { p: [b.x + dome(y, z) + side * t * 0.5, y, z], n: unit([side, -side * g * y, -side * g * z]), uv: [y, z] };
    });
  }
  // Cornice del passaggio: anello robusto per i portelli tondi, telaio per le porte.
  const rim = b.pressure ? 0.05 : 0.03;
  const depth = b.pressure ? 0.1 : 0.045;
  const xc = b.x + dome(o.y, o.z);
  const from = aft ? -Math.PI : 0, to = fore ? Math.PI : 0;
  k.grid(72, aft && fore ? 6 : 4, P.white, (u, v) => {
    const ph = around(o, u);
    const a = from + v * (to - from);
    const [y, z] = edgeOf(o, ph, rim * 0.5 + Math.cos(a) * rim * 0.5);
    return { p: [xc + Math.sin(a) * depth, y, z], n: unit([Math.sin(a), Math.cos(a) * Math.sin(ph), Math.cos(a) * Math.cos(ph)]) };
  });
}

/** Portello tondo aperto, a filo della paratia: cerniera da un lato, volantino al centro. */
export function hatchLeaf(k: Kit, b: BulkheadShape, into: 1 | -1, hinge: 1 | -1, open = 1.75) {
  const o = b.opening;
  if (o.kind !== "round") return;
  const R = k.R(b.x);
  const x = b.x + b.dish * (1 - (o.y * o.y + o.z * o.z) / (R * R)) + into * 0.1;
  const hz = o.z + hinge * (o.r + 0.07);
  k.at(x, o.y, hz, () => {
    // Locale: il disco si apre attorno all'asse verticale in (0, 0, 0).
    k.at(0, 0, -hinge * (o.r + 0.07), () => {
      k.lathe([0, 0, 0], [into, 0, 0], [[o.r + 0.05, -0.02], [o.r + 0.055, 0.012], [o.r + 0.02, 0.03], [o.r * 0.7, 0.055], [0.001, 0.09]], P.white, 34);
      k.lathe([0, 0, 0], [-into, 0, 0], [[o.r + 0.05, 0.02], [o.r + 0.02, 0.028], [o.r - 0.02, 0.012], [o.r * 0.7, -0.012], [0.001, -0.045]], P.greyDark, 34);
      k.torus([-into * 0.03, 0, 0], [1, 0, 0], o.r + 0.015, 0.012, P.rubber, 34, 5);
      k.wheel([into * 0.17, 0, 0], [into, 0, 0], 0.17, P.steel, 5, 0.013);
      k.cyl([into * 0.06, 0, 0], [into * 0.18, 0, 0], 0.026, 0.026, P.steel, 10);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        k.cyl([into * 0.1, Math.cos(a) * 0.05, Math.sin(a) * 0.05], [into * 0.065, Math.cos(a) * (o.r - 0.02), Math.sin(a) * (o.r - 0.02)], 0.013, 0.011, P.steel, 6);
      }
    });
    for (const y of [-0.2, 0.2]) {
      k.cyl([0, y - 0.05, 0], [0, y + 0.05, 0], 0.024, 0.024, P.steelDark, 10);
      k.box(-0.02, y - 0.025, -hinge * 0.02, 0.02, y + 0.025, -hinge * 0.13, P.greyDark, 0.006);
    }
  }, { y: hinge * into * open });
}

/** Porta leggera aperta, a battente. */
export function doorLeaf(k: Kit, b: BulkheadShape, into: 1 | -1, hinge: 1 | -1, q: Paint, open = 1.65) {
  const o = b.opening;
  if (o.kind !== "door") return;
  k.at(b.x + into * 0.05, o.y, o.z + (hinge * o.w) / 2, () => {
    const w = o.w + 0.03;
    k.box(-0.016, -o.h / 2, 0, 0.016, o.h / 2, -hinge * w, q, 0.008);
    for (const s of [-1, 1]) for (const f of [-0.24, 0.24]) k.box(s * 0.014, f * o.h - o.h * 0.19, -hinge * 0.09, s * 0.024, f * o.h + o.h * 0.19, -hinge * (w - 0.09), q, 0.006);
    for (const s of [-1, 1]) k.pipe([[s * 0.016, 0, -hinge * (w - 0.06)], [s * 0.06, 0, -hinge * (w - 0.06)], [s * 0.06, 0, -hinge * (w - 0.17)]], 0.009, P.brass, { bend: 0.015, caps: true });
  }, { y: hinge * into * open });
}

/** Fondo bombato a un'estremità del corpo resistente. */
export function endCap(k: Kit, x: number, dir: 1 | -1, q: Paint, floor: number) {
  const R = k.R(x - dir * 0.02);
  const h = R * 0.42;
  k.grid(12, 48, shellPaint(q), (u, v) => {
    // Un dito oltre il guscio: i due poligoni non combaciano, e dalla fessura si vedrebbe il mare.
    const r = (R + 0.03) * u;
    const th = v * Math.PI * 2;
    const y = Math.cos(th) * r, z = Math.sin(th) * r;
    return { p: [x - dir * 0.02 + dir * h * (1 - u * u), y, z], n: unit([-dir, (-2 * h * y) / (R * R), (-2 * h * z) / (R * R)]), uv: [y, z] };
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    const p: V3 = [x - dir * 0.02 + dir * h * 0.75, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5];
    const e: V3 = [x - dir * 0.02, Math.cos(a) * R * 0.97, Math.sin(a) * R * 0.97];
    if (Math.max(p[1], e[1]) > floor) k.cyl(p, e, 0.02, 0.02, q, 6, "");
  }
}

/** Pavimento a piastre, con longheroni sotto; `gap` lascia scoperta la fascia centrale fra le macchine. */
export function deck(k: Kit, x0: number, x1: number, y: number, q: Paint, o: { half?: (x: number) => number; from?: number; step?: number; beams?: boolean } = {}) {
  const half = o.half ?? ((x: number) => k.wall(x, y, 0.1));
  const step = o.step ?? 1.2;
  const n = Math.max(1, Math.round((x1 - x0) / step));
  const from = o.from ?? 0;
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n + 0.004;
    const b = x0 + ((x1 - x0) * (i + 1)) / n - 0.004;
    const w = Math.min(half(a), half(b));
    if (w <= from) continue;
    k.both(() => {
      const cols = w - from > 0.95 ? 2 : 1;
      for (let j = 0; j < cols; j++) {
        const c = from + ((w - from) * j) / cols + (from + j > 0 ? 0.003 : 0);
        k.box(a, y - 0.022, c, b, y, from + ((w - from) * (j + 1)) / cols - 0.003, q, 0, j + from === 0 ? "-z" : "");
      }
    });
  }
  if (o.beams === false) return;
  for (let x = x0 + 0.3; x < x1; x += 0.6) {
    const w = half(x);
    k.both(() => k.box(x - 0.02, y - 0.1, from, x + 0.02, y - 0.022, w, P.bilge));
  }
}

/** Bordo della lamiera tagliata: una fascia rossa al posto dei 2 cm veri, per leggere la sezione. */
export function cutLips(k: Kit, x0: number, x1: number, floors: { x0: number; x1: number; y: number }[], bulkheads: BulkheadShape[]) {
  const T = 0.07;
  const n = Math.round((x1 - x0) / 0.4);
  for (const s of [-1, 1]) {
    for (const [a, b] of [[-T, 0.02], [0.02, 0.02]] as const) {
      // Faccia di taglio, doppia: il piano di sezione può guardare da entrambi i lati.
      k.grid(n, 1, CUT, (u, v) => {
        const x = x0 + (x1 - x0) * u;
        const r = k.rim(x, s > 0 ? 0 : Math.PI) + (a === b ? -0.02 : a + (b - a) * v);
        return { p: [x, s * r, a === b ? (v - 0.5) * 0.06 : 0.03], n: a === b ? [0, -s, 0] : [0, 0, 1] };
      });
    }
    k.grid(n, 1, CUT, (u, v) => {
      const x = x0 + (x1 - x0) * u;
      return { p: [x, s * (k.rim(x, s > 0 ? 0 : Math.PI) - T + (T + 0.02) * v), -0.03], n: [0, 0, -1] };
    });
  }
  for (const f of floors) for (const z of [-0.031, 0.031]) k.box(f.x0, f.y - 0.024, z - 0.001, f.x1, f.y + 0.001, z + 0.001, CUT);
  for (const b of bulkheads) {
    const R = k.R(b.x);
    const t = b.pressure ? 0.045 : 0.025;
    const o = b.opening;
    const inside = (y: number) => (o.kind === "round" ? Math.hypot(y - o.y, o.z) < o.r + 0.04 : Math.abs(y - o.y) < o.h / 2 + 0.03 && Math.abs(o.z) < o.w / 2);
    const N = 40;
    for (let i = 0; i < N; i++) {
      const y0 = -R + (2 * R * i) / N, y1 = -R + (2 * R * (i + 1)) / N;
      if (inside((y0 + y1) / 2)) continue;
      const x = (y: number) => b.x + b.dish * (1 - (y * y) / (R * R));
      for (const z of [-0.032, 0.032]) {
        k.quad([x(y0) - t, y0, z], [x(y0) + t, y0, z], [x(y1) + t, y1, z], [x(y1) - t, y1, z], CUT, [0, 0, 1, 1], [0, 0, Math.sign(z)]);
      }
    }
  }
}

/** Tubazioni, cassette e valvole a ridosso del fasciame: nelle fotografie non c'è lamiera libera. */
export function wallWorks(k: Kit, x0: number, x1: number, th0: number, th1: number, density = 1, q: Paint = P.white) {
  const L = x1 - x0;
  const step = 0.1 / Math.max(0.2, density);
  // Montanti ravvicinati che seguono la curva, a gruppi.
  let x = x0 + 0.08;
  while (x < x1 - 0.08) {
    const n = 1 + Math.floor(k.rnd() * 4);
    const a = th0 + (th1 - th0) * k.rnd() * 0.3;
    const b = th1 - (th1 - th0) * k.rnd() * 0.3;
    const r = 0.009 + k.rnd() * 0.014;
    for (let i = 0; i < n && x < x1 - 0.06; i++, x += r * 2.7) {
      const pts: V3[] = Array.from({ length: 6 }, (_, j) => k.ring(x, a + ((b - a) * j) / 5, 0.05 + r));
      const end = pts[5];
      const jog = x + (k.rnd() - 0.5) * 0.3;
      pts.push(add(k.ring(Math.max(x0 + 0.05, Math.min(x1 - 0.05, jog)), b, 0.05 + r), [0, 0, 0]));
      void end;
      k.pipe(pts, r, k.rnd() > 0.86 ? P.copper : q, { segs: 5, bend: 0.05 });
    }
    x += step * (0.8 + k.rnd() * 3);
  }
  // Cassette, morsettiere, valvole.
  const count = Math.round(L * 2.6 * density);
  for (let i = 0; i < count; i++) {
    const cx = x0 + 0.15 + k.rnd() * (L - 0.3);
    const th = th0 + (th1 - th0) * (0.08 + 0.84 * k.rnd());
    const c = k.ring(cx, th, 0.09);
    const inN: V3 = [0, -Math.cos(th), -Math.sin(th)];
    const kind = k.rnd();
    if (kind < 0.42) {
      const w = 0.05 + k.rnd() * 0.07, h = 0.06 + k.rnd() * 0.08;
      k.at(...c, () => {
        k.box(-w, -0.05, -h, w, 0.03, h, k.rnd() > 0.4 ? q : P.grey, 0.012);
        k.box(-w * 0.55, -0.053, -h * 0.35, w * 0.55, -0.05, h * 0.2, P.black);
        k.cyl([0, -0.01, h], [0, -0.01, h + 0.09], 0.01, 0.01, P.black, 6, "");
      }, { x: th });
    } else if (kind < 0.8) k.valve(c, inN, 0.035 + k.rnd() * 0.035, k.rnd() > 0.82 ? P.red : P.black, q, 0.11);
    else k.gauge(add(c, inN, 0.03), unit(add(inN, [0, 0.15, 0])), 0.045 + k.rnd() * 0.025, k.rnd() > 0.5 ? [3, 0] : [4, 0]);
  }
}
