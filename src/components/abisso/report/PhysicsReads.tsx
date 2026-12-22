import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { bubblePeriod, bubbleRadius, coleBreakdown, coleMPa, initialShock, n, type ChargeResult, type FloodReport, type SimResult } from "@/sim/model";

export function ColeRead({ weq, r, hasHit }: { weq: number; r: number; hasHit: boolean }) {
  const b = coleBreakdown(weq, r);
  const farther = coleMPa(weq, b.R * 1.1);
  const heavier = coleMPa(weq * 1.1, b.R);
  const doubled = coleMPa(weq, b.R * 2);
  const drop = (1 - farther / b.p) * 100;
  const rise = (heavier / b.p - 1) * 100;
  const left = (doubled / b.p) * 100;
  const sameR = b.w13;
  const rows = [0.5, 1, 2, 4, 8];
  return (
    <div className="cole">
      <h3>Equazione di Cole, scomposta</h3>
      <p className="formula">P = 52,16 · (W<sup>1/3</sup> / R)<sup>1,13</sup> MPa</p>
      <p>
        {hasHit ? "Sulla carica più vicina." : "Nessun arrivo: i numeri sono alla distanza di rottura al traverso, non a un punto d’urto."} W è l’equivalente TNT di questa carica, {n(b.W, 0)} kg. Non è la massa scritta sull’ordigno se l’esplosivo non è TNT.
      </p>
      <table className="factors">
        <tbody>
          <tr>
            <th>W<sup>1/3</sup></th>
            <td>{n(b.w13, 2)} kg<sup>1/3</sup></td>
          </tr>
          <tr>
            <th>R</th>
            <td>{n(b.R, 2)} m{b.near ? " · sotto il metro, ordine di grandezza" : ""}</td>
          </tr>
          <tr>
            <th>Z = R / W<sup>1/3</sup></th>
            <td>{n(b.Z, 2)}</td>
          </tr>
          <tr>
            <th>W<sup>1/3</sup> / R</th>
            <td>{n(b.sigma, 3)}</td>
          </tr>
          <tr>
            <th>Picco</th>
            <td>{n(b.p, 2)} MPa</td>
          </tr>
          <tr>
            <th>Stesso picco a Z = 1</th>
            <td>{n(b.pUnit, 2)} MPa, a {n(sameR, 2)} m</td>
          </tr>
        </tbody>
      </table>
      <p>
        Il 52,16 è quel picco a Z = 1, non una pressione di scoppio. L’esponente 1,13 è un dato di misura: il dieci per cento di distanza in più, qui, porta il picco a {n(farther, 2)} MPa ({n(drop, 1)}% in meno). Il dieci per cento di carica in più lo porta a {n(heavier, 2)} MPa ({n(rise, 1)}% in più). Il doppio della distanza ne lascia il {n(left, 0)}%. La distanza pesa più della massa, perché W entra solo alla potenza 0,377.
      </p>
      <p>Stesso Z, stesso picco, per qualunque carica. La tabella non dipende da questo ordigno.</p>
      <table className="factors">
        <tbody>
          {rows.map((z) => (
            <tr key={z}>
              <th>Z = {n(z, 1)}</th>
              <td>{n(52.16 * Math.pow(1 / z, 1.13), 1)} MPa</td>
            </tr>
          ))}
          <tr>
            <th>Questo Z</th>
            <td>
              {n(b.Z, 2)} · {n(b.p, 1)} MPa
            </td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        La quota non entra. Il precarico dello scafo è un altro fattore, dopo. Torpex e Minol cambiano W e, a parte, il raggio di rottura: non cambiano il 52,16. Cole è il picco in acqua libera. Non è l’impulso, non è la bolla, non è il danno.
      </p>
    </div>
  );
}

export function FloodRead({ flood }: { flood: FloodReport }) {
  if (flood.dry) {
    return (
      <div className="paper">
        <h3>Allagamento nel tempo</h3>
        <p>Nessuna via d’acqua nel Druckkörper. La scossa non apre un orifizio: senza area non c’è portata, e senza portata non c’è orologio.</p>
      </div>
    );
  }
  const worst = flood.rows.find((r) => r.name === flood.worstName) ?? flood.rows[0];
  return (
    <div className="paper">
      <h3>Allagamento nel tempo</h3>
      <p className="formula">Q = 0,62 · A · √(2 g H)</p>
      <p>
        Il verdetto è lo stato finale. Qui il locale si riempie. H è la quota dell’asse, {n(flood.depthM, 0)} m. Il volume è il cilindro del Druckkörper per la lunghezza del compartimento, al 65%: le macchine occupano il resto, e il 65% è un’ipotesi. L’area anche: falle 8 cm², allagamento 80, rottura 400. Un fattore tre sull’area sposta il tempo di altrettanto.
      </p>
      <div style={{ height: 150 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={flood.series}>
            <XAxis dataKey="t" stroke="#1c1914" tick={{ fill: "#1c1914", fontSize: 11 }} unit=" min" tickFormatter={(v: number) => n(v, 1)} />
            <YAxis stroke="#1c1914" tick={{ fill: "#1c1914", fontSize: 11 }} domain={[0, 1]} width={36} tickFormatter={(v: number) => n(v, 1)} />
            <Tooltip formatter={(v) => n(Number(v), 2)} labelFormatter={(v) => `${n(Number(v), 1)} min`} />
            <Line type="monotone" dataKey="free" name="Sfogo" stroke="#b5523a" dot={false} strokeWidth={2} />
            <Line type="monotone" dataKey="trapped" name="Aria intrappolata" stroke="#8c7040" dot={false} strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="note">
        {flood.worstName}. Rosso: l’aria sfoga, il locale va pieno. Ottone: l’aria si comprime e l’ingresso si ferma al {n(worst.trappedFill * 100, 0)}% del volume.
      </p>
      <table className="factors">
        <tbody>
          {flood.rows.map((r) => (
            <tr key={r.id}>
              <th>{r.name}</th>
              <td>
                {n(r.holeCm2, 0)} cm² · {n(r.qM3h, 0)} m³/h · {n(r.minFree, 1)} min
              </td>
            </tr>
          ))}
          <tr>
            <th>Tonnellate, se vanno pieni</th>
            <td>{n(flood.tonnes, 0)} t</td>
          </tr>
          <tr>
            <th>Immersione meno superficie</th>
            <td>{n(flood.ballastT, 0)} t</td>
          </tr>
          <tr>
            <th>Fascia sul tempo</th>
            <td>
              {n(worst.minFree / 3, 1)}–{n(worst.minFree * 3, 1)} min
            </td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        {n(flood.tonnes, 0)} t contro {n(flood.ballastT, 0)} t è solo la scala: le seconde sono l’acqua dei doppifondi già imbarcata per stare in quota. Assetto, aria soffiata e caduta sono calcolati più sotto, in «Conseguenze». Le pompe di sentina, in metri cubi l’ora, non stanno in questa tabella: una falla da decine di metri cubi l’ora le supera.
      </p>
    </div>
  );
}

export function InitialRead({ result }: { result: SimResult }) {
  const pass = result.wave.passes[0];
  if (!pass) return null;
  const charge = result.charges.find((c) => c.id === pass.id);
  const s = initialShock(pass.slantM, pass.peakMPa, pass.thetaMs, charge?.depthM ?? 0, charge?.periodS ?? 0);
  return (
    <>
      <h3>Onda iniziale</h3>
      <p className="formula">
        P(t) = P · e<sup>−t/θ</sup>
      </p>
      <p>
        {pass.id}. Il salto arriva a {n(s.travelMs, 2)} ms. La salita non è disegnata: è più breve di θ. Poi la coda, con θ = {n(s.thetaMs, 2)} ms. In un θ passa il {n(s.share1 * 100, 0)}% dell’impulso, in tre θ il {n(s.share3 * 100, 0)}%.
      </p>
      <div style={{ height: 150 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={s.profile}>
            <XAxis dataKey="t" stroke="#1c1914" tick={{ fill: "#1c1914", fontSize: 11 }} unit=" ms" tickFormatter={(v: number) => n(v, 2)} />
            <YAxis stroke="#1c1914" tick={{ fill: "#1c1914", fontSize: 11 }} unit=" MPa" width={64} tickFormatter={(v: number) => n(v, 0)} />
            <Tooltip formatter={(v) => `${n(Number(v), 2)} MPa`} labelFormatter={(v) => `${n(Number(v), 2)} ms dopo l’arrivo`} />
            <Line type="monotone" dataKey="p" name="Coda" stroke="#b5523a" dot={false} strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <table className="factors">
        <tbody>
          <tr>
            <th>Impulso P·θ</th>
            <td>{n(s.impulsePaS / 1000, 1)} kPa·s</td>
          </tr>
          <tr>
            <th>Spessore c·θ</th>
            <td>{n(s.lengthM, 2)} m</td>
          </tr>
          <tr>
            <th>Picco / idrostatica</th>
            <td>
              {n(s.over, 0)}× · ambiente {n(s.staticBar, 1)} bar
            </td>
          </tr>
          <tr>
            <th>Coda sopra l’ambiente</th>
            <td>{n(s.strongMs, 2)} ms</td>
          </tr>
          <tr>
            <th>Periodo della bolla / θ</th>
            <td>{s.gap > 0 ? `${n(s.gap, 0)}×` : "—"}</td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        Il picco è molte volte la pressione dell’acqua: all’arrivo è un urto, non un suono. La coda scende al livello dell’ambiente in θ·ln(quel rapporto). La pulsazione della bolla, se arriva, è un altro fronte, un periodo dopo. Non è in questa curva, e il verdetto non la usa.
      </p>
    </>
  );
}

export function BubbleRead({ charges, weq }: { charges: ChargeResult[]; weq: number }) {
  const full = charges.filter((c) => c.yield === "full").sort((a, b) => a.slantPh - b.slantPh);
  const p = full[0];
  if (!p) {
    return (
      <div className="paper">
        <h3>Effetto della bolla</h3>
        <p>Nessuno scoppio. Senza gas non c’è bolla: l’urto meccanico e il colpo a vuoto non pulsano.</p>
      </div>
    );
  }
  const clearance = p.keelDist - p.bubbleR;
  const whip = p.underKeel ? 0.25 : 0;
  const touch = p.bubbleTouch ? 0.12 : 0;
  const raw = 1 + whip + touch;
  const deeper = p.depthM + 50;
  const rDeep = bubbleRadius(weq, deeper);
  const tDeep = bubblePeriod(weq, deeper);
  return (
    <div className="paper">
      <h3>Effetto della bolla</h3>
      <p className="formula">
        R = 3,50 · W<sup>1/3</sup> / (H + 10)<sup>1/3</sup>
      </p>
      <p>
        {p.id}, quota di scoppio {n(p.depthM, 0)} m. Primo massimo {n(p.bubbleR, 1)} m. Periodo di Willis {n(p.periodS, 2)} s, massimo circa a {n(p.periodS / 2, 2)} s. Non è l’onda: quella è già passata in millisecondi.
      </p>
      <table className="factors">
        <tbody>
          <tr>
            <th>Distanza dalla chiglia</th>
            <td>{n(p.keelDist, 1)} m</td>
          </tr>
          <tr>
            <th>Gioco, chiglia meno raggio</th>
            <td>{clearance >= 0 ? `${n(clearance, 1)} m, non arriva` : `${n(Math.abs(clearance), 1)} m dentro il fasciame`}</td>
          </tr>
          <tr>
            <th>Lambisce (raggio + 15%)</th>
            <td>{p.bubbleTouch ? "sì, +0,12 sull’aspetto" : "no"}</td>
          </tr>
          <tr>
            <th>Sotto la chiglia</th>
            <td>{p.underKeel ? "sì, +0,25 sull’aspetto" : "no"}</td>
          </tr>
          <tr>
            <th>Aspetto</th>
            <td>
              {n(Math.min(1.34, raw), 2)}
              {raw > 1.34 ? `, il tetto taglia ${n(raw - 1.34, 2)}` : ""}
            </td>
          </tr>
          <tr>
            <th>Stessa carica, {n(deeper, 0)} m</th>
            <td>
              {n(rDeep, 1)} m · {n(tDeep, 2)} s
            </td>
          </tr>
        </tbody>
      </table>
      {full.length > 1 && (
        <p>
          {full.slice(0, 4).map((c) => `${c.id} ${n(c.bubbleR, 1)} m`).join(" · ")}
          {full.length > 4 ? ` · altre ${full.length - 4}` : ""}
        </p>
      )}
      <p className="note">
        Più fondo, la bolla si restringe e il periodo cade più del raggio: la pressione assoluta sta alla 5/6 nel tempo e alla 1/3 nel raggio. Il +0,25 sotto la chiglia è una convenzione del verdetto e non dipende da R. Getto, cicli successivi, risalita e frusta dello scafo sono calcolati più sotto, in «Bolla, scafo e superficie»: si vedono nella ricostruzione, ma non entrano nel verdetto.
      </p>
    </div>
  );
}
