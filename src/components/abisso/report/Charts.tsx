import { L } from "@/i18n/lang";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ReactElement } from "react";
import { hydroAt, type HydroTrack } from "@/sim/hydrostatics";
import { n, type FloodReport, type initialShock, type SimResult } from "@/sim/model";

/** I grafici del rapporto. Caricati a richiesta (LazyCharts.tsx): recharts pesa 100 KB. */
const AXIS = { stroke: "#1c1914", tick: { fill: "#1c1914", fontSize: 11 } };
const LINE = { type: "monotone", dot: false, strokeWidth: 2 } as const;

function Frame({ children }: { children: ReactElement }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      {children}
    </ResponsiveContainer>
  );
}

export function ColeChart({ result }: { result: SimResult }) {
  return (
    <Frame>
      <LineChart data={result.coleSeries}>
        <XAxis dataKey="r" {...AXIS} unit=" m" />
        <YAxis {...AXIS} unit=" MPa" width={56} />
        <Tooltip />
        <Line {...LINE} dataKey="p" name="Cole" stroke="#b5523a" />
        {result.markerR != null && <ReferenceLine x={Math.round(result.markerR)} stroke="#8c7040" />}
      </LineChart>
    </Frame>
  );
}

export function EffectChart({ result }: { result: SimResult }) {
  return (
    <Frame>
      <LineChart data={result.effectSeries}>
        <XAxis dataKey="r" {...AXIS} unit=" m" />
        <YAxis {...AXIS} domain={[0, 1]} width={32} />
        <Tooltip />
        <Line {...LINE} dataKey="s" name={L("Effetto", "Effect")} stroke="#8c7040" />
        <ReferenceLine x={Math.round(result.rSplitBeam)} stroke="#b5523a" />
      </LineChart>
    </Frame>
  );
}

export function FloodChart({ series }: { series: FloodReport["series"] }) {
  return (
    <Frame>
      <LineChart data={series}>
        <XAxis dataKey="t" {...AXIS} unit=" min" tickFormatter={(v: number) => n(v, 1)} />
        <YAxis {...AXIS} domain={[0, 1]} width={36} tickFormatter={(v: number) => n(v, 1)} />
        <Tooltip formatter={(v) => n(Number(v), 2)} labelFormatter={(v) => `${n(Number(v), 1)} min`} />
        <Line {...LINE} dataKey="free" name={L("Sfogo", "Vented")} stroke="#b5523a" />
        <Line {...LINE} dataKey="trapped" name={L("Aria intrappolata", "Trapped air")} stroke="#8c7040" />
      </LineChart>
    </Frame>
  );
}

/**
 * Tinte verificate sul fondo carta anche per chi confonde i colori. Il blu è sempre l'equipaggio
 * al lavoro, il rosso chi soffia soltanto; il tratteggio è l'alternativa al caso corrente.
 */
const tint = (h: HydroTrack) => (h.crew.pumps || h.crew.drive ? "#1668a8" : "#b5523a");

/** Tacche tonde da zero a `max`, al più cinque intervalli. */
function ticksTo(max: number) {
  const p = 10 ** Math.floor(Math.log10(max / 5));
  const step = [1, 2, 5, 10].map((k) => k * p).find((s) => max / s <= 5) ?? 10 * p;
  return Array.from({ length: Math.floor(max / step + 1e-9) + 1 }, (_, i) => i * step);
}

/** Se uno dei due resta sotto senza che accada altro, basta un tratto attorno all'evento dell'altro. */
function windowOf(a: HydroTrack, b: HydroTrack) {
  const ev = [a, b].map((h) => h.tCollapse ?? h.tSurface);
  const all = Math.max(a.span, b.span);
  const one = ev[0] ?? ev[1];
  return one !== null && ev.includes(null) ? Math.min(all, Math.max(4 * one, 600)) : all;
}

/** Quota nel tempo, con la superficie in alto: questo caso contro l'altra reazione. */
export function DepthChart({ mine, theirs, labels }: { mine: HydroTrack; theirs: HydroTrack; labels: [string, string] }) {
  const end = windowOf(mine, theirs);
  // Emerso, il battello resta in superficie; imploso, la linea finisce.
  const at = (h: HydroTrack, t: number) => (h.tCollapse !== null && t > h.tCollapse ? null : hydroAt(h, h.t0 + t).depth);
  const stops = [mine.tCollapse, theirs.tCollapse, mine.tSurface, theirs.tSurface].filter((t) => t !== null && t <= end) as number[];
  const data = [...Array.from({ length: 161 }, (_, i) => (end * i) / 160), ...stops]
    .sort((a, b) => a - b)
    .map((t) => ({ t: t / 60, a: at(mine, t), b: at(theirs, t) }));
  const deepest = Math.max(...data.flatMap((d) => [d.a ?? 0, d.b ?? 0]));
  const floor = Math.ceil((deepest * 1.08) / 20) * 20;
  return (
    <Frame>
      <LineChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="#1c1914" strokeOpacity={0.12} vertical={false} />
        <XAxis dataKey="t" type="number" domain={[0, end / 60]} ticks={ticksTo(end / 60)} {...AXIS} unit=" min" tickFormatter={(v: number) => n(v, Number.isInteger(v) ? 0 : 1)} />
        <YAxis {...AXIS} reversed domain={[0, floor]} ticks={ticksTo(floor)} allowDataOverflow unit=" m" width={52} />
        <Tooltip formatter={(v) => `${n(Number(v), 0)} m`} labelFormatter={(v) => L(`${n(Number(v), 1)} min dalla falla`, `${n(Number(v), 1)} min after the breach`)} contentStyle={{ color: "#1c1914" }} itemStyle={{ color: "#1c1914" }} />
        <Legend verticalAlign="top" height={44} iconType="plainline" formatter={(v) => <span style={{ color: "#1c1914" }}>{v}</span>} />
        {floor >= mine.collapseM && <ReferenceLine y={mine.collapseM} stroke="#1c1914" strokeOpacity={0.6} label={{ value: L("collasso", "collapse"), position: "insideBottomLeft", fill: "#1c1914", fontSize: 11 }} />}
        <Line {...LINE} type="linear" dataKey="a" name={labels[0]} stroke={tint(mine)} isAnimationActive={false} />
        <Line {...LINE} type="linear" dataKey="b" name={labels[1]} stroke={tint(theirs)} strokeDasharray="6 4" isAnimationActive={false} />
      </LineChart>
    </Frame>
  );
}

export function ShockChart({ profile }: { profile: ReturnType<typeof initialShock>["profile"] }) {
  return (
    <Frame>
      <LineChart data={profile}>
        <XAxis dataKey="t" {...AXIS} unit=" ms" tickFormatter={(v: number) => n(v, 2)} />
        <YAxis {...AXIS} unit=" MPa" width={64} tickFormatter={(v: number) => n(v, 0)} />
        <Tooltip formatter={(v) => `${n(Number(v), 2)} MPa`} labelFormatter={(v) => L(`${n(Number(v), 2)} ms dopo l’arrivo`, `${n(Number(v), 2)} ms after arrival`)} />
        <Line {...LINE} dataKey="p" name={L("Coda", "Decay")} stroke="#b5523a" />
      </LineChart>
    </Frame>
  );
}
