// Comprime la geometria dei GLB (EXT_meshopt_compression) senza toccare nodi, nomi, materiali
// e texture: BoatModel riconosce le parti dal nome e misura le mesh nelle loro unità.
// Posizioni e UV restano in virgola mobile, arrotondate a una griglia; normali e tangenti
// diventano ottaedriche a 12 bit. Alla fine rilegge il risultato e ne misura lo scarto.
//
// Uso: node scripts/comprimi-modelli.mjs [cartella] [file.glb...]   (predefinita: public/models)
// Un file già compresso viene saltato: per rifarlo si parte dall'originale nella storia di git.
import { readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const EXT = "EXT_meshopt_compression";
const POSITION_BITS = 16;
const UV_BITS = 15;
const OCT_BITS = 12;
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);

function parse(file) {
  const b = readFileSync(file);
  const n = b.readUInt32LE(12);
  return { json: JSON.parse(b.subarray(20, 20 + n).toString()), bin: b.subarray(28 + n, 28 + n + b.readUInt32LE(20 + n)), bytes: b.length };
}

/** Copia compatta di un accessor, qualunque sia il passo nel buffer. */
function read({ json, bin }, i) {
  const a = json.accessors[i];
  if (a.sparse || a.bufferView === undefined) throw new Error(`accessor ${i}: forma non prevista`);
  const v = json.bufferViews[a.bufferView];
  const T = TYPES[a.componentType];
  const k = SIZE[a.type];
  const row = k * T.BYTES_PER_ELEMENT;
  const step = v.byteStride ?? row;
  const from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const out = new Uint8Array(a.count * row);
  for (let r = 0; r < a.count; r++) out.set(bin.subarray(from + r * step, from + r * step + row), r * row);
  return { a, k, data: new T(out.buffer) };
}

/** Normali e tangenti: quattro interi a 16 bit normalizzati, col filtro ottaedrico. */
function octahedral({ data, k }, count) {
  const v = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const l = Math.hypot(data[i * k], data[i * k + 1], data[i * k + 2]) || 1;
    for (let c = 0; c < 3; c++) v[i * 4 + c] = data[i * k + c] / l;
    v[i * 4 + 3] = k === 4 ? data[i * k + 3] : 0;
  }
  return MeshoptEncoder.encodeFilterOct(v, count, 8, OCT_BITS);
}

function compress(file) {
  const src = parse(file);
  const { json } = src;
  if (json.extensionsUsed?.includes(EXT)) return null;
  const views = [];
  const chunks = [];
  let packed = 0;
  let plain = 0;
  const push = (bytes) => {
    const at = packed;
    const pad = (4 - (bytes.length % 4)) % 4;
    chunks.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length), Buffer.alloc(pad));
    packed += bytes.length + pad;
    return at;
  };
  const encoded = (bytes, count, stride, mode, filter, target) => {
    const enc = MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, mode);
    const byteOffset = push(enc);
    const at = plain;
    plain += Math.ceil((count * stride) / 4) * 4;
    views.push({
      buffer: 1,
      byteOffset: at,
      byteLength: count * stride,
      ...(mode === "ATTRIBUTES" ? { byteStride: stride } : {}),
      target,
      extensions: { [EXT]: { buffer: 0, byteOffset, byteLength: enc.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } },
    });
    return views.length - 1;
  };

  // Le immagini passano come sono.
  for (const im of json.images ?? []) {
    const v = json.bufferViews[im.bufferView];
    const byteOffset = push(src.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
    views.push({ buffer: 0, byteOffset, byteLength: v.byteLength });
    im.bufferView = views.length - 1;
  }

  const accessors = [];
  // Parti uguali (stessi indici e attributi) si scrivono una volta. Se invece condividono solo i
  // vertici, ognuna tiene quelli che usa: `reorderMesh` scarta gli altri.
  const done = new Map();
  const check = [];
  for (const mesh of json.meshes) {
    for (const prim of mesh.primitives) {
      if (prim.targets || (prim.mode ?? 4) !== 4 || prim.indices === undefined) throw new Error(`${mesh.name}: primitiva non prevista`);
      const key = JSON.stringify([prim.indices, prim.attributes]);
      if (done.has(key)) {
        Object.assign(prim, done.get(key));
        continue;
      }
      const index = Uint32Array.from(read(src, prim.indices).data);
      // Vertici e triangoli riordinati per vicinanza: si comprimono meglio e la scheda video li rilegge meno.
      const [remap, count] = MeshoptEncoder.reorderMesh(index, true, true);
      const attributes = {};
      for (const [name, i] of Object.entries(prim.attributes)) {
        const old = read(src, i);
        const { a, k } = old;
        const data = new old.data.constructor(count * k);
        for (let v = 0; v < a.count; v++) if (remap[v] !== 0xffffffff) for (let c = 0; c < k; c++) data[remap[v] * k + c] = old.data[v * k + c];
        let view;
        let shape = { componentType: a.componentType, type: a.type, ...(a.normalized ? { normalized: true } : {}) };
        if (name === "POSITION" || name.startsWith("TEXCOORD")) {
          if (a.componentType !== 5126) throw new Error(`${mesh.name}: ${name} non in virgola mobile`);
          const bits = name === "POSITION" ? POSITION_BITS : UV_BITS;
          const bytes = MeshoptEncoder.encodeFilterExp(data, count, k * 4, bits, "SharedComponent");
          view = encoded(bytes, count, k * 4, "ATTRIBUTES", "EXPONENTIAL", 34962);
        } else if (name === "NORMAL" || name === "TANGENT") {
          view = encoded(octahedral({ data, k }, count), count, 8, "ATTRIBUTES", "OCTAHEDRAL", 34962);
          shape = { componentType: 5122, type: a.type, normalized: true };
        } else {
          // Colori: interi così come sono; se in virgola mobile bastano 8 bit.
          const wide = a.componentType === 5126 ? Uint8Array.from(data, (x) => Math.round(Math.min(1, Math.max(0, x)) * 255)) : data;
          const four = new wide.constructor(count * 4).fill(wide instanceof Uint16Array ? 65535 : 255);
          for (let v = 0; v < count; v++) for (let c = 0; c < k; c++) four[v * 4 + c] = wide[v * k + c];
          view = encoded(new Uint8Array(four.buffer), count, 4 * four.BYTES_PER_ELEMENT, "ATTRIBUTES", null, 34962);
          shape = { componentType: wide instanceof Uint16Array ? 5123 : 5121, type: a.type, normalized: true };
        }
        attributes[name] = accessors.push({ bufferView: view, count, ...shape, ...(name === "POSITION" ? { min: a.min, max: a.max } : {}) }) - 1;
        check.push({ name, view, data, k, count });
      }
      const short = count < 65535;
      const idx = short ? Uint16Array.from(index) : index;
      const view = encoded(new Uint8Array(idx.buffer), idx.length, short ? 2 : 4, "TRIANGLES", null, 34963);
      prim.indices = accessors.push({ bufferView: view, count: idx.length, componentType: short ? 5123 : 5125, type: "SCALAR" }) - 1;
      prim.attributes = attributes;
      done.set(key, { indices: prim.indices, attributes });
    }
  }

  json.accessors = accessors;
  json.bufferViews = views;
  json.buffers = [{ byteLength: packed }, { byteLength: plain, extensions: { [EXT]: { fallback: true } } }];
  const need = [EXT, "KHR_mesh_quantization"];
  json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), ...need])];
  json.extensionsRequired = [...new Set([...(json.extensionsRequired ?? []), ...need])];
  const bin = Buffer.concat(chunks);

  // Rilettura: scarto massimo di posizione (metri), UV e angolo delle normali.
  const worst = { POSITION: 0, UV: 0, NORMAL: 0 };
  for (const { name, view, data, k, count } of check) {
    if (name.startsWith("COLOR") || name === "TANGENT") continue;
    const e = views[view].extensions[EXT];
    const out = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, bin.subarray(e.byteOffset, e.byteOffset + e.byteLength), e.mode, e.filter);
    if (name === "NORMAL") {
      const q = new Int16Array(out.buffer);
      for (let i = 0; i < count; i++) {
        const [x, y, z] = [0, 1, 2].map((c) => data[i * k + c]);
        const [p, r, s] = [0, 1, 2].map((c) => q[i * 4 + c]);
        const l = Math.hypot(x, y, z);
        if (l > 0.5) worst.NORMAL = Math.max(worst.NORMAL, Math.acos(Math.min(1, (x * p + y * r + z * s) / l / Math.hypot(p, r, s))) * (180 / Math.PI));
      }
    } else {
      const q = new Float32Array(out.buffer);
      const key = name === "POSITION" ? "POSITION" : "UV";
      for (let i = 0; i < data.length; i++) worst[key] = Math.max(worst[key], Math.abs(q[i] - data[i]));
    }
  }
  if (worst.POSITION > 0.002 || worst.UV > 0.002 || worst.NORMAL > 0.5) throw new Error(`${file}: scarto eccessivo ${JSON.stringify(worst)}`);

  const text = Buffer.from(JSON.stringify(json));
  const head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const u32 = (...v) => Buffer.from(Uint32Array.from(v).buffer);
  const glb = Buffer.concat([u32(0x46546c67, 2, 28 + head.length + bin.length, head.length, 0x4e4f534a), head, u32(bin.length, 0x004e4942), bin]);
  writeFileSync(`${file}.tmp`, glb);
  renameSync(`${file}.tmp`, file);
  return { before: src.bytes, after: glb.length, worst };
}

const dir = process.argv[2] ?? "public/models";
const files = process.argv.length > 3 ? process.argv.slice(3) : readdirSync(dir).filter((f) => f.endsWith(".glb"));
const total = [0, 0];
for (const f of files) {
  const r = compress(join(dir, f));
  if (!r) {
    console.log(f.padEnd(22), "già compresso");
    continue;
  }
  total[0] += r.before;
  total[1] += r.after;
  const kb = (x) => `${Math.round(x / 1024)} KB`;
  console.log(f.padEnd(22), `${kb(r.before)} → ${kb(r.after)}`.padEnd(20), `posizioni ${(r.worst.POSITION * 1000).toFixed(2)} mm, UV ${r.worst.UV.toExponential(1)}, normali ${r.worst.NORMAL.toFixed(2)}°`);
}
if (total[0]) console.log(`totale ${(total[0] / 1048576).toFixed(1)} → ${(total[1] / 1048576).toFixed(1)} MB`);
