import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ReactElement } from "react";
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
        <Line {...LINE} dataKey="s" name="Effetto" stroke="#8c7040" />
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
        <Line {...LINE} dataKey="free" name="Sfogo" stroke="#b5523a" />
        <Line {...LINE} dataKey="trapped" name="Aria intrappolata" stroke="#8c7040" />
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
        <Tooltip formatter={(v) => `${n(Number(v), 2)} MPa`} labelFormatter={(v) => `${n(Number(v), 2)} ms dopo l’arrivo`} />
        <Line {...LINE} dataKey="p" name="Coda" stroke="#b5523a" />
      </LineChart>
    </Frame>
  );
}
