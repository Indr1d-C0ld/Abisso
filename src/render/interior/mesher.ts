/**
 * Generatore di geometria degli interni: tutto finisce in una mesh sola per locale, con i
 * colori, il materiale e il lato nei vertici. Non dipende da three, così si prova in Node.
 *
 * Riferimento del battello: x verso prora, y in alto, z verso dritta, metri, asse del corpo
 * resistente in y = z = 0. Il verso dei triangoli segue la normale data: le funzioni non
 * devono preoccuparsene, neanche con le trasformazioni speculari.
 */

export type V3 = readonly [number, number, number];

/** Che cosa è una superficie: lo shader (interiorMaterial.ts) ne ricava grana, lucido e metallo. */
export const MAT = {
  paint: 0,
  steel: 1,
  brass: 2,
  wood: 3,
  lino: 4,
  checker: 5,
  check: 6,
  leather: 7,
  atlas: 8,
  lamp: 9,
  rubber: 10,
  tile: 11,
  glass: 12,
  machine: 13,
  wool: 14,
  shell: 15,
  cut: 16,
  copper: 17,
  cardboard: 18,
  /** Tramezzo di legno: come `shell`, si taglia sul piano di mezzeria. */
  woodShell: 19,
  /** Lembi di lamiera attorno a uno squarcio. */
  petal: 20,
} as const;

export type Paint = { c: number; m: number };

/** Colore "#rrggbb" e materiale. */
export function paint(hex: string, m: number = MAT.paint): Paint {
  return { c: parseInt(hex.slice(1), 16), m };
}

type M34 = [number, number, number, number, number, number, number, number, number, number, number, number];

const ID: M34 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

function mul(a: M34, b: M34): M34 {
  const o = new Array(12) as unknown as M34;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0);
    }
  }
  return o;
}

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Due versori perpendicolari ad `n`. */
function basis(n: V3): [V3, V3] {
  const h: V3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = unit(cross(h, n));
  return [u, cross(n, u)];
}

export type Geometry = {
  position: Float32Array;
  normal: Int8Array;
  color: Uint8Array;
  uv: Float32Array;
  /** x materiale, y lato (0 sinistra, 1 centro, 2 dritta), z canale dello strumento, w gruppo di luce. */
  mat: Uint8Array;
  index: Uint32Array;
};

export class Mesher {
  private pos = new Float32Array(1 << 16);
  private nor = new Int8Array(1 << 16);
  private col = new Uint8Array(1 << 16);
  private tex = new Float32Array(1 << 15);
  private mt = new Uint8Array(1 << 16);
  private idx = new Uint32Array(1 << 16);
  private nv = 0;
  private ni = 0;
  private t: M34 = ID;
  private stack: M34[] = [];
  /** Lato a cui appartiene ciò che si disegna: nello spaccato il lato di chi guarda si toglie. */
  side: -1 | 0 | 1 = 0;
  channel = 0;
  group = 0;

  get vertices() {
    return this.nv;
  }
  get triangles() {
    return this.ni / 3;
  }

  /** Punto dal riferimento corrente a quello del battello. */
  world(p: V3): V3 {
    const t = this.t;
    return [t[0] * p[0] + t[1] * p[1] + t[2] * p[2] + t[3], t[4] * p[0] + t[5] * p[1] + t[6] * p[2] + t[7], t[8] * p[0] + t[9] * p[1] + t[10] * p[2] + t[11]];
  }

  /** Vero se la trasformazione corrente è uno specchio: le scritte vanno rigirate. */
  private mirrored() {
    const t = this.t;
    return t[0] * (t[5] * t[10] - t[6] * t[9]) - t[1] * (t[4] * t[10] - t[6] * t[8]) + t[2] * (t[4] * t[9] - t[5] * t[8]) < 0;
  }

  private grow(v: number, i: number) {
    while ((this.nv + v) * 4 > this.nor.length) {
      const up = <T extends Float32Array | Int8Array | Uint8Array>(a: T): T => {
        const b = new (a.constructor as new (n: number) => T)(a.length * 2);
        b.set(a as never);
        return b;
      };
      this.pos = up(this.pos);
      this.nor = up(this.nor);
      this.col = up(this.col);
      this.tex = up(this.tex);
      this.mt = up(this.mt);
    }
    while (this.ni + i > this.idx.length) {
      const b = new Uint32Array(this.idx.length * 2);
      b.set(this.idx);
      this.idx = b;
    }
  }

  /** Esegue `f` con l'origine in (x, y, z), ruotata attorno a y, poi z, poi x (radianti). */
  at(x: number, y: number, z: number, f: () => void, rot: { x?: number; y?: number; z?: number } = {}, scale: V3 = [1, 1, 1]) {
    this.stack.push(this.t);
    let m = mul(this.t, [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]);
    if (rot.y) {
      const c = Math.cos(rot.y), s = Math.sin(rot.y);
      m = mul(m, [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]);
    }
    if (rot.z) {
      const c = Math.cos(rot.z), s = Math.sin(rot.z);
      m = mul(m, [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]);
    }
    if (rot.x) {
      const c = Math.cos(rot.x), s = Math.sin(rot.x);
      m = mul(m, [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]);
    }
    if (scale[0] !== 1 || scale[1] !== 1 || scale[2] !== 1) m = mul(m, [scale[0], 0, 0, 0, 0, scale[1], 0, 0, 0, 0, scale[2], 0]);
    this.t = m;
    f();
    this.t = this.stack.pop()!;
  }

  /** Disegna sul fianco: s = +1 dritta, −1 sinistra. Dentro, z positivo va verso la murata. */
  on(s: 1 | -1, f: () => void) {
    const was = this.side;
    this.side = s;
    if (s > 0) f();
    else this.at(0, 0, 0, f, {}, [1, 1, -1]);
    this.side = was;
  }

  both(f: (s: 1 | -1) => void) {
    this.on(-1, () => f(-1));
    this.on(1, () => f(1));
  }

  /** Come centro: resta visibile nello spaccato da qualunque lato. */
  centre(f: () => void) {
    const was = this.side;
    this.side = 0;
    f();
    this.side = was;
  }

  vertex(p: V3, n: V3, q: Paint, u = 0, v = 0) {
    this.grow(1, 0);
    const t = this.t;
    const i = this.nv++;
    this.pos[i * 3] = t[0] * p[0] + t[1] * p[1] + t[2] * p[2] + t[3];
    this.pos[i * 3 + 1] = t[4] * p[0] + t[5] * p[1] + t[6] * p[2] + t[7];
    this.pos[i * 3 + 2] = t[8] * p[0] + t[9] * p[1] + t[10] * p[2] + t[11];
    // Le trasformazioni sono rotazioni, specchi e scale modeste: la normale si porta con la stessa matrice.
    let a = t[0] * n[0] + t[1] * n[1] + t[2] * n[2];
    let b = t[4] * n[0] + t[5] * n[1] + t[6] * n[2];
    let c = t[8] * n[0] + t[9] * n[1] + t[10] * n[2];
    const l = Math.hypot(a, b, c) || 1;
    a /= l;
    b /= l;
    c /= l;
    this.nor[i * 4] = Math.round(a * 127);
    this.nor[i * 4 + 1] = Math.round(b * 127);
    this.nor[i * 4 + 2] = Math.round(c * 127);
    this.col[i * 4] = q.c >> 16;
    this.col[i * 4 + 1] = (q.c >> 8) & 255;
    this.col[i * 4 + 2] = q.c & 255;
    this.col[i * 4 + 3] = 255;
    this.tex[i * 2] = u;
    this.tex[i * 2 + 1] = v;
    this.mt[i * 4] = q.m;
    this.mt[i * 4 + 1] = this.side + 1;
    this.mt[i * 4 + 2] = this.channel;
    this.mt[i * 4 + 3] = this.group;
    return i;
  }

  /** Triangolo fra vertici già scritti: il verso si sceglie sulle normali. */
  tri(a: number, b: number, c: number) {
    const P = this.pos;
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az;
    const vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-16) return;
    const N = this.nor;
    const s = nx * (N[a * 4] + N[b * 4] + N[c * 4]) + ny * (N[a * 4 + 1] + N[b * 4 + 1] + N[c * 4 + 1]) + nz * (N[a * 4 + 2] + N[b * 4 + 2] + N[c * 4 + 2]);
    this.grow(0, 3);
    this.idx[this.ni++] = a;
    this.idx[this.ni++] = s >= 0 ? b : c;
    this.idx[this.ni++] = s >= 0 ? c : b;
  }

  /** Griglia di (nu+1)×(nv+1) punti; `f` restituisce punto, normale e uv. */
  grid(nu: number, nv: number, q: Paint | ((i: number, j: number) => Paint), f: (u: number, v: number) => { p: V3; n: V3; uv?: [number, number] }) {
    const base = this.nv;
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const g = f(i / nu, j / nv);
        this.vertex(g.p, g.n, typeof q === "function" ? q(i, j) : q, g.uv?.[0] ?? i / nu, g.uv?.[1] ?? j / nv);
      }
    }
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = base + i * (nv + 1) + j;
        const b = a + nv + 1;
        this.tri(a, b, a + 1);
        this.tri(a + 1, b, b + 1);
      }
    }
  }

  quad(a: V3, b: V3, c: V3, d: V3, q: Paint, uv: [number, number, number, number] = [0, 0, 1, 1], n?: V3) {
    const m = n ?? unit(cross(sub(b, a), sub(d, a)));
    const i = this.vertex(a, m, q, uv[0], uv[1]);
    this.vertex(b, m, q, uv[2], uv[1]);
    this.vertex(c, m, q, uv[2], uv[3]);
    this.vertex(d, m, q, uv[0], uv[3]);
    this.tri(i, i + 1, i + 2);
    this.tri(i, i + 2, i + 3);
  }

  /**
   * Cassa fra due angoli, con gli spigoli smussati se `e` > 0. Le uv sono in metri, con u lungo
   * il lato maggiore della faccia: la venatura del legno segue il pezzo.
   */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, q: Paint, e = 0, skip = "") {
    const lo: V3 = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi: V3 = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const size = sub(hi, lo);
    const b = Math.min(e, size[0] * 0.45, size[1] * 0.45, size[2] * 0.45);
    const names = ["x", "y", "z"];
    for (let a = 0; a < 3; a++) {
      const i = (a + 1) % 3;
      const j = (a + 2) % 3;
      for (const s of [0, 1]) {
        if (skip.includes((s ? "+" : "-") + names[a])) continue;
        const n: [number, number, number] = [0, 0, 0];
        n[a] = s ? 1 : -1;
        const corner = (u: number, v: number): V3 => {
          const p: [number, number, number] = [0, 0, 0];
          p[a] = s ? hi[a] : lo[a];
          p[i] = u ? hi[i] - b : lo[i] + b;
          p[j] = v ? hi[j] - b : lo[j] + b;
          return p;
        };
        const long = size[i] >= size[j];
        const w = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
        const at = this.nv;
        for (const p of w) this.vertex(p, n, q, long ? p[i] : p[j], long ? p[j] : p[i]);
        this.tri(at, at + 1, at + 2);
        this.tri(at, at + 2, at + 3);
      }
    }
    if (b <= 0 || skip) return;
    // Smussi: dodici spigoli e otto vertici, con normali medie, così la luce scivola sull'angolo.
    for (let a = 0; a < 3; a++) {
      const i = (a + 1) % 3;
      const j = (a + 2) % 3;
      for (const su of [0, 1]) {
        for (const sv of [0, 1]) {
          const mk = (end: number, face: number): [V3, V3] => {
            const p: [number, number, number] = [0, 0, 0];
            const n: [number, number, number] = [0, 0, 0];
            p[a] = end ? hi[a] - b : lo[a] + b;
            p[i] = su ? hi[i] - (face ? b : 0) : lo[i] + (face ? b : 0);
            p[j] = sv ? hi[j] - (face ? 0 : b) : lo[j] + (face ? 0 : b);
            n[i] = su ? 1 : -1;
            n[j] = sv ? 1 : -1;
            return [p, unit(n)];
          };
          const at = this.nv;
          for (const [end, face] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
            const [p, n] = mk(end, face);
            this.vertex(p, n, q, p[a], face * b);
          }
          this.tri(at, at + 1, at + 2);
          this.tri(at, at + 2, at + 3);
        }
      }
    }
    for (const sx of [0, 1]) for (const sy of [0, 1]) for (const sz of [0, 1]) {
      const S = [sx, sy, sz];
      const n = unit([sx ? 1 : -1, sy ? 1 : -1, sz ? 1 : -1]);
      const at = this.nv;
      for (let a = 0; a < 3; a++) {
        const p: [number, number, number] = [0, 0, 0];
        for (let k = 0; k < 3; k++) p[k] = S[k] ? hi[k] - (k === a ? 0 : b) : lo[k] + (k === a ? 0 : b);
        this.vertex(p, n, q);
      }
      this.tri(at, at + 1, at + 2);
    }
  }

  /** Cilindro o tronco di cono fra due punti. */
  cyl(a: V3, b: V3, r0: number, r1: number, q: Paint, segs = 12, caps = "ab") {
    const d = unit(sub(b, a));
    const [u, v] = basis(d);
    const L = len(sub(b, a));
    const slope = (r0 - r1) / (L || 1);
    const base = this.nv;
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      const e: V3 = add([u[0] * Math.cos(th), u[1] * Math.cos(th), u[2] * Math.cos(th)], v, Math.sin(th));
      const n = unit(add(e, d, slope));
      const arc = (i / segs) * Math.PI * 2 * Math.max(r0, r1);
      this.vertex(add(a, e, r0), n, q, 0, arc);
      this.vertex(add(b, e, r1), n, q, L, arc);
    }
    for (let i = 0; i < segs; i++) {
      const k = base + i * 2;
      this.tri(k, k + 1, k + 2);
      this.tri(k + 2, k + 1, k + 3);
    }
    if (caps.includes("a") && r0 > 1e-4) this.disc(a, [-d[0], -d[1], -d[2]], r0, q, segs);
    if (caps.includes("b") && r1 > 1e-4) this.disc(b, d, r1, q, segs);
  }

  /** Disco; con `cell` (colonna, riga) la faccia prende quella casella dell'atlante, dritta nel verso `up`. */
  disc(c: V3, n: V3, r: number, q: Paint, segs = 14, cell?: [number, number], up: V3 = [0, 1, 0]) {
    const w = unit(n);
    let [u, v] = basis(w);
    if (cell) {
      v = unit(sub(up, [w[0] * dot(up, w), w[1] * dot(up, w), w[2] * dot(up, w)]));
      u = cross(v, w);
    }
    const m = this.mirrored() ? -1 : 1;
    const uv = (x: number, y: number): [number, number] => (cell ? [(cell[0] + 0.5 + m * x * 0.49) / ATLAS_N, 1 - (cell[1] + 0.5 - y * 0.49) / ATLAS_N] : [x * r, y * r]);
    const base = this.vertex(c, w, q, ...uv(0, 0));
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      const x = Math.cos(th), y = Math.sin(th);
      this.vertex(add(add(c, u, x * r), v, y * r), w, q, ...uv(x, y));
    }
    for (let i = 1; i <= segs; i++) this.tri(base, base + i, base + i + 1);
  }

  /** Rettangolo con una casella (o parte) dell'atlante: centro, normale, alto, larghezza e altezza. */
  plate(c: V3, n: V3, w: number, h: number, q: Paint, cell: [number, number, number, number], up: V3 = [0, 1, 0]) {
    const d = unit(n);
    const v = unit(sub(up, [d[0] * dot(up, d), d[1] * dot(up, d), d[2] * dot(up, d)]));
    const u = cross(v, d);
    const at = (x: number, y: number): V3 => add(add(c, u, (x * w) / 2), v, (y * h) / 2);
    const [xa, y0, xb, y1] = cell;
    const [x0, x1] = this.mirrored() ? [xb, xa] : [xa, xb];
    this.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), q, [x0 / ATLAS_N, 1 - y1 / ATLAS_N, x1 / ATLAS_N, 1 - y0 / ATLAS_N], d);
  }

  /** Solido di rotazione: profilo di coppie [raggio, quota lungo l'asse]. */
  lathe(o: V3, axis: V3, profile: readonly (readonly [number, number])[], q: Paint, segs = 16) {
    const d = unit(axis);
    const [u, v] = basis(d);
    for (let k = 0; k + 1 < profile.length; k++) {
      const [r0, h0] = profile[k];
      const [r1, h1] = profile[k + 1];
      const L = Math.hypot(r1 - r0, h1 - h0) || 1;
      const nr = (h1 - h0) / L;
      const nd = -(r1 - r0) / L;
      const base = this.nv;
      for (let i = 0; i <= segs; i++) {
        const th = (i / segs) * Math.PI * 2;
        const e: V3 = add([u[0] * Math.cos(th), u[1] * Math.cos(th), u[2] * Math.cos(th)], v, Math.sin(th));
        const n: V3 = add([e[0] * nr, e[1] * nr, e[2] * nr], d, nd);
        this.vertex(add(add(o, e, r0), d, h0), n, q, h0, th * Math.max(r0, r1));
        this.vertex(add(add(o, e, r1), d, h1), n, q, h1, th * Math.max(r0, r1));
      }
      for (let i = 0; i < segs; i++) {
        const j = base + i * 2;
        this.tri(j, j + 1, j + 2);
        this.tri(j + 2, j + 1, j + 3);
      }
    }
  }

  torus(c: V3, axis: V3, R: number, r: number, q: Paint, segs = 24, ring = 6, arc = Math.PI * 2) {
    const d = unit(axis);
    const [u, v] = basis(d);
    this.grid(segs, ring, q, (i, j) => {
      const th = i * arc;
      const ph = j * Math.PI * 2;
      const e: V3 = add([u[0] * Math.cos(th), u[1] * Math.cos(th), u[2] * Math.cos(th)], v, Math.sin(th));
      const n: V3 = add([e[0] * Math.cos(ph), e[1] * Math.cos(ph), e[2] * Math.cos(ph)], d, Math.sin(ph));
      return { p: add(add(c, e, R), n, r), n };
    });
  }

  sphere(c: V3, r: number, q: Paint, segs = 12, k: V3 = [1, 1, 1]) {
    this.grid(segs, segs >> 1, q, (i, j) => {
      const th = i * Math.PI * 2;
      const ph = (j - 0.5) * Math.PI;
      const e: V3 = [Math.cos(ph) * Math.cos(th), Math.sin(ph), Math.cos(ph) * Math.sin(th)];
      return { p: [c[0] + e[0] * r * k[0], c[1] + e[1] * r * k[1], c[2] + e[2] * r * k[2]], n: unit([e[0] / k[0], e[1] / k[1], e[2] / k[2]]) };
    });
  }

  /** Tubo lungo una spezzata, con gli angoli raccordati ad arco di raggio `bend`. */
  pipe(points: readonly V3[], r: number, q: Paint, opt: { bend?: number; segs?: number; caps?: boolean } = {}) {
    const segs = opt.segs ?? (r > 0.06 ? 12 : r > 0.025 ? 8 : 6);
    const bend = opt.bend ?? r * 2.5;
    const path: V3[] = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (i === 0 || i === points.length - 1) {
        path.push(p);
        continue;
      }
      const a = sub(points[i - 1], p);
      const b = sub(points[i + 1], p);
      const la = len(a), lb = len(b);
      const ua = unit(a), ub = unit(b);
      const cos = dot(ua, ub);
      if (cos < -0.999) continue;
      const half = Math.acos(Math.max(-1, Math.min(1, cos))) / 2;
      const cutLen = Math.min(bend / Math.tan(half), la * 0.48, lb * 0.48);
      const p0 = add(p, ua, cutLen);
      const p1 = add(p, ub, cutLen);
      const n = r > 0.02 ? 5 : 3;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const s = 1 - t;
        path.push([
          s * s * p0[0] + 2 * s * t * p[0] + t * t * p1[0],
          s * s * p0[1] + 2 * s * t * p[1] + t * t * p1[1],
          s * s * p0[2] + 2 * s * t * p[2] + t * t * p1[2],
        ]);
      }
    }
    if (path.length < 2) return;
    // Terna trasportata lungo il percorso: niente torsioni.
    let dir = unit(sub(path[1], path[0]));
    let [u] = basis(dir);
    const base = this.nv;
    let s = 0;
    for (let i = 0; i < path.length; i++) {
      const prev = i > 0 ? unit(sub(path[i], path[i - 1])) : dir;
      const next = i + 1 < path.length ? unit(sub(path[i + 1], path[i])) : prev;
      dir = unit(add(prev, next));
      u = unit(sub(u, [dir[0] * dot(u, dir), dir[1] * dot(u, dir), dir[2] * dot(u, dir)]));
      const v = cross(dir, u);
      if (i > 0) s += len(sub(path[i], path[i - 1]));
      for (let k = 0; k <= segs; k++) {
        const th = (k / segs) * Math.PI * 2;
        const e: V3 = add([u[0] * Math.cos(th), u[1] * Math.cos(th), u[2] * Math.cos(th)], v, Math.sin(th));
        this.vertex(add(path[i], e, r), e, q, s, th * r);
      }
    }
    const row = segs + 1;
    for (let i = 0; i + 1 < path.length; i++) {
      for (let k = 0; k < segs; k++) {
        const a = base + i * row + k;
        this.tri(a, a + row, a + 1);
        this.tri(a + 1, a + row, a + row + 1);
      }
    }
    if (opt.caps) {
      this.disc(path[0], sub(path[0], path[1]), r, q, segs);
      this.disc(path[path.length - 1], sub(path[path.length - 1], path[path.length - 2]), r, q, segs);
    }
  }

  build(): Geometry {
    return {
      position: this.pos.slice(0, this.nv * 3),
      normal: this.nor.slice(0, this.nv * 4),
      color: this.col.slice(0, this.nv * 4),
      uv: this.tex.slice(0, this.nv * 2),
      mat: this.mt.slice(0, this.nv * 4),
      index: this.idx.slice(0, this.ni),
    };
  }
}

/** L'atlante è una griglia di caselle quadrate (atlas.ts). */
export const ATLAS_N = 8;

/** Numeri ripetibili: lo stesso battello ha sempre gli stessi arredi. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
