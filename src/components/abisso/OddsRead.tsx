import { L } from "@/i18n/lang";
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

const pct = (p: number) => (p > 0 && p < 0.001 ? `< ${n(0.1, 1)}%` : `${n(p * 100, p < 0.1 ? 1 : 0)}%`);

export function OddsRead({ input, result }: { input: SimInput; result: SimResult }) {
  // Finché non si sceglie: di solito il battello manovra, ma se è a galla l'aereo lo vede ancora.
  const [choice, setEvasive] = useState<boolean | null>(null);
  const evasive = choice ?? !(isAir(input) && startsAfloat(input.boatId, input.axisDepth));
  const [group, setGroup] = useState(false);
  const { odds, failed } = useOdds(input, evasive);
  const weapon = weaponById(input.weaponId);
  const contact = weapon.kind === "contact";
  const air = weapon.kind === "air";

  if (result.hydrostatic) return <p>{L("A questa quota il battello cede da solo: la mira non conta più.", "At this depth the boat gives way by itself: aim no longer matters.")}</p>;
  if (failed) return <p>{L("Il calcolo non è partito: questo browser non esegue processi in secondo piano.", "The calculation did not start: this browser does not run background processes.")}</p>;
  if (!odds) return <p className="note">{L("Calcolo in corso…", "Calculating…")}</p>;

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
    { k: contact ? L("Almeno un urto", "At least one hit") : L("Entro la rottura", "Within rupture range"), v: close, hint: contact ? L("Almeno un proietto tocca lo scafo e scoppia", "At least one projectile touches the hull and bursts") : L("Almeno una carica scoppia entro il raggio di rottura", "At least one charge bursts within the rupture radius") },
    { k: L("Perdita probabile", "Probable loss"), v: lost, hint: L("Attacchi che darebbero questo verdetto", "Attacks that would give this verdict") },
    { k: L("Falle o peggio", "Leaks or worse"), v: hurt, hint: L("Almeno un locale con vie d'acqua", "At least one compartment taking on water") },
  ];
  return (
    <div className="odds" aria-busy={odds.done < TRIALS}>
      <p>{L(<>Il verdetto vale per lo scarto scelto con i cursori. In mare lo scarto non si sceglieva: qui lo stesso attacco è ripetuto {n(TRIALS, 0)} volte con gli errori di mira dell’epoca.</>, <>The verdict holds for the offset chosen with the sliders. At sea nobody chose the offset: here the same attack is repeated {n(TRIALS, 0)} times with the aiming errors of the time.</>)}</p>
      <dl className="tiles">
        {cells.map((x) => (
          <div key={x.k} title={L(`${x.hint}. Margine del calcolo: ± ${n(x.v.ci * 100, 1)} punti`, `${x.hint}. Margin of the calculation: ± ${n(x.v.ci * 100, 1)} points`)}>
            <dt>{x.k}</dt>
            <dd>{pct(x.v.p)}</dd>
          </div>
        ))}
      </dl>
      <Segmented
        label={air ? L("Il battello allo sgancio", "The boat at release") : L("Condotta del battello", "Conduct of the boat")}
        value={evasive ? "manovra" : "dritto"}
        onChange={(v) => setEvasive(v === "manovra")}
        options={[
          { id: "manovra", label: air ? L("Appena immerso", "Just submerged") : L("Il battello manovra", "The boat manoeuvres") },
          { id: "dritto", label: air ? L("Ancora in vista", "Still in sight") : L("Tira dritto", "Holds its course") },
        ]}
      />
      <Scatter input={input} odds={odds} driftM={result.driftM} />
      <p>
        {air ? (
          <>
            {L(<>Fra sgancio e scoppio passano {n(odds.aim.blindS, 0)} s. L’errore vero era soprattutto lungo la rotta: metà delle file cade fuori dall’ellisse
            tratteggiata, {n((odds.aim.track?.along ?? 0) * 1.1774, 0)} m avanti e indietro e {n((odds.aim.track?.across ?? 0) * 1.1774, 0)} m ai lati.{" "}</>, <>Between release and burst {n(odds.aim.blindS, 0)} s go by. The real error was mostly along the track: half of the sticks fall outside the dashed ellipse, {n((odds.aim.track?.along ?? 0) * 1.1774, 0)} m ahead and astern and {n((odds.aim.track?.across ?? 0) * 1.1774, 0)} m to either side.{" "}</>)}
          </>
        ) : (
          <>
        {L(<>L’ultima posizione nota è vecchia di {n(odds.aim.blindS, 0)} s quando la salva arriva in quota. A {n(input.speedKn, 1)} nodi metà degli attacchi
        cade oltre {n(odds.aim.probableM, 0)} m dal centro. {" "}</>, <>The last known position is {n(odds.aim.blindS, 0)} s old when the salvo reaches depth. At {n(input.speedKn, 1)} knots half of the attacks fall more than {n(odds.aim.probableM, 0)} m from the centre. {" "}</>)}
          </>
        )}
        {miss < 1
          ? L("Il tuo colpo è centrato: in mare nessuno poteva contarci.", "Your attack is dead centre: at sea nobody could count on that.")
          : L(`Il tuo scarto è di ${n(miss, 0)} m: cade altrettanto vicino, o di più, ${luck < 0.001 ? "meno di un attacco su mille" : `il ${pct(luck)} degli attacchi`}.`, `Your offset is ${n(miss, 0)} m: ${luck < 0.001 ? "fewer than one attack in a thousand" : `${pct(luck)} of attacks`} land that close, or closer.`)}
      </p>
      <p className="note">
        {odds.aim.depth === "ignota" && L("La quota del battello non si misurava: la spoletta è regolata a stima, con un errore fino a 30 m in più o in meno. ", "The depth of the boat was not measured: the pistol is set by estimate, with an error of up to 30 m either way. ")}
        {odds.aim.depth === "misurata" && L("Lo Squid era abbinato a un ecogoniometro che misurava la quota: errore tipico 9 m. ", "Squid was paired with a sonar that measured depth: typical error 9 m. ")}
        {odds.aim.depth === "bassa" &&
          (evasive
            ? L("Il battello è sparito da meno di 15 s: la sua quota è una qualsiasi fra 2 e 12 m, quella dei cursori non conta. ", "The boat disappeared less than 15 s ago: its depth is anywhere between 2 and 12 m, the slider value does not count. ")
            : L("Il battello è alla quota che hai scelto. ", "The boat is at the depth you chose. "))}
        {odds.aim.depth === "bassa" && weapon.fuzeLateM?.[2] ? L("Le spolette americane del 1943 tardavano: regolate a 25 piedi scoppiavano fra 27 e 64, e il calcolo ne tiene conto. ", "The American pistols of 1943 fired late: set to 25 feet they burst between 27 and 64, and the calculation takes this into account. ") : ""}
        {odds.aim.depth === "ininfluente" && L("A contatto la quota non serve: il proietto scoppia dove incontra lo scafo. ", "With a contact fuze depth does not matter: the projectile bursts where it meets the hull. ")}
      </p>

      {!air && (
        <>
      <h3 className="report-h">{L("Insistere", "Persistence")}</h3>
      <Segmented
        label={L("Navi in caccia", "Ships in the hunt")}
        value={group ? "gruppo" : "sola"}
        onChange={(v) => setGroup(v === "gruppo")}
        options={[
          { id: "sola", label: L("Una nave sola", "A single ship") },
          { id: "gruppo", label: L("Un gruppo", "A group") },
        ]}
      />
      <table className="factors">
        <tbody>
          {[1, 3, 6, 10].map((k) => (
            <tr key={k}>
              <th>{k === 1 ? L("Un attacco", "One attack") : L(`Fino a ${k} attacchi`, `Up to ${k} attacks`)}</th>
              <td>{pct(perIncident(lost.p, regain, k))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">{L(<>Probabilità di perdita. Dopo ogni attacco il contatto si ritrova {n(regain * 100, 0)} volte su 100: {group ? "più navi non lo perdono di vista, e insistere paga." : "con una nave sola insistere rende sempre meno."}</>, <>Probability of loss. After each attack contact is regained {n(regain * 100, 0)} times out of 100: {group ? "several ships do not lose it, and persistence pays off." : "with a single ship, persistence pays less and less."}</>)}</p>
        </>
      )}

      <h3 className="report-h">{L("Nella guerra vera", "In the real war")}</h3>
      <p>{war.text}</p>
      <p className="note">
        {air
          ? L("Qui gli errori non vengono da prove: sono misurati sulle fotografie di 43 attacchi veri del 1943. Il modello non è stato regolato su queste percentuali.", "Here the errors do not come from trials: they are measured on photographs of 43 real attacks from 1943. The model was not tuned on these percentages.")
          : L("Il calcolo è di solito più ottimista della storia. Gli errori vengono da prove con contatto sicuro, e l’indice di danno chiama «perdita probabile» anche ciò che poteva finire con un’emersione.", "The calculation is usually more optimistic than history. The errors come from trials with a firm contact, and the damage index also calls “probable loss” what could have ended with the boat surfacing.")}{L(" Fonte: Sternhell e Thorndike, OEG Report 51, 1946.", " Source: Sternhell and Thorndike, OEG Report 51, 1946.")}
      </p>
    </div>
  );
}

const GROUPS: { of: Outcome[]; label: string; fill: string; r: number }[] = [
  { of: ["nessuno"], label: L("Nessun effetto", "No effect"), fill: "#8a8372", r: 1.5 },
  { of: ["scossa"], label: L("Scossa", "Shock"), fill: "#b08a2c", r: 2.2 },
  { of: ["serio", "grave"], label: L("Falle o un locale", "Leaks or one compartment"), fill: "#c9651f", r: 2.6 },
  { of: ["perdita", "collasso"], label: L("Perdita probabile", "Probable loss"), fill: "#8e1f16", r: 3 },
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
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={L(`Pianta di ${odds.shots.length} attacchi attorno al battello, colorati per esito`, `Plan of ${odds.shots.length} attacks around the boat, coloured by outcome`)}>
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
          {L("prua →", "bow →")}
        </text>
      </svg>
      <figcaption>
        {GROUPS.map((g) => (
          <span key={g.label}>
            <i style={{ background: g.fill }} /> {g.label}
          </span>
        ))}
        <span>{L("Ogni punto è il centro di una salva. Croce: il tuo scarto. Tratteggio: metà degli attacchi.", "Each dot is the centre of a salvo. Cross: your offset. Dashed: half of the attacks.")}</span>
      </figcaption>
    </figure>
  );
}
