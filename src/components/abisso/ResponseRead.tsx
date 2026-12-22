import { L } from "@/i18n/lang";
import { useMemo } from "react";
import { boatById } from "@/data/boats";
import type { SimInput } from "@/data/types";
import { WHIP_DAMPING, WHIP_VISUAL } from "@/render/effects/whip";
import { n, type SimResult } from "@/sim/model";
import { JET_LABEL, responseReport } from "@/sim/response";
import { plateReport, STEEL_YIELD_PA } from "@/sim/plate";
import { PlateSection } from "@/components/abisso/PlateSection";

/** Bolla, scafo e superficie: le grandezze della Fase 3b, con le fonti e le ipotesi. */
export function ResponseRead({ input, result }: { input: SimInput; result: SimResult }) {
  const boat = boatById(input.boatId);
  const rep = useMemo(() => responseReport(boat, input, result), [boat, input, result]);
  const main = [...rep.charges].sort((a, b) => a.bubble.gammaHull - b.bubble.gammaHull)[0];
  const plate = useMemo(() => plateReport(boat, result), [boat, result]);
  const nearest = [...plate.charges].sort((a, b) => b.phi - a.phi)[0];
  if (!main) {
    return (
      <div className="paper">
        <h3>{L("Bolla, scafo e superficie", "Bubble, hull and surface")}</h3>
        <p>{L("Nessuno scoppio pieno: niente bolla, niente getto, niente frusta.", "No full burst: no bubble, no jet, no whipping.")}</p>
      </div>
    );
  }
  const b = main.bubble;
  const s = rep.surface;
  return (
    <div className="paper">
      <h3>{L("Bolla, scafo e superficie", "Bubble, hull and surface")}</h3>
      <p>
        {L(<><strong>Getto.</strong> {JET_LABEL[b.regime]}. Distanza adimensionale dallo scafo γ = {n(b.gammaHull, 2)}; anisotropia
        ζ = {n(b.zetaMag, 3)} (galleggiamento {n(b.zetaBuoyancy, 3)}, scafo {n(b.zetaHull, 3)}, superficie {n(b.zetaSurface, 4)}).
        {b.jetMps !== null ? ` Velocità del getto dell'ordine di ${n(b.jetMps, 0)} m/s.` : " Fuori dal campo delle leggi di velocità."} Il
        getto non entra nell'indice di danno: è un carico concentrato in più, non calcolato.</>, <><strong>Jet.</strong> {JET_LABEL[b.regime]}. Dimensionless distance from the hull γ = {n(b.gammaHull, 2)}; anisotropy ζ = {n(b.zetaMag, 3)} (buoyancy {n(b.zetaBuoyancy, 3)}, hull {n(b.zetaHull, 3)}, surface {n(b.zetaSurface, 4)}).{b.jetMps !== null ? ` Jet speed of the order of ${n(b.jetMps, 0)} m/s.` : " Outside the range of the speed laws."} The jet does not enter the damage index: it is an additional concentrated load, not calculated.</>)}
      </p>
      <p>
        {L(<><strong>Cicli e risalita.</strong> Periodi {main.periods.map((p) => n(p, 2)).join(" · ")} s, raggi massimi{" "}
        {main.radii.map((r) => n(r, 1)).join(" · ")} m. Risalita al primo minimo {n(main.rise1, 1)} m.</>, <><strong>Cycles and rise.</strong> Periods {main.periods.map((p) => n(p, 2)).join(" · ")} s, maximum radii {main.radii.map((r) => n(r, 1)).join(" · ")} m. Rise at first minimum {n(main.rise1, 1)} m.</>)}
      </p>
      <p>
        {L(<><strong>Frusta.</strong> Primo modo dello scafo {n(rep.hull.hz, 2)} Hz (I = {n(rep.hull.inertiaM4, 2)} m⁴ del solo
        Druckkörper, massa virtuale {n(rep.hull.virtualMassKg / 1000, 0)} t); bolla {n(rep.bubbleHz, 2)} Hz, rapporto{" "}
        {n(rep.ratio, 2)} (1 = risonanza). Carica a {n(main.xi * 100, 0)}% della lunghezza da poppa, forma modale{" "}
        {n(main.modal, 2)} (0 ai nodi). Ampiezza: {rep.whipAmpM > 0.005 ? `${n(rep.whipAmpM * 100, 0)} cm al centro` : "trascurabile"},
        scala illustrativa, mostrata ×{WHIP_VISUAL} con smorzamento {n(WHIP_DAMPING * 100, 0)}% ipotizzato.</>, <><strong>Whipping.</strong> First hull mode {n(rep.hull.hz, 2)} Hz (I = {n(rep.hull.inertiaM4, 2)} m⁴ for the pressure hull alone, added mass {n(rep.hull.virtualMassKg / 1000, 0)} t); bubble {n(rep.bubbleHz, 2)} Hz, ratio {n(rep.ratio, 2)} (1 = resonance). Charge at {n(main.xi * 100, 0)}% of the length from the stern, mode shape {n(main.modal, 2)} (0 at the nodes). Amplitude: {rep.whipAmpM > 0.005 ? `${n(rep.whipAmpM * 100, 0)} cm amidships` : "negligible"}, illustrative scale, shown ×{WHIP_VISUAL} with an assumed damping of {n(WHIP_DAMPING * 100, 0)}%.</>)}
      </p>
      {nearest && (
        <p>
          {L(<><strong>Lamiera.</strong> Fra due ordinate (passo {n(plate.frame.m * 1000, 0)} mm,{" "}
          {plate.frame.source}) con lamiera di {n(plate.thicknessM * 1000, 1)} mm e
          acciaio St 52 ({n(STEEL_YIELD_PA / 1e6, 0)} MPa): impulso {n(nearest.impulsePaS / 1000, 1)} kPa·s, numero di danno φ ={" "}
          {n(nearest.phi, 1)}, freccia permanente {n(nearest.deflectionM * 1000, 0)} mm ({n(nearest.ratio, 1)} spessori)
          {nearest.beyond ? ", oltre il campo delle prove: solo indicativa" : ""}. È la deformazione di una piastra piana senza
          precarico idrostatico (Nurick e Martin, aggiornamento Yuen et al. 2017), estrapolata da prove su lamiere di pochi
          millimetri, con l'impulso di Cole non corretto per l'interazione acqua–lamiera. Il verdetto resta l'indice del
          modello: a quota il guscio cede per instabilità fra le ordinate, che questa formula non vede.</>, <><strong>Plating.</strong> Between two frames (spacing {n(plate.frame.m * 1000, 0)} mm, {plate.frame.source}) with {n(plate.thicknessM * 1000, 1)} mm plating in St 52 steel ({n(STEEL_YIELD_PA / 1e6, 0)} MPa): impulse {n(nearest.impulsePaS / 1000, 1)} kPa·s, damage number φ = {n(nearest.phi, 1)}, permanent deflection {n(nearest.deflectionM * 1000, 0)} mm ({n(nearest.ratio, 1)} thicknesses){nearest.beyond ? ", beyond the range of the tests: indicative only" : ""}. This is the deformation of a flat plate without hydrostatic preload (Nurick and Martin, updated by Yuen et al. 2017), extrapolated from tests on sheets a few millimetres thick, with Cole’s impulse not corrected for water–plate interaction. The verdict remains the model’s index: at depth the shell fails by buckling between frames, which this formula does not see.</>)}
        </p>
      )}
      {nearest && nearest.deflectionM > 0.001 && (
        <PlateSection frameM={plate.frame.m} thicknessM={plate.thicknessM} deflectionM={nearest.deflectionM} beyond={nearest.beyond} />
      )}
      {s && (
        <p>
          {L(<><strong>Superficie.</strong> Profondità / Rmax = {n(s.ratio, 1)}: {s.kind}. Velocità iniziale della cupola{" "}
          {n(s.domeMps, 1)} m/s.</>, <><strong>Surface.</strong> Depth / Rmax = {n(s.ratio, 1)}: {s.kind}. Initial speed of the dome {n(s.domeMps, 1)} m/s.</>)}
        </p>
      )}
      <p className="note" style={{ color: "inherit" }}>
        {L("Fonti: Supponen et al. 2016 e Subramanian et al. 2024 (getto); Riley 2010 e Brainard 2015 (cicli e risalita; il √W è ricostruito confrontando le due); Yin et al. 2014, Stettler 1995, Vernon 1986 (frusta); Mellor 1986 da Young 1971 (superficie); Yuen et al. 2017, ONI 1941 e rapporti di Portsmouth 1946 (lamiera e ordinate), Wierzbicki 1999 (petali). Dettagli in docs/FONTI-RISPOSTA.md e docs/FONTI-LAMIERA.md.", "Sources: Supponen et al. 2016 and Subramanian et al. 2024 (jet); Riley 2010 and Brainard 2015 (cycles and rise; the √W is reconstructed by comparing the two); Yin et al. 2014, Stettler 1995, Vernon 1986 (whipping); Mellor 1986 after Young 1971 (surface); Yuen et al. 2017, ONI 1941 and Portsmouth reports 1946 (plating and frames), Wierzbicki 1999 (petalling). Details in docs/FONTI-RISPOSTA.md and docs/FONTI-LAMIERA.md (in Italian).")}
      </p>
    </div>
  );
}
