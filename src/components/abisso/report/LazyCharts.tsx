import { lazy, Suspense, type ComponentType } from "react";

type Charts = typeof import("@/components/abisso/report/Charts");

/** Un grafico che arriva quando si apre la sua sezione, in un riquadro già della misura giusta. */
function later<P extends object>(pick: (m: Charts) => ComponentType<P>, height: number) {
  const Chart = lazy(async () => ({
    default: pick(await import("@/components/abisso/report/Charts")),
  })) as unknown as ComponentType<P>;
  return function LazyChart(props: P) {
    return (
      <div style={{ height }}>
        <Suspense fallback={null}>
          <Chart {...props} />
        </Suspense>
      </div>
    );
  };
}

export const ColeChart = later((m) => m.ColeChart, 180);
export const EffectChart = later((m) => m.EffectChart, 160);
export const FloodChart = later((m) => m.FloodChart, 150);
export const DepthChart = later((m) => m.DepthChart, 230);
export const ShockChart = later((m) => m.ShockChart, 150);
