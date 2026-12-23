import { labelCell, panelCell, DIAL, PANEL, type Label } from "@/render/interior/cells";
import { add, cross, MAT, Mesher, paint, seeded, sub, unit, type Paint, type V3 } from "@/render/interior/mesher";

/**
 * Arredi e minuterie comuni a tutti i locali. Colori dal capitolo S19 del rapporto di
 * Portsmouth sul IXC/40 (1946) e dalle fotografie dell'U-570: avorio nelle sale macchine,
 * bianco altrove, minio in sentina, legno verniciato a coppale, volantini neri o di bronzo,
 * rossi quelli dello sfogo rapido.
 */
export const P = {
  ivory: paint("#d3cbb0"),
  white: paint("#dedacb"),
  grey: paint("#8d928c"),
  greyLight: paint("#b0b3aa"),
  greyDark: paint("#53574f"),
  green: paint("#5f6f60"),
  black: paint("#191918"),
  bakelite: paint("#241a14", MAT.glass),
  minium: paint("#7c3521"),
  bilge: paint("#6d483a"),
  red: paint("#8d2118"),
  yellow: paint("#c79d2c"),
  blue: paint("#2f4f7c"),
  seaGreen: paint("#3f7352"),
  orange: paint("#a5602a"),
  purple: paint("#5b3f63"),
  steel: paint("#9a9c99", MAT.steel),
  steelDark: paint("#5f6261", MAT.steel),
  chrome: paint("#c9ccca", MAT.steel),
  brass: paint("#a98d58", MAT.brass),
  copper: paint("#a4633f", MAT.copper),
  wood: paint("#7d4a23", MAT.wood),
  woodDark: paint("#5a3218", MAT.wood),
  woodLight: paint("#a06c37", MAT.wood),
  oak: paint("#b98b52", MAT.wood),
  lino: paint("#74402f", MAT.lino),
  linoGreen: paint("#56634f", MAT.lino),
  checker: paint("#8d918c", MAT.checker),
  rubber: paint("#47443c", MAT.rubber),
  tile: paint("#b8a68c", MAT.tile),
  check: paint("#dfe2e4", MAT.check),
  leather: paint("#4a2718", MAT.leather),
  wool: paint("#5a5b52", MAT.wool),
  woolBrown: paint("#6a4f38", MAT.wool),
  curtain: paint("#49554a", MAT.wool),
  oilskin: paint("#4a4a3a", MAT.leather),
  canvas: paint("#a89a76", MAT.wool),
  machine: paint("#9aa09a", MAT.machine),
  machineDark: paint("#6f756f", MAT.machine),
  ebonite: paint("#38372f", MAT.glass),
  marble: paint("#2a2a28", MAT.glass),
  glass: paint("#a8c4bd", MAT.glass),
  atlas: paint("#ffffff", MAT.atlas),
  lamp: paint("#ffe4b8", MAT.lamp),
  bread: paint("#8d6840", MAT.leather),
  sausage: paint("#6b2c1f", MAT.leather),
} as const satisfies Record<string, Paint>;

export { CH } from "@/render/interior/channels";

export type LampSpec = { p: V3; group: 1 | 2; power: number };

export type Cell = readonly [number, number];

const UP: V3 = [0, 1, 0];

export class Kit extends Mesher {
  lamps: LampSpec[] = [];
  readonly rnd: () => number;
  private lampCount = 0;

  /** Raggio interno del corpo resistente all'ascissa x. */
  readonly R: (x: number) => number;
  /** Raggio verso l'angolo θ (dal cielo), se la sezione non è un cerchio. */
  readonly rim: (x: number, th: number) => number;

  constructor(seed: number, R: (x: number) => number, rim: (x: number, th: number) => number = R) {
    super();
    this.R = R;
    this.rim = rim;
    this.rnd = seeded(seed);
  }

  /** Larghezza libera (z) alla quota y, meno un margine. */
  wall(x: number, y: number, margin = 0.02) {
    const r = this.R(x) - margin;
    return Math.sqrt(Math.max(0.01, r * r - y * y));
  }

  /** Punto sul fasciame: angolo dal cielo verso dritta, rientro in metri. */
  ring(x: number, th: number, inset = 0): V3 {
    const r = this.rim(x, th) - inset;
    return [x, Math.cos(th) * r, Math.sin(th) * r];
  }

  wheel(c: V3, axis: V3, r: number, q: Paint = P.black, spokes = 5, tube = r * 0.13) {
    this.torus(c, axis, r, tube, q, r > 0.16 ? 28 : 14, r > 0.16 ? 7 : 5);
    const d = unit(axis);
    const h: V3 = Math.abs(d[1]) < 0.9 ? UP : [1, 0, 0];
    const u = unit(cross(h, d));
    const v = cross(d, u);
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2 + 0.3;
      const e = add([u[0] * Math.cos(a), u[1] * Math.cos(a), u[2] * Math.cos(a)], v, Math.sin(a));
      this.cyl(add(c, d, -tube * 0.8), add(c, e, r), tube * 0.75, tube * 0.55, q, 5, "");
    }
    this.cyl(add(c, d, -tube * 1.9), add(c, d, tube * 1.2), tube * 1.9, tube * 1.6, q, 8);
  }

  /** Valvola: corpo flangiato, stelo, volantino. `axis` esce verso chi la manovra. */
  valve(c: V3, axis: V3, r = 0.06, q: Paint = P.black, body: Paint = P.ivory, reach = 0.13) {
    const d = unit(axis);
    const top = add(c, d, reach);
    this.sphere(c, r * 0.72, body, 8);
    this.cyl(c, add(c, d, reach * 0.55), r * 0.5, r * 0.36, body, 8, "b");
    this.cyl(add(c, d, reach * 0.5), top, r * 0.16, r * 0.16, P.steel, 5, "");
    this.wheel(top, d, r, q, 4);
  }

  gauge(c: V3, n: V3, r: number, cell: Cell, channel: number = 32 + Math.floor(this.rnd() * 96), rim: Paint = P.black, up: V3 = UP) {
    const d = unit(n);
    this.lathe(c, d, [[r * 1.02, -r * 0.55], [r * 1.12, -r * 0.05], [r * 1.12, r * 0.1], [r * 0.94, r * 0.12], [r * 0.92, 0.002]], rim, r > 0.09 ? 24 : 14);
    this.channel = channel;
    this.disc(add(c, d, 0.002), d, r * 0.93, P.atlas, r > 0.09 ? 24 : 14, [cell[0], cell[1]], up);
    this.channel = 0;
  }

  label(c: V3, n: V3, text: Label, w = 0.12, up: V3 = UP) {
    this.plate(add(c, unit(n), 0.004), n, w, w / 6.6, P.atlas, labelCell(text), up);
  }

  panel(c: V3, n: V3, w: number, h: number, cell: Cell, span = 1, up: V3 = UP) {
    this.plate(add(c, unit(n), 0.004), n, w, h, P.atlas, panelCell(cell, span), up);
  }

  /** Lampada stagna con gabbia: `n` guarda nel locale. Metà lampade per gruppo, come nel manuale. */
  lamp(c: V3, n: V3, power = 1, group: 1 | 2 = ((this.lampCount++ & 1) + 1) as 1 | 2) {
    const d = unit(n);
    this.lathe(c, d, [[0.001, -0.01], [0.078, -0.01], [0.078, 0.02], [0.058, 0.034]], P.ivory, 14);
    this.group = group;
    this.lathe(c, d, [[0.05, 0.034], [0.054, 0.07], [0.046, 0.11], [0.026, 0.135], [0.001, 0.142]], P.lamp, 12);
    this.group = 0;
    const h: V3 = Math.abs(d[1]) < 0.9 ? UP : [1, 0, 0];
    const u = unit(cross(h, d));
    const v = cross(d, u);
    for (const [a, b] of [[u, v], [v, u]] as const) {
      const pts: V3[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = (i / 8) * Math.PI;
        pts.push(add(add(add(c, d, 0.034), a, Math.cos(t) * 0.066), d, Math.sin(t) * 0.12));
      }
      this.pipe(pts, 0.0032, P.steel, { segs: 4, bend: 0 });
      void b;
    }
    this.torus(add(c, d, 0.085), d, 0.064, 0.0032, P.steel, 14, 4);
    this.torus(add(c, d, 0.036), d, 0.068, 0.006, P.steel, 14, 4);
    this.lamps.push({ p: this.world(add(c, d, 0.13)), group, power });
  }

  /** Tubi lungo lo scafo, appoggiati alle ordinate, con flange e cavallotti. */
  runs(x0: number, x1: number, list: { th: number; r: number; q: Paint; inset?: number; band?: Paint }[], step = 1.2) {
    const n = Math.max(2, Math.ceil((x1 - x0) / 1.6));
    for (const t of list) {
      const inset = t.inset ?? 0.17;
      const pts: V3[] = Array.from({ length: n + 1 }, (_, i) => this.ring(x0 + ((x1 - x0) * i) / n, t.th, inset));
      this.pipe(pts, t.r, t.q, { bend: 0 });
      for (let x = x0 + step * (0.4 + this.rnd() * 0.5); x < x1 - 0.1; x += step) {
        const c = this.ring(x, t.th, inset);
        this.cyl(add(c, [1, 0, 0], -0.012), add(c, [1, 0, 0], 0.012), t.r * 1.7, t.r * 1.7, t.q, t.r > 0.03 ? 10 : 6);
        if (t.band) {
          for (const k of [0.09, 0.13]) this.cyl(add(c, [1, 0, 0], k), add(c, [1, 0, 0], k + 0.02), t.r * 1.06, t.r * 1.06, t.band, 8, "");
        }
      }
    }
  }

  /** Fascio di cavi su mensole. */
  cables(x0: number, x1: number, th: number, count: number, inset = 0.15, q: Paint = P.black) {
    const n = Math.max(2, Math.ceil((x1 - x0) / 2));
    for (let k = 0; k < count; k++) {
      const a = th + ((k - (count - 1) / 2) * 0.024) / Math.max(0.6, this.R((x0 + x1) / 2) / 2.3);
      const pts: V3[] = Array.from({ length: n + 1 }, (_, i) => this.ring(x0 + ((x1 - x0) * i) / n, a, inset + (k % 2) * 0.006));
      this.pipe(pts, 0.0095 + (k % 3) * 0.002, q, { bend: 0, segs: 5 });
    }
    const w = count * 0.024 + 0.03;
    for (let x = x0 + 0.3; x < x1; x += 0.6) {
      this.at(...this.ring(x, th, inset - 0.02), () => this.box(-0.012, -0.004, -w / 2, 0.012, 0.004, w / 2, P.steelDark), { x: th });
    }
  }

  /** Condotta di ventilazione a sezione piatta con bocchette a vite. */
  duct(x0: number, x1: number, th: number, w = 0.24, h = 0.13, q: Paint = P.white, inset = 0.24) {
    const n = Math.max(1, Math.round((x1 - x0) / 1.5));
    for (let i = 0; i < n; i++) {
      const a = x0 + ((x1 - x0) * i) / n;
      const b = x0 + ((x1 - x0) * (i + 1)) / n;
      const ca = this.ring(a, th, inset);
      const cb = this.ring(b, th, inset);
      const out: V3 = [0, Math.cos(th), Math.sin(th)];
      const side: V3 = [0, -Math.sin(th), Math.cos(th)];
      this.grid(1, 20, q, (u, v) => {
        const ph = v * Math.PI * 2;
        const cx = Math.cos(ph), sy = Math.sin(ph);
        const k = 1 / Math.pow(Math.pow(Math.abs(cx), 5) + Math.pow(Math.abs(sy), 5), 0.2);
        const c = add(ca, sub(cb, ca), u);
        const p = add(add(c, side, (cx * k * w) / 2), out, (sy * k * h) / 2);
        return { p, n: unit(add([side[0] * Math.pow(Math.abs(cx), 3) * Math.sign(cx), side[1] * Math.pow(Math.abs(cx), 3) * Math.sign(cx), side[2] * Math.pow(Math.abs(cx), 3) * Math.sign(cx)], out, Math.pow(Math.abs(sy), 3) * Math.sign(sy))), uv: [u, v] };
      });
      this.at(...ca, () => this.box(-0.015, -h / 2 - 0.012, -w / 2 - 0.012, 0.015, h / 2 + 0.012, w / 2 + 0.012, q), { x: th });
      const m = add(add(ca, sub(cb, ca), 0.5), out, -h / 2);
      this.cyl(m, add(m, out, -0.05), 0.038, 0.048, P.brass, 10);
    }
  }

  /** Mobile di legno con ante: la faccia guarda verso l'asse (−z nel fianco corrente). */
  cabinet(x0: number, x1: number, y0: number, y1: number, zi: number, zo: number, cols: number, rows: number, o: { q?: Paint; drawers?: boolean; louvre?: boolean } = {}) {
    const q = o.q ?? P.wood;
    this.box(x0, y0, zi, x1, y1, zo, P.woodDark, 0.008);
    const w = (x1 - x0) / cols;
    const h = (y1 - y0) / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const a = x0 + i * w + 0.012;
        const b = x0 + (i + 1) * w - 0.012;
        const c = y0 + j * h + 0.012;
        const d = y0 + (j + 1) * h - 0.012;
        const f = Math.min(0.055, w * 0.16, h * 0.2);
        // Anta a telaio: montanti in rilievo e specchio rientrato.
        this.box(a, c, zi - 0.016, a + f, d, zi, q, 0.003, "+z");
        this.box(b - f, c, zi - 0.016, b, d, zi, q, 0.003, "+z");
        this.box(a + f, c, zi - 0.016, b - f, c + f, zi, q, 0.003, "+z");
        this.box(a + f, d - f, zi - 0.016, b - f, d, zi, q, 0.003, "+z");
        this.box(a + f, c + f, zi - 0.006, b - f, d - f, zi, q, 0, "+z");
        if (o.louvre && h > 0.3) {
          for (let k = 0; k < 4; k++) this.box(a + f + 0.02, d - f - 0.03 - k * 0.022, zi - 0.012, b - f - 0.02, d - f - 0.018 - k * 0.022, zi - 0.004, P.woodDark);
        }
        if (o.drawers) {
          this.pipe([[(a + b) / 2 - 0.045, (c + d) / 2, zi - 0.006], [(a + b) / 2 - 0.045, (c + d) / 2, zi - 0.034], [(a + b) / 2 + 0.045, (c + d) / 2, zi - 0.034], [(a + b) / 2 + 0.045, (c + d) / 2, zi - 0.006]], 0.005, P.brass, { segs: 5, bend: 0.01 });
        } else {
          // Serratura ovale di ottone, come sugli stipetti dell'U-570.
          this.at(b - f * 0.5, (c + d) / 2, zi - 0.017, () => this.disc([0, 0, 0], [0, 0, -1], 0.02, P.brass, 12), {}, [0.62, 1, 1]);
        }
      }
    }
  }

  /** Rivestimento di legno lungo la murata, che segue la curva dello scafo. */
  lining(x0: number, x1: number, y0: number, y1: number, inset = 0.17, q: Paint = P.wood, bay = 0.6) {
    const n = Math.max(1, Math.round((x1 - x0) / bay));
    const rows = 6;
    this.grid(n * 2, rows, q, (u, v) => {
      const x = x0 + (x1 - x0) * u;
      const y = y0 + (y1 - y0) * v;
      const z = this.wall(x, y, inset);
      const l = Math.hypot(y, z);
      return { p: [x, y, z], n: [0, -y / l, -z / l], uv: [y, x] };
    });
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const pts: V3[] = Array.from({ length: 6 }, (_, k) => {
        const y = y0 + ((y1 - y0) * k) / 5;
        return [Math.min(x1 - 0.02, Math.max(x0 + 0.02, x)), y, this.wall(x, y, inset + 0.006)];
      });
      for (let k = 0; k < 5; k++) {
        const a = pts[k], b = pts[k + 1];
        const nn: V3 = unit([0, -(a[1] + b[1]), -(a[2] + b[2])]);
        this.quad([a[0] - 0.018, a[1], a[2] - 0.006], [a[0] + 0.018, a[1], a[2] - 0.006], [b[0] + 0.018, b[1], b[2] - 0.006], [b[0] - 0.018, b[1], b[2] - 0.006], P.woodDark, [a[1], 0, b[1], 0.04], nn);
      }
    }
    for (const y of [y0, y1]) this.box(x0, y - 0.02, this.wall(x0, y, inset) - 0.018, x1, y + 0.02, this.wall(x0, y, inset) + 0.03, P.woodDark, 0.006);
  }

  /** Cuccetta: sponda, materasso rivestito, lenzuolo a quadretti, cuscino, ringhiera cromata. */
  bunk(x0: number, x1: number, y: number, zi: number, zo: number, o: { rail?: boolean; made?: boolean; head?: 1 | -1; curtain?: boolean; frame?: Paint } = {}) {
    const frame = o.frame ?? P.wood;
    const head = o.head ?? 1;
    const t = 0.13;
    this.box(x0, y - 0.03, zi, x1, y + 0.14, zi + 0.025, frame, 0.006);
    this.box(x0, y - 0.03, zi + 0.02, x1, y, zo, P.woodDark);
    // Materasso con la superficie appena mossa.
    const nx = 14, nz = 5;
    const seed = this.rnd() * 9;
    const w = zo - zi - 0.03;
    this.grid(nx, nz, o.made === false ? P.leather : P.check, (u, v) => {
      const e = Math.min(u, 1 - u) * nx, f = Math.min(v, 1 - v) * nz;
      const edge = Math.min(1, e) * Math.min(1, f);
      const yy = y + 0.03 + t * edge + Math.sin(u * 23 + seed) * Math.sin(v * 9 + seed * 2) * 0.006 * edge;
      return { p: [x0 + 0.02 + u * (x1 - x0 - 0.04), yy, zi + 0.03 + v * w], n: unit([(u < 0.05 ? -1 : u > 0.95 ? 1 : 0) + Math.cos(u * 23 + seed) * 0.06, 1, v < 0.1 ? -0.9 : v > 0.9 ? 0.9 : 0]), uv: [u * (x1 - x0), v * w] };
    });
    if (o.made !== false) {
      const px = head > 0 ? x1 - 0.24 : x0 + 0.24;
      // Cuscino: due facce bombate, con la stoffa stesa in piano.
      const hw = Math.min(0.26, w * 0.44), cz = zi + 0.03 + w / 2;
      for (const s of [1, -1]) {
        this.grid(10, 10, P.check, (u, v) => {
          const a = u * 2 - 1, b = v * 2 - 1;
          const h = Math.sqrt(Math.max(0, (1 - a ** 4) * (1 - b ** 4)));
          return { p: [px + a * 0.18 * (1 - 0.06 * b * b), y + t + 0.05 + s * h * (s > 0 ? 0.07 : 0.025), cz + b * hw * (1 - 0.06 * a * a)], n: unit([a ** 3 * 0.9, s, b ** 3 * 0.9]), uv: [a * 0.18, b * hw] };
        });
      }
      // Coperta di lana ripiegata ai piedi.
      const bx = head > 0 ? x0 + 0.04 : x1 - 0.04 - 0.75;
      this.box(bx, y + t + 0.018, zi + 0.035, bx + 0.75, y + t + 0.05, zo - 0.02, this.rnd() > 0.5 ? P.wool : P.woolBrown, 0.015);
    }
    if (o.rail !== false) {
      const a = x0 + (x1 - x0) * 0.28, b = x0 + (x1 - x0) * 0.72;
      this.pipe([[a, y + 0.1, zi - 0.012], [a, y + 0.3, zi - 0.012], [b, y + 0.3, zi - 0.012], [b, y + 0.1, zi - 0.012]], 0.0095, P.chrome, { bend: 0.05, segs: 7 });
    }
  }

  /** Tenda raccolta o tesa su un'asta. */
  curtain(x0: number, x1: number, y0: number, y1: number, z: number, q: Paint = P.curtain) {
    const folds = Math.max(4, Math.round((x1 - x0) / 0.07));
    const ph = this.rnd() * 6;
    this.grid(folds * 8, 3, q, (u, v) => {
      const a = u * folds * Math.PI * 2 + ph;
      const k = 0.024 * (1.15 - 0.4 * v);
      const n: V3 = [-Math.cos(a) * k * folds * 6.28 / (x1 - x0), 0, -1];
      return { p: [x0 + u * (x1 - x0), y0 + v * (y1 - y0), z + Math.sin(a) * k], n: unit(n), uv: [u * (x1 - x0), v * (y1 - y0)] };
    });
  }

  rod(x0: number, x1: number, y: number, z: number) {
    this.cyl([x0, y, z], [x1, y, z], 0.008, 0.008, P.brass, 6);
  }

  /** Tavola di legno con bordo antirollio e ali ribaltabili. */
  table(x0: number, x1: number, y: number, z0: number, z1: number, floor: number, laid = false) {
    this.box(x0, y - 0.026, z0, x1, y, z1, P.woodLight, 0.006);
    for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.018], [x0, z1 - 0.018, x1, z1], [x0, z0, x0 + 0.018, z1], [x1 - 0.018, z0, x1, z1]] as const) this.box(a, y - 0.002, b, c, y + 0.028, d, P.wood, 0.004);
    const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
    for (const x of x1 - x0 > 1.1 ? [x0 + 0.24, x1 - 0.24] : [xm]) {
      this.cyl([x, floor, zm], [x, y - 0.026, zm], 0.026, 0.026, P.steel, 10, "");
      this.cyl([x, floor, zm], [x, floor + 0.02, zm], 0.085, 0.085, P.steelDark, 12);
      this.box(x - 0.02, y - 0.06, z0 + 0.06, x + 0.02, y - 0.026, z1 - 0.06, P.steelDark);
    }
    if (!laid) return;
    const n = Math.max(2, Math.round((x1 - x0) / 0.5));
    for (let i = 0; i < n; i++) {
      for (const s of [-1, 1]) {
        const c: V3 = [x0 + ((i + 0.5) * (x1 - x0)) / n, y + 0.001, zm + s * (z1 - z0) * 0.27];
        this.lathe(c, UP, [[0.001, 0.004], [0.075, 0.004], [0.115, 0.018], [0.112, 0.022], [0.074, 0.009], [0.001, 0.008]], P.white, 18);
        if (this.rnd() > 0.35) this.mug([c[0] + 0.15, y, zm + s * (z1 - z0) * 0.12]);
      }
    }
  }

  mug(c: V3, q: Paint = P.white) {
    this.lathe(c, UP, [[0.001, 0.001], [0.034, 0.001], [0.038, 0.01], [0.038, 0.078], [0.034, 0.078], [0.033, 0.012], [0.001, 0.01]], q, 12);
    this.pipe([[c[0] + 0.036, c[1] + 0.062, c[2]], [c[0] + 0.066, c[1] + 0.058, c[2]], [c[0] + 0.066, c[1] + 0.026, c[2]], [c[0] + 0.036, c[1] + 0.02, c[2]]], 0.0045, q, { segs: 5, bend: 0.014 });
  }

  /** Panca imbottita di finta pelle, con gli stipetti sotto. */
  bench(x0: number, x1: number, floor: number, zi: number, zo: number, h = 0.45, q: Paint = P.leather) {
    this.cabinet(x0, x1, floor, floor + h - 0.09, zi + 0.02, zo, Math.max(1, Math.round((x1 - x0) / 0.62)), 1);
    const n = Math.max(1, Math.round((x1 - x0) / 0.62));
    for (let i = 0; i < n; i++) this.box(x0 + ((x1 - x0) * i) / n + 0.004, floor + h - 0.09, zi, x0 + ((x1 - x0) * (i + 1)) / n - 0.004, floor + h, zo, q, 0.03);
  }

  stool(x: number, floor: number, z: number) {
    this.cyl([x, floor + 0.42, z], [x, floor + 0.46, z], 0.15, 0.15, P.leather, 16);
    this.cyl([x, floor, z], [x, floor + 0.42, z], 0.022, 0.022, P.steel, 8, "");
    this.cyl([x, floor, z], [x, floor + 0.016, z], 0.11, 0.11, P.steelDark, 14);
  }

  ladder(x: number, z: number, y0: number, y1: number, w = 0.36, axis: "x" | "z" = "z") {
    const n = Math.max(2, Math.floor((y1 - y0) / 0.27));
    const at = (a: number, y: number, b = 0): V3 => (axis === "z" ? [x + b, y, z + a] : [x + a, y, z + b]);
    for (const s of [-1, 1]) this.pipe([at((s * w) / 2, y0), at((s * w) / 2, y1)], 0.019, P.steel, { segs: 8 });
    for (let i = 0; i < n; i++) this.cyl(at(-w / 2, y0 + 0.2 + i * 0.27), at(w / 2, y0 + 0.2 + i * 0.27), 0.012, 0.012, P.steel, 6, "");
  }

  /** Bombola: aria compressa grigia, ossigeno con fascia. */
  flask(a: V3, b: V3, r: number, q: Paint = P.grey, band?: Paint) {
    const d = unit(sub(b, a));
    const L = Math.hypot(...sub(b, a));
    this.lathe(a, d, [[0.001, 0], [r * 0.55, r * 0.12], [r * 0.88, r * 0.42], [r, r * 0.9], [r, L - r * 1.1], [r * 0.86, L - r * 0.6], [r * 0.5, L - r * 0.22], [r * 0.2, L - r * 0.1], [r * 0.2, L]], q, 16);
    if (band) this.cyl(add(a, d, L * 0.72), add(a, d, L * 0.8), r * 1.01, r * 1.01, band, 16, "");
    this.valve(add(b, d, 0.02), d, 0.035, P.black, P.brass, 0.07);
    for (const k of [0.24, 0.66]) this.cyl(add(a, d, L * k), add(a, d, L * k + 0.035), r * 1.025, r * 1.025, P.steelDark, 16, "");
  }

  /** Rete con pagnotte appesa al cielo: a inizio missione erano ovunque. */
  breadNet(x: number, y: number, z: number, L = 1.1) {
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.5) / 9 - 0.5;
      const sag = 0.16 * (1 - 4 * u * u);
      for (const k of [-0.09, 0.09]) this.sphere([x + u * L, y - sag + this.rnd() * 0.02, z + k + (this.rnd() - 0.5) * 0.04], 1, P.bread, 8, [0.075, 0.055, 0.085]);
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 5) * Math.PI;
      const pts: V3[] = Array.from({ length: 9 }, (_, i) => {
        const u = i / 8 - 0.5;
        const sag = 0.16 * (1 - 4 * u * u);
        const w = 0.21 * Math.sqrt(Math.max(0.02, 1 - 4 * u * u));
        return [x + u * (L + 0.35), y - sag * 1.1 + 0.05 - Math.sin(a) * 0.12 * (1 - 4 * u * u), z + Math.cos(a) * w];
      });
      this.pipe(pts, 0.0035, P.canvas, { segs: 4, bend: 0 });
    }
    for (const s of [-1, 1]) this.cyl([x + s * (L / 2 + 0.175), y + 0.05, z], [x + s * (L / 2 + 0.24), y + 0.3, z], 0.005, 0.005, P.canvas, 4, "");
  }

  sausages(x0: number, x1: number, y: number, z: number) {
    this.cyl([x0, y, z], [x1, y, z], 0.007, 0.007, P.steel, 5);
    for (let x = x0 + 0.05; x < x1; x += 0.085) {
      const L = 0.24 + this.rnd() * 0.12;
      const l = (this.rnd() - 0.5) * 0.05;
      this.lathe([x, y - 0.03, z + l], [0, -1, 0], [[0.001, 0], [0.018, 0.02], [0.024, 0.05], [0.024, L - 0.04], [0.016, L - 0.012], [0.001, L]], P.sausage, 8);
      this.cyl([x, y, z], [x, y - 0.035, z + l], 0.002, 0.002, P.canvas, 4, "");
    }
  }

  crate(x: number, y: number, z: number, lx: number, ly: number, lz: number) {
    this.box(x - lx / 2, y, z - lz / 2, x + lx / 2, y + ly, z + lz / 2, P.oak, 0.004);
    for (const s of [-1, 1] as const) this.panel([x, y + ly / 2, z + (s * lz) / 2], [0, 0, s], lx * 0.94, ly * 0.9, PANEL.crate);
  }

  /** Vestiario: incerate appese a un piolo. */
  oilskins(x: number, y: number, z: number, n = 3) {
    for (let i = 0; i < n; i++) {
      const cx = x + i * 0.13;
      const q = i % 2 ? P.oilskin : P.leather;
      const ph = this.rnd() * 6;
      this.grid(18, 6, q, (u, v) => {
        const a = u * Math.PI * 2;
        const w = 0.05 + 0.13 * Math.pow(1 - v, 0.6) + 0.02 * Math.sin(a * 4 + ph);
        return { p: [cx + Math.cos(a) * w * 0.45, y - 1.02 * (1 - v), z + Math.sin(a) * w], n: unit([Math.cos(a) * 1.6, 0.15, Math.sin(a)]), uv: [u, v] };
      });
      this.cyl([cx, y - 0.02, z], [cx, y + 0.05, z], 0.006, 0.006, P.brass, 5);
    }
  }

  /** Autorespiratore e salvagente nella loro nicchia. */
  escapeGear(x: number, y: number, z: number, n: V3) {
    const d = unit(n);
    this.at(x, y, z, () => {
      this.sphere([0, 0, 0], 1, P.canvas, 10, [0.13, 0.17, 0.05]);
      this.cyl([-0.04, -0.12, 0.05], [0.06, -0.12, 0.05], 0.028, 0.028, P.steelDark, 8);
      this.pipe([[0.02, 0.12, 0.03], [0.1, 0.2, 0.06], [0.14, 0.05, 0.07], [0.06, -0.05, 0.06]], 0.013, P.rubber, { segs: 6, bend: 0.06 });
    }, { y: Math.atan2(d[0], d[2]) });
  }

  extinguisher(x: number, floor: number, z: number) {
    this.lathe([x, floor, z], UP, [[0.001, 0], [0.07, 0], [0.072, 0.02], [0.072, 0.4], [0.05, 0.46], [0.02, 0.48], [0.02, 0.52], [0.001, 0.52]], P.red, 14);
    this.pipe([[x, floor + 0.5, z], [x + 0.08, floor + 0.52, z], [x + 0.1, floor + 0.3, z]], 0.009, P.rubber, { segs: 6, bend: 0.05 });
  }

  speaker(c: V3, n: V3, r = 0.1) {
    this.box(c[0] - r, c[1] - r, c[2] - r * 0.45, c[0] + r, c[1] + r, c[2] + r * 0.45, P.grey, 0.012);
    this.panel(add(c, unit(n), r * 0.45), n, r * 1.9, r * 1.9, PANEL.speaker);
  }

  /** Telefono a parete nella sua cassetta. */
  phone(c: V3, n: V3) {
    const d = unit(n);
    this.at(c[0], c[1], c[2], () => {
      this.box(-0.07, -0.11, 0, 0.07, 0.11, 0.07, P.black, 0.012);
      this.cyl([-0.05, 0.13, 0.05], [0.05, 0.13, 0.05], 0.016, 0.016, P.black, 8);
      for (const s of [-1, 1]) this.cyl([s * 0.06, 0.13, 0.05], [s * 0.06, 0.13, 0.09], 0.024, 0.03, P.black, 10);
      this.pipe([[0, -0.11, 0.03], [0.02, -0.22, 0.05], [0.07, -0.12, 0.06], [0.06, 0.1, 0.06]], 0.006, P.rubber, { segs: 5, bend: 0.05 });
    }, { y: Math.atan2(d[0], d[2]) });
  }
}

export { DIAL, PANEL };
