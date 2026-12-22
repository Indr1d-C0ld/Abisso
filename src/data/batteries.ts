import { L } from "@/i18n/lang";
import type { Family } from "@/data/types";

/**
 * Celle e capacità: tabella AFA 1935–1945 come riportata da uboat.net
 * (technical/batteries.htm). Non è un collaudo di questo studio.
 * Il VIIC tardo del manuale US Navy è la 33 MAL 800 W, 2×62, 9 160 Ah
 * a 20 ore; i battelli di metà guerra portavano ancora le 27 MAK.
 */
export const BATTERY_BOOK: Record<
  Family,
  { cells: number; groups: string; catalog: string; place: string }
> = {
  II: {
    cells: 62,
    groups: L("un solo gruppo da 62 celle", "a single bank of 62 cells"),
    catalog: L("7 160 Ah (36 MAK 580) o 8 380 Ah (44 MAL 570)", "7,160 Ah (36 MAK 580) or 8,380 Ah (44 MAL 570)"),
    place: L("Un solo banco, a prua della centrale. Non esiste un secondo gruppo da cui attingere.", "One bank only, forward of the control room. There is no second one to draw on."),
  },
  VII: {
    cells: 124,
    groups: L("due gruppi da 62 celle", "two banks of 62 cells"),
    catalog: L("da 6 940 Ah (27 MAK 740) a 9 160 Ah (33 MAL 800 W)", "from 6,940 Ah (27 MAK 740) to 9,160 Ah (33 MAL 800 W)"),
    place:
      L("Un gruppo sotto gli alloggi di poppa, uno sotto quelli di prua. Nel manuale del VIIC la batteria 1 è dei sottufficiali, la 2 degli ufficiali. Stanno su cavalletti di ferro, sotto il pagliolato, con un condotto di aspirazione su ogni cella.", "One bank under the after accommodation, one under the forward one. In the VIIC manual battery 1 belongs to the petty officers, battery 2 to the officers. They stand on iron trestles, under the floor plates, with an extraction duct on every cell."),
  },
  IX: {
    cells: 124,
    groups: L("due gruppi da 62 celle", "two banks of 62 cells"),
    catalog: L("fino a 11 300 Ah con la 44 MAL 740 sui IXC", "up to 11,300 Ah with the 44 MAL 740 on the IXC"),
    place: L("Come sul VII: due banchi sotto gli alloggi. Sui IXC tardi la cella è più grande, non il numero.", "As on the VII: two banks under the accommodation. On late IXCs the cell is larger, not the number."),
  },
  XB: {
    cells: 248,
    groups: L("248 celle, il doppio di un VII", "248 cells, twice a VII"),
    catalog: L("18 220 Ah, cella 33 MAL 800", "18,220 Ah, cell 33 MAL 800"),
    place:
      L("Il catalogo è del battello. In questo modello l’unico tratto marcato come batterie è la centrale: se cede, il conto le perde tutte. I pozzi mina non sono accumulatori.", "The catalogue figure is for the boat. In this model the only section marked as batteries is the control room: if it fails, the count loses them all. The mine shafts are not batteries."),
  },
  XXI: {
    cells: 372,
    groups: L("372 celle, il triplo di un VII", "372 cells, three times a VII"),
    catalog: L("33 900 Ah, cella 44 MAL 740", "33,900 Ah, cell 44 MAL 740"),
    place:
      L("Nel lobo inferiore dell’otto, non sotto le cuccette di un VII. Il modello le divide nei due tratti di prua e di poppa. È questa riserva, più della lamiera, che fa il battello da immersione.", "In the lower lobe of the eight, not under the bunks as on a VII. The model divides them between the forward and after sections. It is this reserve, more than the plating, that makes it a true submarine."),
  },
};

export type BatteryState = "integro" | "scossa" | "cloro" | "perso";

export type BatteryBank = {
  id: string;
  name: string;
  state: BatteryState;
  /** Frazione di questo gruppo ancora contata in uso. */
  left: number;
  sentence: string;
};

export type BatteryReport = {
  cells: number;
  groups: string;
  catalog: string;
  place: string;
  /** Frazione della capacità di catalogo ancora in uso, per convenzione. */
  left: number;
  chlorine: boolean;
  summary: string;
  banks: BatteryBank[];
};

const SENTENCE: Record<BatteryState, string> = {
  integro: L("Vasetti in piedi, acido dentro. Questo gruppo non entra nel conto.", "Cells upright, acid inside. This bank does not enter the count."),
  scossa:
    L("La scossa può fessurare i vasetti e allentare le sbarre senza aprire la lamiera. Acido in sentina, possibili corti. Niente cloro finché non arriva acqua di mare. Convenzione: metà del gruppo ancora usabile, dopo aver isolato le celle rotte. Non è una misura.", "Shock can crack the cells and loosen the busbars without opening the plating. Acid in the bilge, possible short circuits. No chlorine until sea water arrives. Convention: half of the bank still usable, once the broken cells are isolated. It is not a measurement."),
  cloro:
    L("Acqua nel locale, compartimento non ancora perso. Le celle sono il punto più basso: il pozzo si bagna prima del volume abitato. I cloruri dell’acqua di mare sull’acido solforico liberano cloro. Il gruppo si stacca.", "Water in the compartment, not yet lost. The cells are the lowest point: the well gets wet before the living space. The chlorides in sea water release chlorine from the sulphuric acid. The bank is disconnected."),
  perso: L("Locale allagato o rotto. Il gruppo è perso. Il cloro non è più un rischio a parte: è già nel volume.", "Compartment flooded or ruptured. The bank is lost. Chlorine is no longer a separate danger: it is already in the space."),
};

function stateOf(level: string): BatteryState {
  if (level === "rottura" || level === "allagamento") return "perso";
  if (level === "falle") return "cloro";
  if (level === "scossa") return "scossa";
  return "integro";
}

function leftOf(state: BatteryState) {
  if (state === "integro") return 1;
  if (state === "scossa") return 0.5;
  return 0;
}

export function batteryReport(
  family: Family,
  compartments: { id: string; name: string; level: string; battery: boolean }[],
): BatteryReport {
  const book = BATTERY_BOOK[family];
  const flagged = compartments.filter((c) => c.battery);
  const banks: BatteryBank[] = flagged.map((c) => {
    const state = stateOf(c.level);
    return { id: c.id, name: c.name, state, left: leftOf(state), sentence: SENTENCE[state] };
  });
  const left = banks.length ? banks.reduce((s, b) => s + b.left, 0) / banks.length : 1;
  const chlorine = banks.some((b) => b.state === "cloro" || b.state === "perso");
  const shocked = banks.some((b) => b.state === "scossa");
  const summary = summaryOf(left, chlorine, shocked, banks.length);
  return {
    cells: book.cells,
    groups: book.groups,
    catalog: book.catalog,
    place: book.place,
    left,
    chlorine,
    summary,
    banks,
  };
}

function summaryOf(left: number, chlorine: boolean, shocked: boolean, nBanks: number) {
  if (!chlorine && !shocked) {
    return L("Nessun gruppo è stato toccato. L’autonomia elettrica di catalogo resta intera.", "No bank has been touched. The catalogue electric endurance is intact.");
  }
  if (chlorine && left <= 0.05) {
    return nBanks > 1
      ? L("Non resta un gruppo isolabile. Niente propulsione in immersione, e le pompe elettriche si fermano. L’emersione d’emergenza è aria compressa: non passa dalle batterie. Se il battello è appesantito dall’acqua, l’aria da sola può non bastare. Il cloro, più pesante dell’aria, sta nel pozzo e poi nel locale. Nelle cacce lunghe ha fatto venire a galla scafi che tenevano ancora. Qui non cambia da solo il verdetto: sta accanto.", "No bank is left that can be isolated. No submerged propulsion, and the electric pumps stop. Emergency surfacing uses compressed air: it does not depend on the batteries. If the boat is heavy with water, air alone may not be enough. Chlorine, heavier than air, stays in the well and then in the compartment. In long hunts it brought to the surface hulls that were still holding. Here it does not change the verdict by itself: it stands beside it.")
      : L("L’unico gruppo è da staccare. Non resta propulsione elettrica e non c’è un secondo banco. L’aria compressa può ancora soffiare le zavorre. Il cloro non ribalta da solo il verdetto dello scafo: lo affianca.", "The only bank has to be disconnected. No electric propulsion is left and there is no second bank. Compressed air can still blow the ballast tanks. Chlorine does not overturn the hull verdict by itself: it stands beside it.");
  }
  if (chlorine && left >= 0.4) {
    return L("Un gruppo va isolato, per il cloro. L’altro tiene: l’autonomia in immersione si dimezza circa, e le pompe possono ancora attingere al banco sano. Il gas resta nel pozzo del gruppo perso. Non è, da solo, la perdita del battello.", "One bank must be isolated because of the chlorine. The other holds: submerged endurance is roughly halved, and the pumps can still draw on the sound bank. The gas stays in the well of the lost bank. By itself, this is not the loss of the boat.");
  }
  if (chlorine) {
    return L("Acqua sulle celle, e una parte della capacità ancora in piedi. Si isola ciò che bagna. Il cloro è più pesante dell’aria. Il verdetto qui sopra resta quello dello scafo.", "Water on the cells, and part of the capacity still standing. Whatever is wet gets isolated. Chlorine is heavier than air. The verdict above remains that of the hull.");
  }
  return L("Scossa sui vasetti, locali ancora asciutti. Niente cloro. Si perde una parte di capacità, non la barca. La metà residua è una convenzione, non un conteggio di celle rotte.", "Cells shaken, compartments still dry. No chlorine. Part of the capacity is lost, not the boat. The remaining half is a convention, not a count of broken cells.");
}
