import type { SimInput } from "@/data/types";
import { startOdds, type Odds } from "@/sim/odds";

/** Il Monte Carlo gira fuori dal filo della pagina: la scena 3D non perde fotogrammi. */
const port = self as unknown as { onmessage: (e: MessageEvent<{ input: SimInput; evasive: boolean }>) => void; postMessage: (o: Odds) => void };

port.onmessage = ({ data }) => {
  const run = startOdds(data.input, data.evasive);
  while (!run.step(150)) port.postMessage(run.odds);
  port.postMessage(run.odds);
};
