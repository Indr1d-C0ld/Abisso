import { L } from "@/i18n/lang";
import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { trackDir } from "@/sim/airdrop";
import type { SimResult } from "@/sim/model";
import { stationRadii } from "@/sim/shape";

export function Schematic({ input, result }: { input: SimInput; result: SimResult }) {
  const boat = boatById(input.boatId);
  const w = 640;
  const h = 250;
  const pad = 28;
  const air = weaponById(input.weaponId).kind === "air";
  // Un attacco aereo si gioca nei primi metri: con la quota di collasso in scala non si vedrebbe.
  const depths = [input.axisDepth, input.burstDepth, ...(air ? [] : [boat.collapseM]), ...result.charges.map((c) => c.depthM), 20];
  const maxD = Math.max(...depths) + (air ? 4 : 12);
  const x0 = -boat.loa / 2 - 24;
  const x1 = boat.loa / 2 + 24;
  const X = (x: number) => pad + ((x - x0) / (x1 - x0)) * (w - pad * 2);
  const Y = (d: number) => pad + (d / maxD) * (h - pad * 2);
  const upper: string[] = [];
  const lower: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const s = stationRadii(boat, i / 40);
    upper.push(`${X(s.x).toFixed(1)},${Y(input.axisDepth - s.deck).toFixed(1)}`);
    lower.push(`${X(s.x).toFixed(1)},${Y(input.axisDepth + s.ry).toFixed(1)}`);
  }
  const profile = [...upper, ...lower.reverse()].join(" ");
  // Pianta: stessa scala nei due versi, tutto dentro il foglio.
  const planH = 200;
  const zMax = Math.max(12, ...result.charges.map((c) => Math.abs(c.z))) + (air ? 14 : 5);
  const xMax = Math.max(x1, ...result.charges.map((c) => Math.abs(c.x) + 8));
  const k = Math.min((w / 2 - pad) / xMax, (planH / 2 - 8) / zMax);
  const U = (x: number) => w / 2 + x * k;
  const Z = (z: number) => planH / 2 + z * k;
  const plan: string[] = [];
  for (let i = 0; i <= 36; i++) {
    const s = stationRadii(boat, i / 36);
    plan.push(`${U(s.x).toFixed(1)},${Z(s.rx * 0.92).toFixed(1)}`);
  }
  for (let i = 36; i >= 0; i--) {
    const s = stationRadii(boat, i / 36);
    plan.push(`${U(s.x).toFixed(1)},${Z(-s.rx * 0.92).toFixed(1)}`);
  }
  const first = result.charges[0];
  const last = result.charges[result.charges.length - 1];
  const [ux, uz] = trackDir(input.heading);
  return (
    <div className="paper">
      <h3>{L("Geometria dell’attacco", "Attack geometry")}</h3>
      <p className="note" style={{ color: "inherit" }}>
        {L("Profilo: la profondità cresce verso il basso. La sagoma è l’inviluppo del modello, messa alla quota dell’asse. Pianta: prua a destra, dritta in basso.", "Profile: depth increases downwards. The outline is the model’s envelope, placed at axis depth. Plan: bow to the right, starboard at the bottom.")}
      </p>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={L("Profilo di profondità del battello e delle cariche", "Depth profile of the boat and the charges")}>
        <rect width={w} height={h} fill="#efe6d2" />
        <line x1={pad} y1={Y(0)} x2={w - pad} y2={Y(0)} stroke="#1c1914" strokeWidth="1" />
        <text x={pad} y={Y(0) - 4} fill="#1c1914" fontSize="11">
          {L("superficie", "surface")}
        </text>
        {!air && (
          <>
            <line x1={pad} y1={Y(boat.collapseM)} x2={w - pad} y2={Y(boat.collapseM)} stroke="#b5523a" strokeDasharray="4 3" />
            <text x={pad} y={Y(boat.collapseM) - 4} fill="#b5523a" fontSize="11">
              {L("collasso di calcolo", "calculated collapse")}
            </text>
          </>
        )}
        <polygon points={profile} fill="#1c1914" opacity="0.88" />
        {result.charges.map((c) => (
          <g key={c.id}>
            <circle cx={X(c.x)} cy={Y(c.depthM)} r={c.yield === "full" ? 5 : 3} fill={c.yield === "full" ? "#b5523a" : "#8c7040"} />
          </g>
        ))}
      </svg>
      <svg viewBox={`0 0 ${w} ${planH}`} role="img" aria-label={L("Pianta dello schema", "Plan of the pattern")}>
        <rect width={w} height={planH} fill="#efe6d2" />
        <polygon points={plan.join(" ")} fill="none" stroke="#1c1914" strokeWidth="1.4" />
        {result.charges.map((c) => (
          <circle key={c.id} cx={U(c.x)} cy={Z(c.z)} r={c.yield === "none" ? 3 : 4.5} fill={c.yield === "full" ? "#b5523a" : "#8c7040"} />
        ))}
        {air && first && last && (
          <>
            <line x1={U(first.x) - ux * 34} y1={Z(first.z) - uz * 34} x2={U(last.x) + ux * 34} y2={Z(last.z) + uz * 34} stroke="#1c1914" strokeDasharray="6 4" />
            <polygon points="0,-5 13,0 0,5" fill="#1c1914" transform={`translate(${U(last.x) + ux * 34} ${Z(last.z) + uz * 34}) rotate(${(Math.atan2(uz, ux) * 180) / Math.PI})`} />
            <text x={pad} y={planH - 8} fill="#1c1914" fontSize="11">
              {L("tratteggio: rotta dell’aereo", "dashed: aircraft course")}
            </text>
          </>
        )}
        <text x={w - pad - 70} y="18" fill="#1c1914" fontSize="11">
          {L("prua →", "bow →")}
        </text>
      </svg>
    </div>
  );
}
