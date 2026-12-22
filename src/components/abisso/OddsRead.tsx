import { useEffect, useState } from "react";
import { Segmented } from "@/components/abisso/ui";
import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { weaponById } from "@/data/weapons";
import { isAir, startsAfloat } from "@/sim/airdrop";
import { n, type Outcome, type SimResult } from "@/sim/model";
import { luckOf, perIncident, REGAIN, share, TRIALS, warRecord, type Odds } from "@/sim/odds";
import { stationRadii } from "@/sim/shape";

/** Il calcolo riparte a ogni cambio, dopo una breve pausa: trascinando un cursore conta l'ultimo valore. */
function useOdds(input: SimInput, evasive: boolean) {
  const [odds, setOdds] = useState<Odds | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let worker: Worker | null = null;
    const wait = setTimeout(() => {
      worker = new Worker(new URL("../../sim/odds.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (e: MessageEvent<Odds>) => {
        setFailed(false);
        setOdds(e.data);
        if (e.data.done >= TRIALS) worker?.terminate();
      };
      worker.onerror = () => setFailed(true);
      worker.postMessage({ input, evasive });
    }, 180);
    return () => {
      clearTimeout(wait);
      worker?.terminate();
    };
  }, [input, evasive]);
  return { odds, failed };
}

const pct = (p: number) => (p > 0 && p < 0.001 ? "< 0,1%" : `${n(p * 100, p < 0.1 ? 1 : 0)}%`);

export function OddsRead({ input, result }: { input: SimInput; result: SimResult }) {
  // Finché non si sceglie: di solito il battello manovra, ma se è a galla l'aereo lo vede ancora.
  const [choice, setEvasive] = useState<boolean | null>(null);
  const evasive = choice ?? !(isAir(input) && startsAfloat(input.boatId, input.axisDepth));
  const [group, setGroup] = useState(false);
  const { odds, failed } = useOdds(input, evasive);
  const weapon = weaponById(input.weaponId);
  const contact = weapon.kind === "contact";
  const air = weapon.kind === "air";

  if (result.hydrostatic) return <p>A questa quota il battello cede da solo: la mira non conta più.</p>;
  if (failed) return <p>Il calcolo non è partito: questo browser non esegue processi in secondo piano.</p>;
  if (!odds) return <p className="note">Calcolo in corso…</p>;

  const c = odds.count;
  const lost = share(odds, c.perdita);
  const close = share(odds, odds.close);
  const hurt = share(odds, c.serio + c.grave + c.perdita);
  const war = warRecord(input);
  const miss = Math.hypot(input.missX - result.driftM, input.missZ);
  // Con errori diversi nelle due direzioni non c'è una formula breve: si contano gli attacchi simulati.
  const luck = air ? odds.shots.filter((q) => Math.hypot(q.x, q.z) <= miss).length / Math.max(1, odds.shots.length) : luckOf(odds.aim, miss);
  const regain = REGAIN[input.era][group ? "gruppo" : "sola"];
  const cells = [
    { k: contact ? "Almeno un urto" : "Entro la rottura", v: close, hint: contact ? "Almeno un proietto tocca lo scafo e scoppia" : "Almeno una carica scoppia entro il raggio di rottura" },
    { k: "Perdita probabile", v: lost, hint: "Attacchi che darebbero questo verdetto" },
    { k: "Falle o peggio", v: hurt, hint: "Almeno un locale con vie d'acqua" },
  ];
  return (
    <div className="odds" aria-busy={odds.done < TRIALS}>
      <p>Il verdetto vale per lo scarto scelto con i cursori. In mare lo scarto non si sceglieva: qui lo stesso attacco è ripetuto {n(TRIALS, 0)} volte con gli errori di mira dell’epoca.</p>
      <dl className="tiles">
        {cells.map((x) => (
          <div key={x.k} title={`${x.hint}. Margine del calcolo: ± ${n(x.v.ci * 100, 1)} punti`}>
            <dt>{x.k}</dt>
            <dd>{pct(x.v.p)}</dd>
          </div>
        ))}
      </dl>
      <Segmented
        label={air ? "Il battello allo sgancio" : "Condotta del battello"}
        value={evasive ? "manovra" : "dritto"}
        onChange={(v) => setEvasive(v === "manovra")}
        options={[
          { id: "manovra", label: air ? "Appena immerso" : "Il battello manovra" },
          { id: "dritto", label: air ? "Ancora in vista" : "Tira dritto" },
        ]}
      />
      <Scatter input={input} odds={odds} driftM={result.driftM} />
      <p>
        {air ? (
          <>
            Fra sgancio e scoppio passano {n(odds.aim.blindS, 0)} s. L’errore vero era soprattutto lungo la rotta: metà delle file cade fuori dall’ellisse
            tratteggiata, {n((odds.aim.track?.along ?? 0) * 1.1774, 0)} m avanti e indietro e {n((odds.aim.track?.across ?? 0) * 1.1774, 0)} m ai lati.{" "}
          </>
        ) : (
          <>
        L’ultima posizione nota è vecchia di {n(odds.aim.blindS, 0)} s quando la salva arriva in quota. A {n(input.speedKn, 1)} nodi metà degli attacchi
        cade oltre {n(odds.aim.probableM, 0)} m dal centro. {" "}
          </>
        )}
        {miss < 1
          ? "Il tuo colpo è centrato: in mare nessuno poteva contarci."
          : `Il tuo scarto è di ${n(miss, 0)} m: cade altrettanto vicino, o di più, ${luck < 0.001 ? "meno di un attacco su mille" : `il ${pct(luck)} degli attacchi`}.`}
      </p>
      <p className="note">
        {odds.aim.depth === "ignota" && "La quota del battello non si misurava: la spoletta è regolata a stima, con un errore fino a 30 m in più o in meno. "}
        {odds.aim.depth === "misurata" && "Lo Squid era abbinato a un ecogoniometro che misurava la quota: errore tipico 9 m. "}
        {odds.aim.depth === "bassa" &&
          (evasive
            ? "Il battello è sparito da meno di 15 s: la sua quota è una qualsiasi fra 2 e 12 m, quella dei cursori non conta. "
            : "Il battello è alla quota che hai scelto. ")}
        {odds.aim.depth === "bassa" && weapon.fuzeLateM?.[2] ? "Le spolette americane del 1943 tardavano: regolate a 25 piedi scoppiavano fra 27 e 64, e il calcolo ne tiene conto. " : ""}
        {odds.aim.depth === "ininfluente" && "A contatto la quota non serve: il proietto scoppia dove incontra lo scafo. "}
      </p>

      {!air && (
        <>
      <h3 className="report-h">Insistere</h3>
      <Segmented
        label="Navi in caccia"
        value={group ? "gruppo" : "sola"}
        onChange={(v) => setGroup(v === "gruppo")}
        options={[
          { id: "sola", label: "Una nave sola" },
          { id: "gruppo", label: "Un gruppo" },
        ]}
      />
      <table className="factors">
        <tbody>
          {[1, 3, 6, 10].map((k) => (
            <tr key={k}>
              <th>{k === 1 ? "Un attacco" : `Fino a ${k} attacchi`}</th>
              <td>{pct(perIncident(lost.p, regain, k))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">Probabilità di perdita. Dopo ogni attacco il contatto si ritrova {n(regain * 100, 0)} volte su 100: {group ? "più navi non lo perdono di vista, e insistere paga." : "con una nave sola insistere rende sempre meno."}</p>
        </>
      )}

      <h3 className="report-h">Nella guerra vera</h3>
      <p>{war.text}</p>
      <p className="note">
        {air
          ? "Qui gli errori non vengono da prove: sono misurati sulle fotografie di 43 attacchi veri del 1943. Il modello non è stato regolato su queste percentuali."
          : "Il calcolo è di solito più ottimista della storia. Gli errori vengono da prove con contatto sicuro, e l’indice di danno chiama «perdita probabile» anche ciò che poteva finire con un’emersione."} Fonte: Sternhell
        e Thorndike, OEG Report 51, 1946.
      </p>
    </div>
  );
}

const GROUPS: { of: Outcome[]; label: string; fill: string; r: number }[] = [
  { of: ["nessuno"], label: "Nessun effetto", fill: "#8a8372", r: 1.5 },
  { of: ["scossa"], label: "Scossa", fill: "#b08a2c", r: 2.2 },
  { of: ["serio", "grave"], label: "Falle o un locale", fill: "#c9651f", r: 2.6 },
  { of: ["perdita", "collasso"], label: "Perdita probabile", fill: "#8e1f16", r: 3 },
];

function Scatter({ input, odds, driftM }: { input: SimInput; odds: Odds; driftM: number }) {
  const boat = boatById(input.boatId);
  const w = 640;
  const h = 400;
  const half = Math.max(boat.loa * 0.75, odds.aim.sigmaM * 2.9);
  const k = w / 2 / half;
  const X = (x: number) => w / 2 + x * k;
  const Y = (z: number) => h / 2 + z * k;
  const hull = Array.from({ length: 74 }, (_, i) => {
    const s = stationRadii(boat, (i <= 36 ? i : 73 - i) / 36);
    return `${X(s.x).toFixed(1)},${Y((i <= 36 ? 1 : -1) * s.rx).toFixed(1)}`;
  }).join(" ");
  const step = half > 160 ? 100 : 50;
  return (
    <figure className="odds-map">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Pianta di ${odds.shots.length} attacchi attorno al battello, colorati per esito`}>
        <rect width={w} height={h} fill="#efe6d2" />
        {GROUPS.map((g) => (
          // Un solo tracciato per colore: novecento cerchi separati appesantirebbero la pagina.
          <path
            key={g.label}
            fill="none"
            stroke={g.fill}
            strokeWidth={g.r * 2}
            strokeLinecap="round"
            opacity={g.of[0] === "nessuno" ? 0.55 : 0.85}
            d={odds.shots
              .filter((s) => g.of.includes(s.outcome))
              .map((s) => `M${X(s.x).toFixed(1)} ${Y(s.z).toFixed(1)}h0`)
              .join("")}
          />
        ))}
        {odds.aim.track ? (
          <ellipse cx={X(0)} cy={Y(0)} rx={odds.aim.track.along * 1.1774 * k} ry={odds.aim.track.across * 1.1774 * k} transform={`rotate(${input.heading} ${X(0)} ${Y(0)})`} fill="none" stroke="#1c1914" strokeDasharray="5 4" />
        ) : (
          <circle cx={X(0)} cy={Y(0)} r={odds.aim.probableM * k} fill="none" stroke="#1c1914" strokeDasharray="5 4" />
        )}
        <polygon points={hull} fill="#1c1914" fillOpacity="0.2" stroke="#1c1914" strokeWidth="1.5" />
        <g stroke="#1c1914" strokeWidth="2.2">
          <path d={`M${X(input.missX - driftM) - 7} ${Y(input.missZ)}h14M${X(input.missX - driftM)} ${Y(input.missZ) - 7}v14`} />
        </g>
        <path d={`M16 ${h - 16}h${step * k}m0 -4v8M16 ${h - 20}v8`} stroke="#1c1914" fill="none" />
        <text x="16" y={h - 26} fontSize="13" fill="#1c1914">
          {step} m
        </text>
        <text x={w - 14} y="22" fontSize="13" fill="#1c1914" textAnchor="end">
          prua →
        </text>
      </svg>
      <figcaption>
        {GROUPS.map((g) => (
          <span key={g.label}>
            <i style={{ background: g.fill }} /> {g.label}
          </span>
        ))}
        <span>Ogni punto è il centro di una salva. Croce: il tuo scarto. Tratteggio: metà degli attacchi.</span>
      </figcaption>
    </figure>
  );
}
