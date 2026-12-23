import { L } from "@/i18n/lang";
import { boatById } from "@/data/boats";
import { kindOf, ROOM_LABEL } from "@/render/interior/names";
import { TOWER, useVisit } from "@/render/visit";
import type { SimResult } from "@/sim/model";
import { LEVEL_LABEL } from "@/sim/model";
import { useAbisso } from "@/state/store";

/** Locali da poppa a prua: nello spaccato avvicinano la camera, in visita ci portano dentro. */
export function RoomsBar({ boatId, result }: { boatId: string; result: SimResult }) {
  const interior = useAbisso((s) => s.interior);
  const setInterior = useAbisso((s) => s.setInterior);
  const { room, go, built, torch } = useVisit();
  if (interior !== "spaccato" && interior !== "visita") return null;
  const visit = interior === "visita";
  const family = boatById(boatId).family;
  return (
    <div className="overlay-row rooms-bar">
      <div className="seg tools" role="group" aria-label={L("Locali, da poppa a prua", "Compartments, stern to bow")}>
        {result.compartments.map((c) => (
          <button key={c.id} type="button" data-on={visit && room === c.id} title={`${c.name} · ${LEVEL_LABEL[c.level]}`} onClick={() => go(c.id)}>
            <i className="swatch" data-l={c.level} /> {ROOM_LABEL[kindOf(family, c.id)]}
          </button>
        ))}
        <button type="button" data-on={visit && room === TOWER} title={L("Torretta stagna, sopra la centrale", "Conning tower, above the control room")} onClick={() => go(TOWER)}>
          {L("Torretta", "Conning tower")}
        </button>
      </div>
      <span className="rooms-hint" role="status">
        {built
          ? L(`Arredo i locali: ${built.done} di ${built.of}`, `Fitting out the compartments: ${built.done} of ${built.of}`)
          : visit
            ? torch
              ? L("Qui la luce è saltata: vai con la torcia. W S per camminare, A D per girarti", "The lights are out here: you are on torchlight. W S to walk, A D to turn")
              : L("W S per camminare, A D o trascina per girarti", "W S to walk, A D or drag to look around")
            : L("Il fianco verso di te è tolto: gira attorno per vedere l'altro", "The side facing you is removed: go round to see the other")}
      </span>
      <button type="button" className="tool" onClick={() => setInterior(visit ? "spaccato" : "visita")}>
        {visit ? L("Esci (Esc)", "Leave (Esc)") : L("Entra", "Step inside")}
      </button>
    </div>
  );
}
