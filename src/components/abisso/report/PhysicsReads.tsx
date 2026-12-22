import { L } from "@/i18n/lang";
import { FloodChart, ShockChart } from "@/components/abisso/report/LazyCharts";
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
      <h3>{L("Equazione di Cole, scomposta", "Cole’s equation, broken down")}</h3>
      <p className="formula">P = {n(52.16, 2)} · (W<sup>1/3</sup> / R)<sup>{n(1.13, 2)}</sup> MPa</p>
      <p>
        {L(<>{hasHit ? "Sulla carica più vicina." : "Nessun arrivo: i numeri sono alla distanza di rottura al traverso, non a un punto d’urto."} W è l’equivalente TNT di questa carica, {n(b.W, 0)} kg. Non è la massa scritta sull’ordigno se l’esplosivo non è TNT.</>, <>{hasHit ? "For the nearest charge." : "Nothing arrives: the numbers are for the rupture distance abeam, not for a point of impact."} W is the TNT equivalent of this charge, {n(b.W, 0)} kg. It is not the mass written on the weapon if the explosive is not TNT.</>)}
      </p>
      <table className="factors">
        <tbody>
          <tr>
            <th>W<sup>1/3</sup></th>
            <td>{n(b.w13, 2)} kg<sup>1/3</sup></td>
          </tr>
          <tr>
            <th>R</th>
            <td>{n(b.R, 2)} m{b.near ? L(" · sotto il metro, ordine di grandezza", " · below one metre, order of magnitude") : ""}</td>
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
            <th>{L("Picco", "Peak")}</th>
            <td>{n(b.p, 2)} MPa</td>
          </tr>
          <tr>
            <th>{L("Stesso picco a Z = 1", "Same peak at Z = 1")}</th>
            <td>{n(b.pUnit, 2)}{L(" MPa, a ", " MPa, at ")}{n(sameR, 2)} m</td>
          </tr>
        </tbody>
      </table>
      <p>
        {L(<>Il 52,16 è quel picco a Z = 1, non una pressione di scoppio. L’esponente 1,13 è un dato di misura: il dieci per cento di distanza in più, qui, porta il picco a {n(farther, 2)} MPa ({n(drop, 1)}% in meno). Il dieci per cento di carica in più lo porta a {n(heavier, 2)} MPa ({n(rise, 1)}% in più). Il doppio della distanza ne lascia il {n(left, 0)}%. La distanza pesa più della massa, perché W entra solo alla potenza 0,377.</>, <>The 52.16 is that peak at Z = 1, not a burst pressure. The exponent 1.13 is a measured value: here, ten per cent more distance brings the peak to {n(farther, 2)} MPa ({n(drop, 1)}% less). Ten per cent more charge brings it to {n(heavier, 2)} MPa ({n(rise, 1)}% more). Twice the distance leaves {n(left, 0)}% of it. Distance weighs more than mass, because W only enters to the power 0.377.</>)}
      </p>
      <p>{L("Stesso Z, stesso picco, per qualunque carica. La tabella non dipende da questo ordigno.", "Same Z, same peak, for any charge. The table does not depend on this weapon.")}</p>
      <table className="factors">
        <tbody>
          {rows.map((z) => (
            <tr key={z}>
              <th>Z = {n(z, 1)}</th>
              <td>{n(52.16 * Math.pow(1 / z, 1.13), 1)} MPa</td>
            </tr>
          ))}
          <tr>
            <th>{L("Questo Z", "This Z")}</th>
            <td>
              {n(b.Z, 2)} · {n(b.p, 1)} MPa
            </td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        {L("La quota non entra. Il precarico dello scafo è un altro fattore, dopo. Torpex e Minol cambiano W e, a parte, il raggio di rottura: non cambiano il 52,16. Cole è il picco in acqua libera. Non è l’impulso, non è la bolla, non è il danno.", "Depth does not enter. The hull preload is another factor, applied later. Torpex and Minol change W and, separately, the rupture radius: they do not change the 52.16. Cole gives the peak in open water. It is not the impulse, not the bubble, not the damage.")}
      </p>
    </div>
  );
}

export function FloodRead({ flood }: { flood: FloodReport }) {
  if (flood.dry) {
    return (
      <div className="paper">
        <h3>{L("Allagamento nel tempo", "Flooding over time")}</h3>
        <p>{L("Nessuna via d’acqua nel Druckkörper. La scossa non apre un orifizio: senza area non c’è portata, e senza portata non c’è orologio.", "No leak into the pressure hull. Shock does not open an orifice: without an area there is no flow, and without flow there is no clock.")}</p>
      </div>
    );
  }
  const worst = flood.rows.find((r) => r.name === flood.worstName) ?? flood.rows[0];
  return (
    <div className="paper">
      <h3>{L("Allagamento nel tempo", "Flooding over time")}</h3>
      <p className="formula">Q = {n(0.62, 2)} · A · √(2 g H)</p>
      <p>
        {L(<>Il verdetto è lo stato finale. Qui il locale si riempie. H è la quota dell’asse, {n(flood.depthM, 0)} m. Il volume è il cilindro del Druckkörper per la lunghezza del compartimento, al 65%: le macchine occupano il resto, e il 65% è un’ipotesi. L’area anche: falle 8 cm², allagamento 80, rottura 400. Un fattore tre sull’area sposta il tempo di altrettanto.</>, <>The verdict is the final state. Here the compartment fills. H is the axis depth, {n(flood.depthM, 0)} m. The volume is the pressure-hull cylinder over the length of the compartment, at 65%: machinery takes up the rest, and the 65% is an assumption. So is the area: leaks 8 cm², flooding 80, rupture 400. A factor of three on the area shifts the time by as much.</>)}
      </p>
      <FloodChart series={flood.series} />
      <p className="note">
        {L(<>{flood.worstName}. Rosso: l’aria sfoga, il locale va pieno. Ottone: l’aria si comprime e l’ingresso si ferma al {n(worst.trappedFill * 100, 0)}% del volume.</>, <>{flood.worstName}. Red: the air vents, the compartment fills. Brass: the air is compressed and the inflow stops at {n(worst.trappedFill * 100, 0)}% of the volume.</>)}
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
            <th>{L("Tonnellate, se vanno pieni", "Tonnes, if they fill")}</th>
            <td>{n(flood.tonnes, 0)} t</td>
          </tr>
          <tr>
            <th>{L("Immersione meno superficie", "Submerged minus surface")}</th>
            <td>{n(flood.ballastT, 0)} t</td>
          </tr>
          <tr>
            <th>{L("Fascia sul tempo", "Time band")}</th>
            <td>
              {n(worst.minFree / 3, 1)}–{n(worst.minFree * 3, 1)} min
            </td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        {L(<>{n(flood.tonnes, 0)} t contro {n(flood.ballastT, 0)} t è solo la scala: le seconde sono l’acqua dei doppifondi già imbarcata per stare in quota. I tempi di questa tabella valgono a quota fissa e senza pompe. Con le pompe, i timoni e la quota che cambia, il conto è più sotto, in «Pompe, timoni e motori»; assetto, aria soffiata e caduta in «Conseguenze».</>, <>{n(flood.tonnes, 0)} t against {n(flood.ballastT, 0)} t is only a yardstick: the latter is the ballast water already on board to stay submerged. The times in this table hold at fixed depth and without pumps. With pumps, planes and a changing depth, the account is further down, under “Pumps, planes and motors”; trim, blown air and sinking are under “Consequences”.</>)}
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
      <h3>{L("Onda iniziale", "Initial wave")}</h3>
      <p className="formula">
        P(t) = P · e<sup>−t/θ</sup>
      </p>
      <p>
        {L(<>{pass.id}. Il salto arriva a {n(s.travelMs, 2)} ms. La salita non è disegnata: è più breve di θ. Poi la coda, con θ = {n(s.thetaMs, 2)} ms. In un θ passa il {n(s.share1 * 100, 0)}% dell’impulso, in tre θ il {n(s.share3 * 100, 0)}%.</>, <>{pass.id}. The jump arrives at {n(s.travelMs, 2)} ms. The rise is not drawn: it is shorter than θ. Then the decay, with θ = {n(s.thetaMs, 2)} ms. {n(s.share1 * 100, 0)}% of the impulse passes in one θ, {n(s.share3 * 100, 0)}% in three.</>)}
      </p>
      <ShockChart profile={s.profile} />
      <table className="factors">
        <tbody>
          <tr>
            <th>{L("Impulso P·θ", "Impulse P·θ")}</th>
            <td>{n(s.impulsePaS / 1000, 1)} kPa·s</td>
          </tr>
          <tr>
            <th>{L("Spessore c·θ", "Thickness c·θ")}</th>
            <td>{n(s.lengthM, 2)} m</td>
          </tr>
          <tr>
            <th>{L("Picco / idrostatica", "Peak / hydrostatic")}</th>
            <td>
              {L(<>{n(s.over, 0)}× · ambiente {n(s.staticBar, 1)} bar</>, <>{n(s.over, 0)}× · ambient {n(s.staticBar, 1)} bar</>)}
            </td>
          </tr>
          <tr>
            <th>{L("Coda sopra l’ambiente", "Decay above ambient")}</th>
            <td>{n(s.strongMs, 2)} ms</td>
          </tr>
          <tr>
            <th>{L("Periodo della bolla / θ", "Bubble period / θ")}</th>
            <td>{s.gap > 0 ? `${n(s.gap, 0)}×` : "—"}</td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        {L("Il picco è molte volte la pressione dell’acqua: all’arrivo è un urto, non un suono. La coda scende al livello dell’ambiente in θ·ln(quel rapporto). La pulsazione della bolla, se arriva, è un altro fronte, un periodo dopo. Non è in questa curva, e il verdetto non la usa.", "The peak is many times the water pressure: on arrival it is a shock, not a sound. The decay reaches ambient level in θ·ln(that ratio). The bubble pulse, if it comes, is another front, one period later. It is not in this curve, and the verdict does not use it.")}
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
        <h3>{L("Effetto della bolla", "Effect of the bubble")}</h3>
        <p>{L("Nessuno scoppio. Senza gas non c’è bolla: l’urto meccanico e il colpo a vuoto non pulsano.", "No burst. Without gas there is no bubble: a mechanical impact or a miss does not pulsate.")}</p>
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
      <h3>{L("Effetto della bolla", "Effect of the bubble")}</h3>
      <p className="formula">
        R = {n(3.5, 2)} · W<sup>1/3</sup> / (H + 10)<sup>1/3</sup>
      </p>
      <p>
        {L(<>{p.id}, quota di scoppio {n(p.depthM, 0)} m. Primo massimo {n(p.bubbleR, 1)} m. Periodo di Willis {n(p.periodS, 2)} s, massimo circa a {n(p.periodS / 2, 2)} s. Non è l’onda: quella è già passata in millisecondi.</>, <>{p.id}, burst depth {n(p.depthM, 0)} m. First maximum {n(p.bubbleR, 1)} m. Willis period {n(p.periodS, 2)} s, maximum at about {n(p.periodS / 2, 2)} s. This is not the wave: that has already passed, in milliseconds.</>)}
      </p>
      <table className="factors">
        <tbody>
          <tr>
            <th>{L("Distanza dalla chiglia", "Distance from the keel")}</th>
            <td>{n(p.keelDist, 1)} m</td>
          </tr>
          <tr>
            <th>{L("Gioco, chiglia meno raggio", "Clearance, keel minus radius")}</th>
            <td>{clearance >= 0 ? L(`${n(clearance, 1)} m, non arriva`, `${n(clearance, 1)} m, does not reach`) : L(`${n(Math.abs(clearance), 1)} m dentro il fasciame`, `${n(Math.abs(clearance), 1)} m inside the casing`)}</td>
          </tr>
          <tr>
            <th>{L("Lambisce (raggio + 15%)", "Touches (radius + 15%)")}</th>
            <td>{p.bubbleTouch ? L("sì, +0,12 sull’aspetto", "yes, +0.12 on the aspect") : "no"}</td>
          </tr>
          <tr>
            <th>{L("Sotto la chiglia", "Under the keel")}</th>
            <td>{p.underKeel ? L("sì, +0,25 sull’aspetto", "yes, +0.25 on the aspect") : "no"}</td>
          </tr>
          <tr>
            <th>{L("Aspetto", "Aspect")}</th>
            <td>
              {n(Math.min(1.34, raw), 2)}
              {raw > 1.34 ? L(`, il tetto taglia ${n(raw - 1.34, 2)}`, `, the ceiling cuts ${n(raw - 1.34, 2)}`) : ""}
            </td>
          </tr>
          <tr>
            <th>{L("Stessa carica, ", "Same charge, ")}{n(deeper, 0)} m</th>
            <td>
              {n(rDeep, 1)} m · {n(tDeep, 2)} s
            </td>
          </tr>
        </tbody>
      </table>
      {full.length > 1 && (
        <p>
          {full.slice(0, 4).map((c) => `${c.id} ${n(c.bubbleR, 1)} m`).join(" · ")}
          {full.length > 4 ? L(` · altre ${full.length - 4}`, ` · ${full.length - 4} more`) : ""}
        </p>
      )}
      <p className="note">
        {L("Più fondo, la bolla si restringe e il periodo cade più del raggio: la pressione assoluta sta alla 5/6 nel tempo e alla 1/3 nel raggio. Il +0,25 sotto la chiglia è una convenzione del verdetto e non dipende da R. Getto, cicli successivi, risalita e frusta dello scafo sono calcolati più sotto, in «Bolla, scafo e superficie»: si vedono nella ricostruzione, ma non entrano nel verdetto.", "Deeper down, the bubble shrinks and the period falls faster than the radius: absolute pressure enters the time to the 5/6 power and the radius to the 1/3. The +0.25 under the keel is a convention of the verdict and does not depend on R. The jet, later cycles, rise and whipping of the hull are calculated further down, under “Bubble, hull and surface”: they are visible in the reconstruction but do not enter the verdict.")}
      </p>
    </div>
  );
}
