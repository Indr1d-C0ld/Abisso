/**
 * Scrittore WebM minimo: una traccia video VP8/VP9, fotogrammi già codificati (WebCodecs).
 * MediaRecorder non scrive la durata né l'indice, e i lettori non riescono a scorrere il
 * file; qui il contenitore si chiude alla fine, con Duration e Cues.
 * Specifica: https://www.matroska.org/technical/elements.html
 */
export type WebmFrame = { data: Uint8Array; tMs: number; key: boolean };

const enc = new TextEncoder();

function idBytes(id: number) {
  const out: number[] = [];
  for (let v = id; v > 0; v = Math.floor(v / 256)) out.unshift(v % 256);
  return out;
}

/** Dimensione EBML su 8 byte: sempre valida, semplice da calcolare. */
function sizeBytes(n: number) {
  const out = new Uint8Array(8);
  let v = n;
  for (let i = 7; i > 0; i--) {
    out[i] = v % 256;
    v = Math.floor(v / 256);
  }
  out[0] = 0x01;
  return out;
}

function uint(n: number) {
  const out: number[] = [];
  let v = n;
  do {
    out.unshift(v % 256);
    v = Math.floor(v / 256);
  } while (v > 0);
  return new Uint8Array(out);
}

function float64(n: number) {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setFloat64(0, n);
  return b;
}

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function el(id: number, body: Uint8Array | Uint8Array[]) {
  const b = Array.isArray(body) ? concat(body) : body;
  return concat([new Uint8Array(idBytes(id)), sizeBytes(b.length), b]);
}

export function writeWebm(frames: WebmFrame[], opt: { width: number; height: number; fps: number; codec: "V_VP8" | "V_VP9" }): Uint8Array<ArrayBuffer> {
  const last = frames[frames.length - 1];
  const duration = last ? last.tMs + 1000 / opt.fps : 0;
  const header = el(0x1a45dfa3, [
    el(0x4286, uint(1)),
    el(0x42f7, uint(1)),
    el(0x42f2, uint(4)),
    el(0x42f3, uint(8)),
    el(0x4282, enc.encode("webm")),
    el(0x4287, uint(4)),
    el(0x4285, uint(2)),
  ]);
  const info = el(0x1549a966, [
    el(0x2ad7b1, uint(1_000_000)), // un tick = 1 ms
    el(0x4489, float64(duration)),
    el(0x4d80, enc.encode("ABISSO")),
    el(0x5741, enc.encode("ABISSO")),
  ]);
  const tracks = el(0x1654ae6b, [
    el(0xae, [
      el(0xd7, uint(1)),
      el(0x73c5, uint(1)),
      el(0x83, uint(1)),
      el(0x9c, uint(0)),
      el(0x86, enc.encode(opt.codec)),
      el(0x23e383, uint(Math.round(1e9 / opt.fps))),
      el(0xe0, [el(0xb0, uint(opt.width)), el(0xba, uint(opt.height))]),
    ]),
  ]);
  // Un gruppo per fotogramma chiave: l'indice punta lì.
  const clusters: { t: number; parts: Uint8Array[] }[] = [];
  for (const f of frames) {
    const t = Math.round(f.tMs);
    if (!clusters.length || f.key || t - clusters[clusters.length - 1].t > 30_000) clusters.push({ t, parts: [el(0xe7, uint(t))] });
    const c = clusters[clusters.length - 1];
    const rel = t - c.t;
    c.parts.push(el(0xa3, [new Uint8Array([0x81, (rel >> 8) & 255, rel & 255, f.key ? 0x80 : 0]), f.data]));
  }
  // SeekHead: dice ai lettori dov'è l'indice, che sta in coda. Le posizioni sono scritte su
  // 8 byte, quindi la sua lunghezza non dipende dal contenuto.
  const pos = (n: number) => sizeBytes(n).map((v, i) => (i === 0 ? 0 : v));
  const seek = (id: number, n: number) => el(0x4dbb, [el(0x53ab, new Uint8Array(idBytes(id))), el(0x53ac, pos(n))]);
  const seekHead = (cuesAt: number) => {
    const len = 12 + 3 * seek(0x1c53bb6b, 0).length;
    return el(0x114d9b74, [seek(0x1549a966, len), seek(0x1654ae6b, len + info.length), seek(0x1c53bb6b, cuesAt)]);
  };
  const body: Uint8Array[] = [seekHead(0), info, tracks];
  let at = body.reduce((n, p) => n + p.length, 0);
  const cues: Uint8Array[] = [];
  for (const c of clusters) {
    cues.push(el(0xbb, [el(0xb3, uint(c.t)), el(0xb7, [el(0xf7, uint(1)), el(0xf1, uint(at))])]));
    const e = el(0x1f43b675, c.parts);
    body.push(e);
    at += e.length;
  }
  body[0] = seekHead(at);
  body.push(el(0x1c53bb6b, cues));
  return concat([header, el(0x18538067, body)]);
}
