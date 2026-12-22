import { L } from "@/i18n/lang";
import { useMemo } from "react";
import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { n, type SimResult } from "@/sim/model";
import { fateOf } from "@/sim/fate";
import { buildTimeline } from "@/sim/timeline";
import { BULKHEADS, bulkheadPeaks, bulkheadsOf } from "@/sim/bulkheads";
import { dragLength, fragmentsOf, settleSpeed, STEEL, WOOD } from "@/sim/debris";
import {
  AIR_FREE_M3,
  BG_M,
  blowCapacityT,
  IMPLOSION_S,
  OIL_DROPLET_M,
  OIL_RISE_MPS,
  oilRiseS,
} from "@/sim/hydrostatics";

/** Fase 4: peso, assetto, quota, cloro, nafta e implosione, con fonti e ipotesi. */
export function ConsequencesRead({ input, result }: { input: SimInput; result: SimResult }) {
  const boat = boatById(input.boatId);
  const tl = useMemo(() => buildTimeline(input, result), [input, result]);
  const h = tl.hydro;
  const peak = h.samples.reduce((m, s) => (Math.abs(s.pitch) > Math.abs(m.pitch) ? s : m), h.samples[0]);
  const deg = (peak.pitch * 180) / Math.PI;
  const cap = blowCapacityT(boat, input.axisDepth);
  const air = AIR_FREE_M3[boat.family];
  const bg = BG_M[boat.family];
  const bulk = useMemo(() => bulkheadsOf(boat, result), [boat, result]);
  const peaks = useMemo(() => bulkheadPeaks(bulk, result, h, input.axisDepth), [bulk, result, h, input.axisDepth]);
  const spec = BULKHEADS[boat.family];
  const loaded = bulk.map((b, i) => ({ b, l: peaks[i] })).filter((x) => x.l.headM >= 1);
  const worstBulk = [...loaded].sort((a, b) => b.l.headM - a.l.headM)[0];
  const over = loaded.filter((x) => x.l.state === "oltre");
  const frags = useMemo(() => fragmentsOf(boat, result), [boat, result]);
  const woodN = frags.filter((f) => f.material.id === "legno").length;
  const fate = fateOf(input, result, tl).long;
  return (
    <div className="paper">
      <h3>{L("Conseguenze", "Consequences")}</h3>
      <p>
        <strong>{L("Peso e quota.", "Weight and depth.")}</strong> {fate}{" "}
        {h.afloat ? (
          <>
            {L("Il battello è a galla: le casse sono già piene d'aria e non c'è altro da soffiare. Affonda quando l'acqua entrata supera la riserva di spinta, ", "The boat is on the surface: the tanks are already full of air and there is nothing more to blow. It sinks when the water taken in exceeds the reserve buoyancy, ")}{n(boat.dispSub - boat.dispSurf, 0)} t.{" "}
          </>
        ) : (
          <>
        {L(<>Spinta recuperabile soffiando a {n(input.axisDepth, 0)} m: {n(cap, 0)} t (aria
        di bordo {n(air.m3, 0)} m³ a 1 at, {air.source}; casse {n(boat.dispSub - boat.dispSurf, 0)} t). Con danno contenuto
        l'equipaggio compensa e resta sotto; risale quando il modello impone l'emersione o quando non tiene più la quota
        (acqua oltre il 60% della spinta recuperabile, o 15 m di discesa: ipotesi di condotta).{" "}</>, <>Buoyancy that can be recovered by blowing at {n(input.axisDepth, 0)} m: {n(cap, 0)} t (air on board {n(air.m3, 0)} m³ at 1 at, {air.source}; tanks {n(boat.dispSub - boat.dispSurf, 0)} t). With contained damage the crew compensates and stays down; it surfaces when the model forces it to or when it can no longer hold depth (water beyond 60% of the recoverable buoyancy, or 15 m of sinking: assumptions about conduct).{" "}</>)}
          </>
        )}
        {L("Moto nel piano verticale: avanzamento, immersione e beccheggio, con la resistenza di forma del cilindro (Cd 0,53) e la portanza dello scafo misurata in vasca sul SUBOFF. L'acqua che entra segue la quota: più si scende, più ne entra. Le parti che escono dall'acqua non galleggiano più: pesano, e rimettono in piano lo scafo.", "Motion in the vertical plane: surge, heave and pitch, with the form drag of the cylinder (Cd 0.53) and the hull lift measured in tank tests on SUBOFF. The inflow follows the depth: the deeper the boat, the more comes in. Parts that leave the water no longer float: they weigh, and bring the hull back level.")}
      </p>
      {!result.flood.dry && (
        <p>
          {L(<><strong>Assetto.</strong> In immersione non c'è piano di galleggiamento: Δ·BG·tan θ = w·x per ogni angolo. Massimo
          raggiunto {n(Math.abs(deg), 0)}° {deg < 0 ? "appruato" : "appoppato"}, con BG = {n(bg.m, 2)} m ({bg.source}
          {bg.verified ? "" : "; l'unico valore documentato è il minimo di 320 mm del XXI"}) e l'acqua libera che scorre verso la paratia bassa. L'assetto rappresentato si ferma
          a 75°; in superficie torna il piano di galleggiamento e l'assetto si riduce a pochi gradi.</>, <><strong>Trim.</strong> Submerged there is no waterplane: Δ·BG·tan θ = w·x at any angle. Maximum reached {n(Math.abs(deg), 0)}° {deg < 0 ? "down by the bow" : "down by the stern"}, with BG = {n(bg.m, 2)} m ({bg.source}{bg.verified ? "" : "; the only documented value is the XXI’s minimum of 320 mm"}) and free water running towards the lower bulkhead. The trim shown stops at 75°; on the surface the waterplane returns and the trim drops to a few degrees.</>)}
        </p>
      )}
      {worstBulk && (
        <p>
          {L(<><strong>Paratie.</strong> Un locale che si allaga con l'aria intrappolata sale verso la pressione del mare; quello
          accanto resta a un'atmosfera e la paratia porta la differenza. Carico massimo: {n(worstBulk.l.headM, 0)} m d'acqua fra{" "}
          {worstBulk.b.aftName.toLowerCase()} e {worstBulk.b.foreName.toLowerCase()}
          {worstBulk.b.pressure ? " (paratia resistente)" : " (paratia stagna leggera)"}.{" "}
          {over.length > 0
            ? `${over.length === 1 ? "Una paratia supera" : `${over.length} paratie superano`} la quota per cui erano calcolate: l'allagamento potrebbe estendersi oltre ciò che il modello mostra.`
            : loaded.some((x) => x.l.state === "ignota")
              ? "Per alcune paratie la tenuta non è documentata: il carico è mostrato, il giudizio no."
              : "Nessuna supera la quota per cui era calcolata."}{" "}
          Paratie resistenti {spec.ratingM !== null ? `a ${n(spec.ratingM, 0)} m` : "di tenuta non trovata"}, leggere{" "}
          {spec.lightM !== null ? `a ${n(spec.lightM, 0)} m` : "di tenuta non trovata"} ({spec.source}). È una lettura: non entra nel
          verdetto né nelle curve di allagamento.</>, <><strong>Bulkheads.</strong> A compartment flooding with its air trapped rises towards sea pressure; the one next to it stays at one atmosphere and the bulkhead carries the difference. Greatest load: {n(worstBulk.l.headM, 0)} m of water between {worstBulk.b.aftName.toLowerCase()} and {worstBulk.b.foreName.toLowerCase()}{worstBulk.b.pressure ? " (pressure-tight bulkhead)" : " (light watertight bulkhead)"}.{" "}{over.length > 0 ? `${over.length === 1 ? "One bulkhead exceeds" : `${over.length} bulkheads exceed`} the depth it was designed for: flooding could spread beyond what the model shows.` : loaded.some((x) => x.l.state === "ignota") ? "For some bulkheads the strength is not documented: the load is shown, the judgement is not." : "None exceeds the depth it was designed for."}{" "}Pressure-tight bulkheads {spec.ratingM !== null ? `rated to ${n(spec.ratingM, 0)} m` : "of unknown strength"}, light ones {spec.lightM !== null ? `to ${n(spec.lightM, 0)} m` : "of unknown strength"} ({spec.source}). This is a reading: it enters neither the verdict nor the flooding curves.</>)}
        </p>
      )}
      {frags.length > 0 && (
        <p>
          {L(<><strong>Detriti.</strong> L'acqua frena subito: un pezzo di fasciame da {n(STEEL.h * 1000, 0)} mm ha una lunghezza di
          frenata di {n(dragLength(STEEL) * 100, 0)} cm e si ferma entro un metro o due, poi affonda a{" "}
          {n(-settleSpeed(STEEL), 1)} m/s. {woodN > 0 ? `Il tavolato di coperta (${n(WOOD.h * 1000, 0)} mm, ipotesi) sale invece a ${n(settleSpeed(WOOD), 1)} m/s e arriva in superficie in circa ${n(input.axisDepth / settleSpeed(WOOD) / 60, 1)} min.` : "Lo scoppio non raggiunge il tavolato di coperta: niente legno in risalita."}{" "}
          Formule elementari di resistenza; spessori, densità e numero dei pezzi sono ipotesi e resa.</>, <><strong>Debris.</strong> Water brakes at once: a piece of plating {n(STEEL.h * 1000, 0)} mm thick has a braking length of {n(dragLength(STEEL) * 100, 0)} cm and stops within a metre or two, then sinks at {n(-settleSpeed(STEEL), 1)} m/s. {woodN > 0 ? `The deck planking (${n(WOOD.h * 1000, 0)} mm, assumed) rises instead at ${n(settleSpeed(WOOD), 1)} m/s and reaches the surface in about ${n(input.axisDepth / settleSpeed(WOOD) / 60, 1)} min.` : "The burst does not reach the deck planking: no wood rising."}{" "}Elementary drag formulas; thicknesses, densities and number of pieces are assumptions and rendering choices.</>)}
        </p>
      )}
      {result.chlorine && (
        <p>
          <strong>{L("Cloro.", "Chlorine.")}</strong>{L(" Acqua di mare sulle celle: nebbia verde-gialla sopra il pelo libero del locale batterie, più pesante dell'aria. Nessun tasso di produzione trovato: l'intensità è resa. Testimonianze: sull'U-185 (agosto 1943) il gas si formò «quickly» e i Diesel lo aspirarono; sull'U-570, con una quarantina di vasi incrinati, non ce ne fu. Soglia IDLH 10 ppm (NIOSH).", " Sea water on the cells: a yellow-green mist above the free surface of the battery compartment, heavier than air. No production rate was found: the intensity is a rendering choice. Testimony: on U-185 (August 1943) the gas formed “quickly” and the diesels sucked it in; on U-570, with some forty cracked cells, there was none. IDLH threshold 10 ppm (NIOSH).")}
        </p>
      )}
      {result.oilSlick && (
        <p>
          {L(<><strong>Nafta.</strong> Gocce di {n(OIL_DROPLET_M * 1000, 0)} mm (ipotesi) risalgono a {n(OIL_RISE_MPS * 100, 1)} cm/s:
          la chiazza compare in superficie dopo circa {n(oilRiseS(input.axisDepth) / 60, 0)} min, spesso oltre la ricostruzione.
          Gocce da 1 mm impiegherebbero il doppio, da 5 mm la metà. I rapporti ASW citano chiazze da qualche centinaio di metri,
          e avvertono che da sole non provavano l'affondamento.</>, <><strong>Oil.</strong> Droplets of {n(OIL_DROPLET_M * 1000, 0)} mm (assumed) rise at {n(OIL_RISE_MPS * 100, 1)} cm/s: the slick appears on the surface after about {n(oilRiseS(input.axisDepth) / 60, 0)} min, often beyond the reconstruction. Droplets of 1 mm would take twice as long, 5 mm ones half. ASW reports mention slicks of a few hundred metres, and warn that by themselves they did not prove a sinking.</>)}
        </p>
      )}
      {(h.tCollapse !== null || h.already) && (
        <p>
          {L(<><strong>Implosione.</strong> Compressione in {n(IMPLOSION_S * 1000, 0)} ms, poi la pulsazione dell'aria liberata:
          valori misurati per lo Scorpion (collasso a 466 m, 2,2 volte la quota di collaudo). La quota di collasso è quella del
          modello; per il VIIC la fonte primaria dà solo la quota di costruzione, 100 m. La forma del cedimento è resa.</>, <><strong>Implosion.</strong> Compression in {n(IMPLOSION_S * 1000, 0)} ms, then the pulsation of the freed air: values measured for the Scorpion (collapse at 466 m, 2.2 times test depth). The collapse depth is the model’s; for the VIIC the primary source gives only the design depth, 100 m. The shape of the failure is a rendering choice.</>)}
        </p>
      )}
      <p className="note" style={{ color: "inherit" }}>
        {L("Fonti: USNA EN400 (assetto in immersione); M.Dv. 371,181, 1940 (aria del VIIC); Jones, Cincotta & Walker, NASA 1969 (Cd); Roddy 1990, da Kıyçak e Kınacı 2023 (SUBOFF); Nordam et al. 2020 (risalita delle gocce); Rule 2018 (Scorpion); rapporti ONI su U-185 e U-570; NIOSH. Il verdetto resta l'indice del modello di danno: questa è la sua conseguenza ricostruita. Dettagli in docs/FONTI-CONSEGUENZE.md.", "Sources: USNA EN400 (submerged trim); M.Dv. 371,181, 1940 (VIIC air); Jones, Cincotta & Walker, NASA 1969 (Cd); Roddy 1990, via Kıyçak and Kınacı 2023 (SUBOFF); Nordam et al. 2020 (droplet rise); Rule 2018 (Scorpion); ONI reports on U-185 and U-570; NIOSH. The verdict remains the index of the damage model: this is its reconstructed consequence. Details in docs/FONTI-CONSEGUENZE.md (in Italian).")}
      </p>
    </div>
  );
}
