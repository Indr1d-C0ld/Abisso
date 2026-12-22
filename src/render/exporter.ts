import { setVisualTime } from "@/render/clock";
import { usePlayer } from "@/render/player";
import { writeWebm, type WebmFrame } from "@/render/webm";

/**
 * Esportazione della vista (Fase 5): immagine PNG e video WebM della ricostruzione.
 * Compone tutte le tele della vista (una, o due nel confronto) in una sola immagine con
 * una didascalia in basso; tutto avviene nel browser, niente viene inviato altrove.
 */

const STRIP = 34;

function canvases() {
  return Array.from(document.querySelectorAll<HTMLCanvasElement>(".viewport canvas"));
}

/** Misura della composizione a scala 1: tele affiancate più la striscia della didascalia. */
function layout(sources: HTMLCanvasElement[]) {
  const h = Math.max(...sources.map((c) => c.height));
  const w = sources.reduce((s, c) => s + c.width, 0);
  const strip = Math.round(STRIP * Math.max(1, h / 720));
  return { w, h, strip };
}

/** Disegna tele e didascalie in `g`, a scala `k` rispetto a `layout`. */
function compose(g: CanvasRenderingContext2D, sources: HTMLCanvasElement[], captions: string[], k = 1) {
  const { h, strip } = layout(sources);
  const u = Math.max(1, h / 720);
  g.setTransform(k, 0, 0, k, 0, 0);
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#14181a";
  g.fillRect(0, h, g.canvas.width / k, strip + 2);
  g.font = `${Math.round(14 * u)}px "Barlow", system-ui, sans-serif`;
  g.textBaseline = "middle";
  let x = 0;
  sources.forEach((c, i) => {
    g.drawImage(c, x, 0);
    g.fillStyle = "#e7dcc6";
    g.fillText(captions[i] ?? "", x + 12 * u, h + strip / 2, c.width - 24 * u);
    x += c.width;
  });
}

function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function stamp() {
  const d = new Date();
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/** Salva la vista corrente come PNG. Restituisce false se non c'è nulla da salvare. */
export async function exportImage(captions: string[]) {
  const src = canvases();
  if (!src.length) return false;
  const out = document.createElement("canvas");
  // Un fotogramma di attesa: la tela WebGL è appena stata disegnata.
  await new Promise((r) => requestAnimationFrame(r));
  const { w, h, strip } = layout(src);
  out.width = w;
  out.height = h + strip;
  compose(out.getContext("2d")!, src, captions);
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, "image/png"));
  if (!blob) return false;
  download(blob, `abisso-${stamp()}.png`);
  return true;
}

export function canRecord() {
  return typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined";
}

export const VIDEO_FPS = 30;
/** Lato lungo massimo del video: oltre, la codifica via software rallenta senza guadagno. */
const VIDEO_MAX = 1920;

let stopping = false;
let busy = false;

/** Ferma l'esportazione in corso: si salva quello che c'è già. */
export function stopRecording() {
  stopping = true;
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** Primo codec accettato dal browser alla misura richiesta. */
async function pickCodec(width: number, height: number) {
  for (const [codec, id] of [
    ["vp09.00.41.08", "V_VP9"],
    ["vp8", "V_VP8"],
  ] as const) {
    const config: VideoEncoderConfig = { codec, width, height, framerate: VIDEO_FPS, bitrate: 10_000_000, latencyMode: "realtime" };
    try {
      if ((await VideoEncoder.isConfigSupported(config)).supported) return { config, id };
    } catch {
      /* si prova il successivo */
    }
  }
  return null;
}

/**
 * Esporta la ricostruzione dall'inizio alla fine come WebM a 30 fotogrammi al secondo.
 * Non registra lo schermo: porta l'orologio a ogni trentesimo di secondo, aspetta il disegno
 * e codifica. Il video è fluido anche se il PC non regge il tempo reale. `captions` viene
 * richiamata a ogni fotogramma, `progress` riceve 0–1.
 */
export async function recordSequence(captions: () => string[], progress: (p: number) => void = () => {}): Promise<boolean> {
  const first = canvases();
  if (!first.length || !canRecord() || busy) return false;
  busy = true;
  stopping = false;
  const before = usePlayer.getState();
  const out = document.createElement("canvas");
  try {
    const size = layout(first);
    // Misure pari: i codec lavorano su blocchi, e chi converte in H.264 le pretende.
    const k = Math.min(1, VIDEO_MAX / Math.max(size.w, size.h + size.strip));
    out.width = Math.floor((size.w * k) / 2) * 2;
    out.height = Math.floor(((size.h + size.strip) * k) / 2) * 2;
    // In memoria, non sulla GPU: ogni fotogramma si rilegge una volta sola.
    const g = out.getContext("2d", { willReadFrequently: true })!;
    const picked = await pickCodec(out.width, out.height);
    if (!picked) return false;
    const frames: WebmFrame[] = [];
    let failed: Error | null = null;
    const encoder = new VideoEncoder({
      output: (chunk) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        frames.push({ data, tMs: chunk.timestamp / 1000, key: chunk.type === "key" });
      },
      error: (e) => {
        failed = e;
      },
    });
    encoder.configure(picked.config);
    const { duration } = before;
    // Mezzo secondo di coda sull'ultimo fotogramma.
    const total = Math.ceil((duration + 0.5) * VIDEO_FPS);
    for (let i = 0; i < total && !stopping && !failed; i++) {
      const t = i / VIDEO_FPS;
      setVisualTime(t);
      usePlayer.setState({ t: Math.min(t, duration), playing: false });
      // Il ciclo di disegno è già in coda per il prossimo fotogramma e gira prima di questo;
      // il primo giro in più lascia assestare camera e risorse.
      await frame();
      if (i === 0) await frame();
      compose(g, canvases(), captions(), k);
      const vf = new VideoFrame(out, { timestamp: Math.round(t * 1e6), duration: Math.round(1e6 / VIDEO_FPS) });
      encoder.encode(vf, { keyFrame: i % (VIDEO_FPS * 2) === 0 });
      vf.close();
      while (encoder.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4));
      if (i % 5 === 0) progress(i / total);
    }
    if (failed) return false;
    await encoder.flush();
    encoder.close();
    if (!frames.length) return false;
    const bytes = writeWebm(frames, { width: out.width, height: out.height, fps: VIDEO_FPS, codec: picked.id });
    download(new Blob([bytes], { type: "video/webm" }), `abisso-${stamp()}.webm`);
    return true;
  } catch {
    return false;
  } finally {
    setVisualTime(null);
    usePlayer.setState({ t: before.t, playing: false });
    busy = false;
  }
}
