import { L } from "@/i18n/lang";
import type { Boat, CompDef } from "@/data/types";

/*
 * Posizione delle paratie, frazioni del corpo resistente da poppa (docs/FONTI-INTERNI.md).
 *  VII  M.Dv. 371/181: ordinate 16½, 29, 39, 50½, 63 di 80; metri letti sul piano generale.
 *       I locali sono sei: motori elettrici, compressori e tubo di poppa stanno insieme.
 *  IX   Skizzenbuch IXC/41, tavole 6–8: ordinate 15½, 24, 38, 48, 56½, 66½ da −½ a 83½.
 *  XB   M.Dv. 371/184: ordinate 13½, 22, 35½, 45½, 55½, 70½ di 89.
 *  XXI  lunghezza delle otto sezioni di cantiere: 12,7 10,0 8,4 5,2 7,6 12,0 6,8 14,0 m.
 *  II   ricostruite: nessun piano trovato.
 * Rastremazione (phTaper): letta sui piani per VII e IX, ricostruita per gli altri.
 */
const VII: CompDef[] = [
  { id: "poppa", name: L("Camera di poppa e motori elettrici", "Motor room and stern tube"), a: 0, b: 0.202, systems: [L("due motori elettrici", "two electric motors"), L("quadri di propulsione", "propulsion switchboards"), L("tubo di poppa", "stern torpedo tube"), L("timone", "rudder"), L("asse portaelica", "propeller shaft")] },
  { id: "diesel", name: L("Sala diesel", "Diesel room"), a: 0.202, b: 0.347, systems: [L("due diesel", "two diesels"), L("compressore", "compressor"), L("frizioni", "clutches")] },
  { id: "batt-pp", name: L("Alloggi e batteria di poppa", "After accommodation and battery"), a: 0.347, b: 0.465, systems: [L("batteria poppiera", "after battery"), L("cucina", "galley"), L("cuccette", "bunks")], battery: true },
  { id: "centrale", name: L("Centrale", "Control room"), a: 0.465, b: 0.606, systems: [L("timoni di profondità", "hydroplanes"), L("valvole", "valves"), L("periscopio", "periscope"), L("pompe di sentina", "bilge pumps")] },
  { id: "batt-pr", name: L("Alloggi e batteria di prua", "Forward accommodation and battery"), a: 0.606, b: 0.77, systems: [L("batteria prodiera", "forward battery"), L("cuccette ufficiali", "officers’ bunks")], battery: true },
  { id: "prua", name: L("Camera di lancio prodiera", "Forward torpedo room"), a: 0.77, b: 1, systems: [L("quattro tubi di prua", "four bow tubes"), L("siluri di riserva", "spare torpedoes")] },
];

const II: CompDef[] = [
  { id: "poppa", name: L("Poppa e motori elettrici", "Stern and electric motors"), a: 0, b: 0.18, systems: [L("due assi", "two shafts"), L("motori elettrici", "electric motors"), L("timone", "rudder")] },
  { id: "diesel", name: L("Sala diesel", "Diesel room"), a: 0.18, b: 0.42, systems: [L("due diesel piccoli", "two small diesels")] },
  { id: "centrale", name: L("Centrale", "Control room"), a: 0.42, b: 0.64, systems: [L("timoni", "hydroplanes"), L("periscopio", "periscope"), L("pompe", "pumps")] },
  { id: "batt-pr", name: L("Alloggi e batteria", "Accommodation and battery"), a: 0.64, b: 0.84, systems: [L("batteria unica", "single battery"), L("cuccette", "bunks")], battery: true },
  { id: "prua", name: L("Camera di lancio", "Torpedo room"), a: 0.84, b: 1, systems: [L("tre tubi di prua", "three bow tubes")] },
];

const IX: CompDef[] = [
  { id: "poppa", name: L("Camera di lancio poppiera", "After torpedo room"), a: 0, b: 0.19, systems: [L("due tubi di poppa", "two stern torpedo tubes"), L("timoni", "rudders")] },
  { id: "elettrici", name: L("Sala motori elettrici", "Motor room"), a: 0.19, b: 0.293, systems: [L("due motori elettrici", "two electric motors"), L("quadri di propulsione", "propulsion switchboards")] },
  { id: "diesel", name: L("Sala diesel", "Diesel room"), a: 0.293, b: 0.461, systems: [L("due diesel", "two diesels"), L("frizioni", "clutches")] },
  { id: "centrale", name: L("Centrale", "Control room"), a: 0.461, b: 0.576, systems: [L("controllo assetto", "trim control"), L("periscopi", "periscopes"), L("pompe di sentina", "bilge pumps")] },
  { id: "batt-pp", name: L("Ufficiali e batteria 1", "Officers and battery 1"), a: 0.576, b: 0.673, systems: [L("batteria 1", "battery 1"), L("comandante, idrofoni e radio", "captain, hydrophones and radio"), L("quadrato", "wardroom")], battery: true },
  { id: "batt-pr", name: L("Sottufficiali e batteria 2", "Petty officers and battery 2"), a: 0.673, b: 0.798, systems: [L("batteria 2", "battery 2"), L("cucina", "galley"), L("cuccette", "bunks")], battery: true },
  { id: "prua", name: L("Camera di lancio prodiera", "Forward torpedo room"), a: 0.798, b: 1, systems: [L("quattro tubi di prua", "four bow tubes"), L("riserve", "reloads")] },
];

const XB: CompDef[] = [
  { id: "poppa", name: L("Camera di lancio poppiera", "After torpedo room"), a: 0, b: 0.153, systems: [L("due tubi di poppa", "two stern torpedo tubes"), L("timoni", "rudders")] },
  { id: "elettrici", name: L("Sala motori elettrici", "Motor room"), a: 0.153, b: 0.249, systems: [L("due motori elettrici", "two electric motors"), L("quadri di propulsione", "propulsion switchboards")] },
  { id: "diesel", name: L("Sala diesel", "Diesel room"), a: 0.249, b: 0.401, systems: [L("due diesel", "two diesels"), L("frizioni", "clutches")] },
  { id: "batt-pp", name: L("Sottufficiali e batteria 1", "Petty officers and battery 1"), a: 0.401, b: 0.514, systems: [L("batteria 1", "battery 1"), L("cucina", "galley"), L("cuccette", "bunks")], battery: true },
  { id: "centrale", name: L("Centrale", "Control room"), a: 0.514, b: 0.627, systems: [L("controllo", "control station"), L("periscopio", "periscope"), L("pompe di sentina", "bilge pumps")] },
  { id: "batt-pr", name: L("Alloggi e batteria 2", "Accommodation and battery 2"), a: 0.627, b: 0.797, systems: [L("batteria 2", "battery 2"), L("comandante, idrofoni e radio", "captain, hydrophones and radio"), L("cuccette", "bunks")], battery: true },
  { id: "mine-pr", name: L("Locale mine di prua", "Forward mine room"), a: 0.797, b: 1, systems: [L("sei pozzi mina verticali", "six vertical mine shafts"), L("casse di assetto", "trim tanks"), L("nessun tubo di prua", "no bow torpedo tube")] },
];

const XXI: CompDef[] = [
  { id: "poppa", name: L("Poppa", "Stern"), a: 0, b: 0.0725, systems: [L("timoni", "rudders"), L("due assi", "two shafts"), L("nessun tubo di poppa", "no stern torpedo tube")] },
  { id: "elettrici", name: L("Sala motori elettrici", "Motor room"), a: 0.0725, b: 0.239, systems: [L("motori principali", "main motors"), L("motori di silenzio", "silent-running motors")] },
  { id: "diesel", name: L("Sala diesel", "Diesel room"), a: 0.239, b: 0.379, systems: [L("due diesel sovralimentati", "two supercharged diesels")] },
  { id: "batt-pp", name: L("Equipaggio e batterie di poppa", "Crew and after batteries"), a: 0.379, b: 0.466, systems: [L("accumuli nel lobo inferiore", "batteries in the lower lobe")], battery: true },
  { id: "centrale", name: L("Centrale", "Control room"), a: 0.466, b: 0.593, systems: [L("controllo", "control station"), L("idrofoni a schiera", "array hydrophones"), "schnorchel"] },
  { id: "batt-pr", name: L("Alloggi e batterie di prua", "Accommodation and forward batteries"), a: 0.593, b: 0.793, systems: [L("accumuli, capacità circa tripla rispetto al VII", "batteries, about three times the capacity of a VII")], battery: true },
  { id: "prua", name: L("Camera di lancio", "Torpedo room"), a: 0.793, b: 1, systems: [L("sei tubi di prua", "six bow tubes"), L("ricarica rapida", "rapid reload")] },
];

const srcHull = [
  L("Eberhard Rössler, dati di lamiera e quote di progetto del Tipo VII come citati nella discussione tecnica Marinearchiv.", "Eberhard Rössler, plating data and design depths of the Type VII as quoted in the Marinearchiv technical discussion."),
  L("Gröner, German Warships, e le schede tecniche correnti (uboat.net e sintesi navali) per dislocamenti e dimensioni.", "Gröner, German Warships, and current technical records (uboat.net and naval summaries) for displacements and dimensions."),
];

export const BOATS: Boat[] = [
  {
    id: "ii-b",
    name: L("Tipo IIB", "Type IIB"),
    klass: "IIB",
    family: "II",
    historical: false,
    loa: 42.7,
    beam: 4.08,
    draft: 3.9,
    phLength: 32,
    phKnown: false,
    phDiameter: 3.5,
    phTaper: { aftM: 6, aftK: 0.55, foreM: 7, foreK: 0.62 },
    plateMm: 15.5,
    collapseM: 150,
    constructionM: 80,
    testM: 100,
    dispSurf: 279,
    dispSub: 328,
    speedSurf: 13,
    speedSub: 7,
    rangeNm: 3100,
    rangeKn: 8,
    rangeSubNm: 43,
    crew: "25",
    tubes: L("3 a prua", "3 bow tubes"),
    power: L("due diesel, due assi", "two diesels, two shafts"),
    bowFine: 0.22,
    sternFine: 0.16,
    towerAt: 0.56,
    towerL: 2.8,
    towerW: 1.15,
    towerH: 2.1,
    twin: true,
    deckGun: false,
    plateNote: L("15,5 mm è il valore circolato per il Tipo II nelle discussioni d'archivio. Non è una misura di cantiere allegata a questo studio.", "15.5 mm is the figure in circulation for the Type II in archive discussions. It is not a yard measurement attached to this study."),
    depthNote: L("Collasso a 150 m: stima di lavoro. Le sintesi danno una quota operativa intorno agli 80 m, molto sotto i Tipo VII.", "Collapse at 150 m: a working estimate. Summaries give an operating depth of around 80 m, far less than the Type VIIs."),
    blurb:
      L("Battello costiero della prima generazione ricostruita. Uno scafo solo, tre tubi, autonomia da Mare del Nord. Non è un VII in miniatura: il corpo resistente è più piccolo e la riserva rispetto al collasso si consuma prima. In acqua alta, a parità di carica, è il più esposto dei battelli di questo archivio.", "A coastal boat from the first generation of rearmament. A single hull, three tubes, North Sea endurance. It is not a miniature VII: the pressure hull is smaller and the margin to collapse is used up sooner. At depth, for the same charge, it is the most exposed boat in this archive."),
    sources: srcHull,
    compartments: II,
  },
  {
    id: "vii-b",
    name: L("Tipo VIIB", "Type VIIB"),
    klass: "VIIB",
    family: "VII",
    historical: false,
    loa: 66.5,
    beam: 6.2,
    draft: 4.74,
    phLength: 48.8,
    phKnown: true,
    phDiameter: 4.7,
    phTaper: { aftM: 10, aftK: 0.58, foreM: 10.5, foreK: 0.72 },
    plateMm: 22,
    collapseM: 200,
    constructionM: 100,
    testM: 150,
    dispSurf: 753,
    dispSub: 857,
    speedSurf: 17.7,
    speedSub: 8,
    rangeNm: 8700,
    rangeKn: 10,
    rangeSubNm: 90,
    crew: "44–48",
    tubes: L("4 a prua, 1 a poppa, fino a 14 siluri", "4 bow tubes, 1 stern, up to 14 torpedoes"),
    power: L("due diesel, due elettrici, due assi, circa 2800 / 750 PS", "two diesels, two electric motors, two shafts, about 2800 / 750 PS"),
    bowFine: 0.24,
    sternFine: 0.14,
    towerAt: 0.534,
    towerL: 4.2,
    towerW: 1.45,
    towerH: 2.55,
    twin: true,
    deckGun: true,
    plateNote: L("Lamiera assunta uguale al VIIC (22 mm, misura di guerra sull'U-570). Le fonti usate qui non isolano lo spessore del VIIB.", "Plating assumed equal to the VIIC (22 mm, wartime measurement on U-570). The sources used here do not single out the thickness of the VIIB."),
    depthNote: L("Collasso posto a 200 m, la cifra delle sintesi anglosassoni. Per il VIIC il modello usa invece i 250 m di calcolo attribuiti a Rössler.", "Collapse set at 200 m, the figure in English-language summaries. For the VIIC the model uses instead the calculated 250 m attributed to Rössler."),
    blurb:
      L("Il VII della «prima stagione felice»: più nafta del VIIA, cinque tubi, cannone da 88 mm sul ponte. Prien, Kretschmer e Schepke uscirono su scafi di questo tipo. Rispetto al VIIC il modello lo tratta come un fasciame simile con meno riserva di quota.", "The VII of the first “happy time”: more fuel than the VIIA, five tubes, an 88 mm gun on deck. Prien, Kretschmer and Schepke sailed in hulls of this type. Compared with the VIIC, the model treats it as similar plating with less depth in reserve."),
    sources: srcHull,
    compartments: VII,
  },
  {
    id: "vii-c",
    name: L("Tipo VIIC", "Type VIIC"),
    klass: "VIIC",
    family: "VII",
    historical: false,
    loa: 67.1,
    beam: 6.2,
    draft: 4.74,
    phLength: 50.5,
    phKnown: true,
    phDiameter: 4.7,
    phTaper: { aftM: 10.5, aftK: 0.58, foreM: 11, foreK: 0.72 },
    plateMm: 22,
    collapseM: 250,
    constructionM: 100,
    testM: 150,
    dispSurf: 769,
    dispSub: 871,
    speedSurf: 17.7,
    speedSub: 7.6,
    rangeNm: 8500,
    rangeKn: 10,
    rangeSubNm: 80,
    crew: "44–52",
    tubes: L("4 a prua, 1 a poppa, 14 siluri", "4 bow tubes, 1 stern, 14 torpedoes"),
    power: L("due diesel 2800–3200 PS, due elettrici circa 750 PS", "two diesels 2800–3200 PS, two electric motors about 750 PS"),
    bowFine: 0.24,
    sternFine: 0.14,
    towerAt: 0.534,
    towerL: 4.3,
    towerW: 1.45,
    towerH: 2.55,
    twin: true,
    deckGun: true,
    plateNote: L("22 mm a centro scafo (16 mm alle estremità), acciaio St 52, corpo resistente 50,50 × 4,70 m: misure su U-570 catturato (ONI 1941, C.B. 4318 del 1943). Il manuale tedesco del 1940 (M.Dv. 371/181) dà invece 18,5 mm per il cilindro e 16 per i coni: due fonti primarie in disaccordo. Il modello tiene la misura sul battello, la stessa della stima della Royal Navy con cui è tarato. È il riferimento strutturale dell'intero modello.", "22 mm amidships (16 mm at the ends), St 52 steel, pressure hull 50.50 × 4.70 m: measured on the captured U-570 (ONI 1941, C.B. 4318 of 1943). The German manual of 1940 (M.Dv. 371/181) gives instead 18.5 mm for the cylinder and 16 for the cones: two primary sources in disagreement. The model keeps the measurement taken on the boat, the same as in the Royal Navy estimate it is tuned on. This is the structural reference for the whole model."),
    depthNote:
      L("Rössler, come riportato in sede d'archivio: quota di progetto 100 m, prova 150 m, distruzione di calcolo 250 m. Molte sintesi in inglese scrivono «crush depth 200 m»: è la cifra dottrinale, non quella di calcolo. Il modello usa 250 m e lo dice.", "Rössler, as reported in archive discussions: design depth 100 m, test 150 m, calculated destruction 250 m. Many English summaries write “crush depth 200 m”: that is the doctrinal figure, not the calculated one. The model uses 250 m and says so."),
    blurb:
      L("Lo scafo della Battaglia dell'Atlantico. Casette laterali, torre a gradino, Druckkörper cilindrico con estremità coniche. Il cannone da 88 lasciò il ponte quando l'aereo divenne il vero avversario; dal 1944 molti ricevettero schnorchel e Wintergarten. La velocità reale calava con le incrostazioni e con il peso delle armi antiaeree.", "The hull of the Battle of the Atlantic. Saddle tanks, stepped tower, cylindrical pressure hull with conical ends. The 88 left the deck when aircraft became the real opponent; from 1944 many received a schnorchel and Wintergarten. Actual speed dropped with fouling and with the weight of the anti-aircraft guns."),
    sources: [...srcHull, L("Piano generale US Navy, David Taylor Model Basin, rilievo legato all'U-570 (dominio pubblico).", "US Navy general arrangement, David Taylor Model Basin, survey connected with U-570 (public domain).")],
    compartments: VII,
  },
  {
    id: "vii-c41",
    name: L("Tipo VIIC/41", "Type VIIC/41"),
    klass: "VIIC/41",
    family: "VII",
    historical: false,
    loa: 67.2,
    beam: 6.2,
    draft: 4.8,
    phLength: 50.5,
    phKnown: true,
    phDiameter: 4.7,
    phTaper: { aftM: 10.5, aftK: 0.58, foreM: 11, foreK: 0.72 },
    plateMm: 24.5,
    collapseM: 300,
    constructionM: 120,
    testM: 180,
    dispSurf: 759,
    dispSub: 860,
    speedSurf: 17,
    speedSub: 7.6,
    rangeNm: 8500,
    rangeKn: 10,
    rangeSubNm: 80,
    crew: "44–52",
    tubes: L("4 a prua, 1 a poppa", "4 bow tubes, 1 stern"),
    power: L("come il VIIC, con alleggerimenti per pagare la lamiera", "as the VIIC, lightened to pay for the plating"),
    bowFine: 0.24,
    sternFine: 0.14,
    towerAt: 0.534,
    towerL: 4.3,
    towerW: 1.45,
    towerH: 2.45,
    twin: true,
    deckGun: true,
    plateNote: L("Ricostruito: le sintesi da Rössler danno 21 mm contro 18,5 del VIIC, cioè +2,5 mm. Applicato alla misura di guerra del VIIC (22 mm) dà 24,5 mm. Nessuna misura diretta di un /41 trovata.", "Reconstructed: summaries from Rössler give 21 mm against the VIIC’s 18.5, i.e. +2.5 mm. Applied to the wartime measurement of the VIIC (22 mm) this gives 24.5 mm. No direct measurement of a /41 was found."),
    depthNote: L("Progetto 120 m, prova 180 m, distruzione di calcolo 300 m (Rössler). Le sintesi popolari spesso si fermano a 250 m.", "Design 120 m, test 180 m, calculated destruction 300 m (Rössler). Popular summaries often stop at 250 m."),
    blurb:
      L("Un VIIC a cui hanno tolto peso per ispessire il corpo resistente. Stessa sagoma, altra riserva. A quota operativa la differenza si vede; vicino ai 200 m diventa netta, perché il VIIC è già nel tratto ripido della curva di precarico e il /41 no.", "A VIIC that gave up weight for a thicker pressure hull. Same outline, different reserve. At operating depth the difference shows; near 200 m it becomes sharp, because the VIIC is already on the steep part of the preload curve and the /41 is not."),
    sources: srcHull,
    compartments: VII,
  },
  {
    id: "ix-b",
    name: L("Tipo IXB", "Type IXB"),
    klass: "IXB",
    family: "IX",
    historical: false,
    loa: 76.5,
    beam: 6.76,
    draft: 4.7,
    phLength: 56,
    phKnown: false,
    phDiameter: 4.4,
    phTaper: { aftM: 12.5, aftK: 0.48, foreM: 11, foreK: 0.54 },
    plateMm: 18,
    collapseM: 230,
    constructionM: 100,
    testM: 150,
    dispSurf: 1051,
    dispSub: 1178,
    speedSurf: 18.2,
    speedSub: 7.3,
    rangeNm: 12000,
    rangeKn: 10,
    rangeSubNm: 64,
    crew: "48–56",
    tubes: L("4 a prua, 2 a poppa, fino a 22 siluri", "4 bow tubes, 2 stern, up to 22 torpedoes"),
    power: L("due diesel, circa 4400 PS complessivi in alcune installazioni; elettrici più modesti", "two diesels, about 4400 PS in all in some installations; more modest electric motors"),
    bowFine: 0.22,
    sternFine: 0.15,
    towerAt: 0.514,
    towerL: 4.6,
    towerW: 1.55,
    towerH: 2.6,
    twin: true,
    deckGun: true,
    plateNote: L("Assunta uguale al IXC/40 misurato a Portsmouth nel 1946 (18 mm, 16 alle estremità). Le sintesi d'archivio dicevano 18,5. Diametro del Druckkörper 4,40 m, assunto uguale al IXC/40 del rapporto 1946 (prima il modello usava 4,90 m, una stima di inviluppo).", "Assumed equal to the IXC/40 measured at Portsmouth in 1946 (18 mm, 16 at the ends). Archive summaries said 18.5. Pressure hull diameter 4.40 m, assumed equal to the IXC/40 of the 1946 report (the model previously used 4.90 m, an envelope estimate)."),
    depthNote: L("Collasso 230 m: stima di questo studio, a parità di acciaio e con una lamiera più sottile del VII in proporzione al diametro. Non è una cifra di cantiere.", "Collapse 230 m: an estimate of this study, for the same steel and plating thinner than the VII’s in proportion to the diameter. It is not a yard figure."),
    blurb:
      L("Il battello oceanico della prima campagna americana. Più lungo del VII, due tubi a poppa, nafta per restare settimane al largo. La lamiera, più sottile in proporzione al diametro, alza la tensione circonferenziale: il modello lo fa pagare, con franchezza, come stima.", "The ocean-going boat of the first American campaign. Longer than the VII, two stern tubes, fuel to stay out for weeks. The plating, thinner in proportion to the diameter, raises the hoop stress: the model charges for it, frankly, as an estimate."),
    sources: srcHull,
    compartments: IX,
  },
  {
    id: "ix-c",
    name: L("Tipo IXC", "Type IXC"),
    klass: "IXC",
    family: "IX",
    historical: false,
    loa: 76.76,
    beam: 6.76,
    draft: 4.7,
    phLength: 58.8,
    phKnown: true,
    phDiameter: 4.4,
    phTaper: { aftM: 12.9, aftK: 0.48, foreM: 11.3, foreK: 0.54 },
    plateMm: 18,
    collapseM: 230,
    constructionM: 100,
    testM: 150,
    dispSurf: 1120,
    dispSub: 1232,
    speedSurf: 18.3,
    speedSub: 7.3,
    rangeNm: 13450,
    rangeKn: 10,
    rangeSubNm: 63,
    crew: "48–56",
    tubes: L("4 a prua, 2 a poppa, 22 siluri", "4 bow tubes, 2 stern, 22 torpedoes"),
    power: L("due diesel MAN, due elettrici", "two MAN diesels, two electric motors"),
    bowFine: 0.22,
    sternFine: 0.15,
    towerAt: 0.514,
    towerL: 4.8,
    towerW: 1.55,
    towerH: 2.6,
    twin: true,
    deckGun: true,
    plateNote: L("18 mm, assunti uguali al IXC/40 misurato a Portsmouth nel 1946. Corpo resistente di 58,8 m: 84 ordinate a 0,7 m nello Skizzenbuch del IXC/41.", "18 mm, assumed equal to the IXC/40 measured at Portsmouth in 1946. Pressure hull 58.8 m long: 84 frame spaces of 0.7 m in the IXC/41 Skizzenbuch."),
    depthNote: L("Collasso 230 m, stima. Vedi Tipo IXB.", "Collapse 230 m, estimate. See Type IXB."),
    blurb:
      L("Il Tipo IX di mezzo oceano: autonomia oltre 13 000 miglia a 10 nodi. U-505, catturato nel 1944, è di questa classe. In immersione non è più veloce di un VII: la massa serve per il combustibile e i siluri, non per la fuga.", "The mid-ocean Type IX: a range of over 13,000 miles at 10 knots. U-505, captured in 1944, is of this class. Submerged it is no faster than a VII: the bulk is for fuel and torpedoes, not for escape."),
    sources: srcHull,
    compartments: IX,
  },
  {
    id: "ix-c40",
    name: L("Tipo IXC/40", "Type IXC/40"),
    klass: "IXC/40",
    family: "IX",
    historical: false,
    loa: 76.8,
    beam: 6.86,
    draft: 4.67,
    phLength: 58.8,
    phKnown: true,
    phDiameter: 4.4,
    phTaper: { aftM: 12.9, aftK: 0.48, foreM: 11.3, foreK: 0.54 },
    plateMm: 18,
    collapseM: 230,
    constructionM: 100,
    testM: 150,
    dispSurf: 1144,
    dispSub: 1257,
    speedSurf: 18.3,
    speedSub: 7.3,
    rangeNm: 13850,
    rangeKn: 10,
    rangeSubNm: 63,
    crew: "48–56",
    tubes: L("4 a prua, 2 a poppa", "4 bow tubes, 2 stern"),
    power: L("due diesel, due elettrici", "two diesels, two electric motors"),
    bowFine: 0.22,
    sternFine: 0.15,
    towerAt: 0.514,
    towerL: 4.8,
    towerW: 1.55,
    towerH: 2.6,
    twin: true,
    deckGun: true,
    plateNote: L("18 mm a centro scafo, 16 alle estremità, acciaio St 52: rapporto di Portsmouth Naval Shipyard 1946. Lo stesso rapporto dà il Druckkörper di 4,40 m usato qui (prima 4,90 m, stima di inviluppo).", "18 mm amidships, 16 at the ends, St 52 steel: Portsmouth Naval Shipyard report, 1946. The same report gives the 4.40 m pressure hull used here (previously 4.90 m, an envelope estimate)."),
    depthNote: L("Collasso 230 m, stima, come il IXC.", "Collapse 230 m, estimate, as for the IXC."),
    blurb:
      L("Variante tarda del IXC, quella di U-534. Per il modello di danno è quasi lo stesso scafo: conta la lamiera, il diametro e la quota, non il serbatoio in più.", "Late variant of the IXC, that of U-534. For the damage model it is almost the same hull: plating, diameter and depth count, not the extra tank."),
    sources: srcHull,
    compartments: IX,
  },
  {
    id: "xb",
    name: L("Tipo XB", "Type XB"),
    klass: "XB",
    family: "XB",
    historical: false,
    loa: 89.8,
    beam: 9.2,
    draft: 4.71,
    phLength: 70.9,
    phKnown: true,
    phDiameter: 4.9,
    phTaper: { aftM: 15, aftK: 0.5, foreM: 15, foreK: 0.5 },
    plateMm: 20.5,
    collapseM: 200,
    constructionM: 100,
    testM: 150,
    dispSurf: 1763,
    dispSub: 2177,
    speedSurf: 16.4,
    speedSub: 7,
    rangeNm: 18450,
    rangeKn: 10,
    rangeSubNm: 93,
    crew: L("circa 52", "about 52"),
    tubes: L("2 a poppa; fino a 66 mine SMA nei pozzi", "2 stern tubes; up to 66 SMA mines in the shafts"),
    power: L("due diesel, due elettrici", "two diesels, two electric motors"),
    bowFine: 0.16,
    sternFine: 0.14,
    towerAt: 0.558,
    towerL: 5,
    towerW: 1.7,
    towerH: 2.7,
    twin: true,
    deckGun: true,
    plateNote:
      L("Lamiera 20,5 mm a centro scafo (17 alle estremità), Navy Instruction 371/184; diametro del corpo resistente stimato (4,9 m). Il baglio di 9,2 m è reale ed è soprattutto casse e pozzi mina: non va letto come un Druckkörper di nove metri.", "Plating 20.5 mm amidships (17 at the ends), Navy Instruction 371/184; pressure hull diameter estimated (4.9 m). The 9.2 m beam is real and is mostly tanks and mine shafts: it should not be read as a nine-metre pressure hull."),
    depthNote: L("Collasso 200 m: stima prudente, non un dato di Rössler per questa classe.", "Collapse 200 m: a cautious estimate, not a Rössler figure for this class."),
    blurb:
      L("Posamine oceanico, fra i più grandi battelli tedeschi del conflitto. Pochi esemplari. U-234, che si arrese nel 1945 con un carico tecnico che includeva ossido di uranio, è di questo tipo. Nel modello il fasciame esterno larghissimo si lacera molto prima del corpo resistente: la nafta, qui, è quasi inevitabile.", "Ocean-going minelayer, among the largest German boats of the war. Few were built. U-234, which surrendered in 1945 with a technical cargo that included uranium oxide, is of this type. In the model the very wide outer casing tears long before the pressure hull: oil, here, is almost inevitable."),
    sources: srcHull,
    compartments: XB,
  },
  {
    id: "xxi",
    name: L("Tipo XXI", "Type XXI"),
    klass: "XXI",
    family: "XXI",
    historical: false,
    loa: 76.7,
    beam: 6.6,
    draft: 6.32,
    phLength: 60,
    phKnown: false,
    phDiameter: 5.3,
    phTaper: { aftM: 9, aftK: 0.5, foreM: 7, foreK: 0.62 },
    plateMm: 26,
    collapseM: 260,
    constructionM: 135,
    testM: 210,
    dispSurf: 1621,
    dispSub: 1819,
    speedSurf: 15.6,
    speedSub: 17.2,
    rangeNm: 15500,
    rangeKn: 10,
    rangeSubNm: 340,
    crew: "57",
    tubes: L("6 a prua, 23 siluri, nessun tubo di poppa", "6 bow tubes, 23 torpedoes, no stern tube"),
    power: L("due diesel, due elettrici principali circa 5000 PS, due motori di silenzio", "two diesels, two main electric motors about 5000 PS, two silent-running motors"),
    bowFine: 0.2,
    sternFine: 0.16,
    towerAt: 0.526,
    towerL: 14.4,
    towerW: 1.7,
    towerH: 2.35,
    twin: true,
    deckGun: false,
    plateNote:
      L("26 mm nel lobo superiore, 18 mm in quello inferiore: rapporto di Portsmouth Naval Shipyard 1946 su un XXI. Le sintesi d'archivio dicevano 23. Il modello usa 26, lo spessore del lobo superiore che rappresenta, di 5,3 m di diametro secondo lo stesso rapporto (prima 5,0 m, stima). Il Druckkörper vero è un otto: il diametro 5,3 m è il lobo superiore, non la sezione intera. La geometria 3D è un inviluppo, non quell'otto.", "26 mm in the upper lobe, 18 mm in the lower one: Portsmouth Naval Shipyard report of 1946 on a XXI. Archive summaries said 23. The model uses 26, the thickness of the upper lobe it represents, which is 5.3 m across according to the same report (previously 5.0 m, an estimate). The real pressure hull is a figure-of-eight: the 5.3 m diameter is the upper lobe, not the whole section. The 3D geometry is an envelope, not that eight."),
    depthNote:
      L("Le fonti non parlano della stessa cosa. Wikipedia elenca una test depth di 240 m. I rapporti USA del 1946 e le discussioni su Rössler descrivono un calcolo oltre i 330 m e cedimenti pratici, per saldature e tolleranze, fra 240 e 270 m, con deformazioni già verso i 300 m in prova. Il modello usa 260 m come collasso pratico.", "The sources do not speak of the same thing. Wikipedia lists a test depth of 240 m. The US reports of 1946 and the discussions of Rössler describe a calculated depth beyond 330 m and practical failures, due to welds and tolerances, between 240 and 270 m, with deformation already appearing around 300 m in tests. The model uses 260 m as practical collapse."),
    blurb:
      L("Il primo battello pensato per restare sotto. Scafo pulito, schnorchel di progetto, batterie enormi nel lobo inferiore, 17 nodi in immersione, idrofono a schiera. Arrivò tardi e male saldato. A parità di quota un XXI ben costruito resiste più di un VIIC; un XXI di serie, secondo i rapporti americani del 1946, non era il mostro che la lamiera prometteva. Il modello sta nel mezzo, e lo scrive.", "The first boat designed to stay down. Clean hull, schnorchel by design, huge batteries in the lower lobe, 17 knots submerged, array hydrophone. It came late and badly welded. At equal depth a well-built XXI withstands more than a VIIC; a production XXI, according to the American reports of 1946, was not the monster its plating promised. The model sits in between, and says so."),
    sources: [
      ...srcHull,
      L("Discussione Marinearchiv sullo spessore e sui cedimenti pratici del Tipo XXI; schede di dislocamento uboataces / sintesi tecniche.", "Marinearchiv discussion on the thickness and practical failures of the Type XXI; uboataces displacement records / technical summaries."),
    ],
    compartments: XXI,
  },
];

type Famous = {
  id: string;
  base: string;
  name: string;
  blurb: string;
  fate: string;
};

const FAMOUS: Famous[] = [
  {
    id: "u9",
    base: "ii-b",
    name: "U-9",
    blurb:
      L("Tipo IIB della prima annata. Non è l'U-9 di Weddigen, quello del 1914 e dei tre incrociatori corazzati: è un battello del riarmo, corto, da Mare del Nord. Fra i comandanti della fase iniziale ci fu Wolfgang Lüth, poi passato ai battelli oceanici e al Tipo IX.", "A Type IIB from the first year. It is not Weddigen’s U-9, the one of 1914 and the three armoured cruisers: it is a boat of the rearmament, short, for the North Sea. Among its early commanders was Wolfgang Lüth, who later moved on to ocean-going boats and the Type IX."),
    fate: L("Battello costiero; carriera poi di scuola. Non confonderlo con l'U-9 della Grande Guerra.", "Coastal boat; later a training career. Not to be confused with the U-9 of the First World War."),
  },
  {
    id: "u47",
    base: "vii-b",
    name: "U-47",
    blurb:
      L("Günther Prien. Nella notte fra il 13 e il 14 ottobre 1939 entrò a Scapa Flow e colpì la Royal Oak. È il VIIB che fissò, nell'immaginario, la sagoma del battello tedesco: torre, 88 sul ponte, quattro tubi a prua. Scomparve nel marzo 1941 nell'Atlantico. La causa — cariche, mina, avaria — non è chiusa.", "Günther Prien. On the night of 13–14 October 1939 it entered Scapa Flow and hit the Royal Oak. It is the VIIB that fixed the image of the German boat in the public mind: tower, 88 on deck, four tubes forward. It disappeared in March 1941 in the Atlantic. The cause — charges, mine, breakdown — is not settled."),
    fate: L("Scomparso nel marzo 1941. Causa discussa.", "Missing since March 1941. Cause disputed."),
  },
  {
    id: "u48",
    base: "vii-b",
    name: "U-48",
    blurb:
      L("Il battello con il maggior tonnellaggio accreditato della guerra. Comandanti, fra gli altri, Herbert Schultze, Hans-Rudolf Rösing e Heinrich Bleichrodt. Non morì in immersione: finì la carriera operativa come unità scuola e fu radiato a fine conflitto.", "The boat credited with the highest tonnage of the war. Its commanders included Herbert Schultze, Hans-Rudolf Rösing and Heinrich Bleichrodt. It did not die submerged: it ended its operational career as a training boat and was struck off at the end of the war."),
    fate: L("Radiato; non perduto in combattimento.", "Struck off; not lost in action."),
  },
  {
    id: "u99",
    base: "vii-b",
    name: "U-99",
    blurb:
      L("Otto Kretschmer, il comandante con il maggior tonnellaggio personale, e la dottrina del tiro ravvicinato in superficie di notte. Il 17 marzo 1941 fu affondato da HMS Walker, del gruppo di scorta di Macintyre. Kretschmer fu catturato. È un VIIB, non un VIIC: lo si dimentica spesso.", "Otto Kretschmer, the commander with the highest personal tonnage, and the doctrine of close-range night attack on the surface. On 17 March 1941 it was sunk by HMS Walker, of Macintyre’s escort group. Kretschmer was captured. It is a VIIB, not a VIIC: this is often forgotten."),
    fate: L("Affondato il 17 marzo 1941 da HMS Walker. Equipaggio in gran parte catturato.", "Sunk on 17 March 1941 by HMS Walker. Most of the crew captured."),
  },
  {
    id: "u100",
    base: "vii-b",
    name: "U-100",
    blurb:
      L("Joachim Schepke. Stessa notte di U-99, marzo 1941: localizzato in superficie e speronato da HMS Vanoc, che aveva uno dei primi radar di scoperta navale. Schepke morì. È uno dei primi casi in cui il radar, non la carica, decide l'attacco — e le cariche arrivano dopo.", "Joachim Schepke. Same night as U-99, March 1941: located on the surface and rammed by HMS Vanoc, which had an early surface-search radar. Schepke died. It is one of the first cases in which radar, not the charge, decides the attack — and the charges come afterwards."),
    fate: L("Affondato il 17 marzo 1941, speronato da HMS Vanoc.", "Sunk on 17 March 1941, rammed by HMS Vanoc."),
  },
  {
    id: "u96",
    base: "vii-c",
    name: "U-96",
    blurb:
      L("Heinrich Lehmann-Willenbrock. Sulla settima missione era imbarcato, come corrispondente, Lothar-Günther Buchheim: ne uscì il romanzo Das Boot, poi il film. Il battello non fu affondato in quella crociera. Fu messo fuori uso a Wilhelmshaven da un bombardamento il 30 marzo 1945.", "Heinrich Lehmann-Willenbrock. On its seventh patrol Lothar-Günther Buchheim was aboard as a war correspondent: the novel Das Boot came out of it, then the film. The boat was not sunk on that cruise. It was put out of action in Wilhelmshaven by an air raid on 30 March 1945."),
    fate: L("Radiato dopo i danni del 30 marzo 1945 a Wilhelmshaven.", "Struck off after the damage of 30 March 1945 in Wilhelmshaven."),
  },
  {
    id: "u552",
    base: "vii-c",
    name: "U-552",
    blurb:
      L("Erich Topp, l'emblema del diavolo rosso. VIIC della seconda ondata, cannone e poi sempre più contraerea. Topp lasciò il comando nel 1942. Il battello arrivò a fine guerra e fu autoaffondato.", "Erich Topp, the red devil emblem. A VIIC of the second wave, deck gun and then more and more anti-aircraft weapons. Topp left command in 1942. The boat reached the end of the war and was scuttled."),
    fate: L("Autoaffondato nel 1945.", "Scuttled in 1945."),
  },
  {
    id: "u570",
    base: "vii-c",
    name: "U-570",
    blurb:
      L("Hans-Joachim Rahmlow. Il 27 agosto 1941, a sud dell'Islanda, un Hudson del 269 Squadron lo sorprese mentre emergeva. Quattro bombe di profondità, danni leggeri: l'equipaggio, ancora verde, si arrese. Divenne HMS Graph: un VIIC in mano britannica, misurato, e una delle ragioni per cui esistono piani quotati del tipo.", "Hans-Joachim Rahmlow. On 27 August 1941, south of Iceland, a Hudson of 269 Squadron caught it as it surfaced. Four depth bombs, light damage: the crew, still green, surrendered. It became HMS Graph: a VIIC in British hands, measured, and one of the reasons why dimensioned plans of the type exist."),
    fate: L("Catturato il 27 agosto 1941. In servizio come HMS Graph.", "Captured on 27 August 1941. In service as HMS Graph."),
  },
  {
    id: "u977",
    base: "vii-c",
    name: "U-977",
    blurb:
      L("Heinz Schäffer. Dopo la resa lasciò la Norvegia e raggiunse Mar del Plata nell'agosto 1945, in immersione per lunghi tratti con lo schnorchel. Fu internato. La voce che trasportasse gerarchi è una leggenda: non ha base documentaria.", "Heinz Schäffer. After the surrender it left Norway and reached Mar del Plata in August 1945, submerged for long stretches with the schnorchel. It was interned. The rumour that it carried Nazi leaders is a legend: it has no documentary basis."),
    fate: L("Internato in Argentina, agosto 1945.", "Interned in Argentina, August 1945."),
  },
  {
    id: "u995",
    base: "vii-c41",
    name: "U-995",
    blurb:
      L("VIIC/41 sopravvissuto, poi Kaura nella marina norvegese. Dal 1972 è il memoriale di Laboe, a pochi passi da Kiel. È il riferimento visivo migliore che resti di un VII: torre tarda, niente 88, Wintergarten. La lamiera più spessa del /41 (+2,5 mm sul VIIC secondo le sintesi da Rössler) è quella che il modello tratta come /41.", "A surviving VIIC/41, later Kaura in the Norwegian navy. Since 1972 it has been the memorial at Laboe, a short way from Kiel. It is the best visual reference left for a VII: late tower, no 88, Wintergarten. The thicker plating of the /41 (+2.5 mm over the VIIC according to summaries from Rössler) is what the model treats as /41."),
    fate: L("Memoriale a Laboe dal 1972.", "Memorial at Laboe since 1972."),
  },
  {
    id: "u110",
    base: "ix-b",
    name: "U-110",
    blurb:
      L("Fritz-Julius Lemp. Il 9 maggio 1941, nel convoglio OB 318, fu costretto in superficie da Bulldog, Broadway e Aubrietia. Un drappello salì a bordo prima che affondasse a rimorchio, il giorno dopo. Il bottino includeva materiale Enigma. Lemp morì in acqua. È un IXB, non un VII.", "Fritz-Julius Lemp. On 9 May 1941, in convoy OB 318, it was forced to the surface by Bulldog, Broadway and Aubrietia. A boarding party got aboard before it sank under tow the next day. The haul included Enigma material. Lemp died in the water. It is an IXB, not a VII."),
    fate: L("Abbandonato il 9 maggio 1941, affondato a rimorchio il 10. Materiale cifrante catturato.", "Abandoned on 9 May 1941, sank under tow on the 10th. Cipher material captured."),
  },
  {
    id: "u123",
    base: "ix-b",
    name: "U-123",
    blurb:
      L("Reinhard Hardegen. Nel gennaio 1942 aprì Paukenschlag, la campagna contro la costa est americana, ancora illuminata. IXB: autonomia da traversata, non da agguato sotto costa come un II. Sopravvisse alla guerra e servì la Marine nationale come Blaison.", "Reinhard Hardegen. In January 1942 it opened Paukenschlag, the campaign against the American east coast, still lit up. IXB: range for ocean crossings, not for ambushes close inshore like a II. It survived the war and served the French Navy as Blaison."),
    fate: L("Ceduto alla Francia, rinominato Blaison.", "Handed over to France, renamed Blaison."),
  },
  {
    id: "u505",
    base: "ix-c",
    name: "U-505",
    blurb:
      L("Tipo IXC. Il 4 giugno 1944 il gruppo del portaerei di scorta Guadalcanal lo catturò in Atlantico, al comando di Harald Lange. È l'unico battello tedesco conservato negli Stati Uniti, al Museum of Science and Industry di Chicago. Le cariche di quel giorno lo costrinsero a galla prima dell'abbordaggio: non lo spaccarono.", "Type IXC. On 4 June 1944 the group of the escort carrier Guadalcanal captured it in the Atlantic, under Harald Lange. It is the only German boat preserved in the United States, at the Museum of Science and Industry in Chicago. That day’s charges forced it up before the boarding: they did not break it."),
    fate: L("Catturato il 4 giugno 1944. Museo a Chicago.", "Captured on 4 June 1944. Museum in Chicago."),
  },
  {
    id: "u534",
    base: "ix-c40",
    name: "U-534",
    blurb:
      L("IXC/40. Il 5 maggio 1945 un Liberator lo affondò nel Kattegat. Fu recuperato nel 1993 ed è esposto a Birkenhead. Non portava uranio: quella storia appartiene all'U-234. È utile qui come scafo tardo, con le modifiche antiaeree, non come reliquia misteriosa.", "IXC/40. On 5 May 1945 a Liberator sank it in the Kattegat. It was raised in 1993 and is on display at Birkenhead. It carried no uranium: that story belongs to U-234. It is useful here as a late hull, with the anti-aircraft modifications, not as a mysterious relic."),
    fate: L("Affondato il 5 maggio 1945, recuperato nel 1993. Esposto a Birkenhead.", "Sunk on 5 May 1945, raised in 1993. On display at Birkenhead."),
  },
  {
    id: "u234",
    base: "xb",
    name: "U-234",
    blurb:
      L("Johann-Heinrich Fehler. Posamine Tipo XB in traversata verso il Giappone quando arrivò la resa. Si consegnò allo USS Sutton nel maggio 1945. Il carico, documentato, includeva ossido di uranio, materiale tecnico e passeggeri militari. Nel modello interessa come scafo: baglio 9,2 m, pozzi mina, corpo resistente molto più stretto del baglio.", "Johann-Heinrich Fehler. A Type XB minelayer bound for Japan when the surrender came. It gave itself up to USS Sutton in May 1945. The documented cargo included uranium oxide, technical material and military passengers. In the model it matters as a hull: 9.2 m beam, mine shafts, a pressure hull much narrower than the beam."),
    fate: L("Arreso nel maggio 1945 allo USS Sutton.", "Surrendered in May 1945 to USS Sutton."),
  },
  {
    id: "u2511",
    base: "xxi",
    name: "U-2511",
    blurb:
      L("Adalbert Schnee. È il Tipo XXI che arrivò a una vera uscita di guerra, negli ultimi giorni. Schnee riferì un avvicinamento, non concluso, a un incrociatore britannico, e il rientro a Bergen dopo l'ordine di cessare. Non c'è un affondamento da attribuirgli. È il banco di prova storico del modello XXI: scafo nuovo, saldature di serie, quasi nessuna prova sotto le cariche.", "Adalbert Schnee. It is the Type XXI that managed a real war patrol, in the last days. Schnee reported an approach, not carried through, on a British cruiser, and the return to Bergen after the order to cease. No sinking can be credited to it. It is the historical test bench of the XXI model: new hull, mass-production welds, almost no trial under depth charges."),
    fate: L("Rientrato a Bergen a guerra finita. Nessun affondamento accreditato.", "Returned to Bergen after the war had ended. No sinkings credited."),
  },
  {
    id: "u3008",
    base: "xxi",
    name: "U-3008",
    blurb:
      L("Altro XXI di fine serie, arreso e poi usato dalla US Navy per le prove del dopoguerra. È una delle ragioni per cui i rapporti del 1946 sul collasso pratico esistono. Nel modello porta gli stessi numeri di U-2511: non abbiamo, per i due scafi, due certificati di lamiera diversi.", "Another late-production XXI, surrendered and then used by the US Navy for post-war trials. It is one of the reasons why the 1946 reports on practical collapse exist. In the model it carries the same numbers as U-2511: we do not have two different plating certificates for the two hulls."),
    fate: L("Passato alla US Navy per prove, poi radiato.", "Passed to the US Navy for trials, then struck off."),
  },
];

function withFamous(f: Famous): Boat {
  const base = BOATS.find((b) => b.id === f.base);
  if (!base) throw new Error(f.base);
  return {
    ...base,
    id: f.id,
    name: f.name,
    historical: true,
    blurb: f.blurb,
    fate: f.fate,
    sources: base.sources,
  };
}

export const ALL_BOATS: Boat[] = [...BOATS, ...FAMOUS.map(withFamous)];

export function boatById(id: string) {
  return ALL_BOATS.find((b) => b.id === id) ?? ALL_BOATS.find((b) => b.id === "vii-c")!;
}

export const BIBLIO = [
  {
    title: "Eberhard Rössler",
    detail:
      L("Storia della costruzione degli U-Boot. Da qui, via la letteratura d'archivio, vengono spessori e quote di progetto del Tipo VII: VIIC 18,5 mm, 100 / 150 / 250 m; VIIC/41 21 mm, 120 / 180 / 300 m. Gli spessori del modello seguono invece le misure di guerra (U-570, rapporti di Portsmouth 1946); da Rössler resta l'incremento del /41.", "History of the construction of the U-boats. From here, through the archive literature, come the thicknesses and design depths of the Type VII: VIIC 18.5 mm, 100 / 150 / 250 m; VIIC/41 21 mm, 120 / 180 / 300 m. The model’s thicknesses follow the wartime measurements instead (U-570, Portsmouth reports 1946); what remains from Rössler is the increase for the /41."),
  },
  {
    title: "Erich Gröner, German Warships 1815–1945",
    detail: L("Dimensioni, dislocamenti, apparati. È la tavola, non il racconto.", "Dimensions, displacements, machinery. It is the table, not the story."),
  },
  {
    title: "Robert H. Cole, Underwater Explosions (1948)",
    detail:
      L("La similitudine della pressione di picco. La costante 52,16 MPa e l'esponente 1,13 sono l'ingegneria aperta del dopoguerra, non una formula di bordo del 1943.", "The similitude for peak pressure. The constant 52.16 MPa and the exponent 1.13 are open post-war engineering, not a shipboard formula of 1943."),
  },
  {
    title: L("NavWeaps, ASW weapons (Regno Unito e Stati Uniti)", "NavWeaps, ASW weapons (United Kingdom and United States)"),
    detail: L("Pesi, velocità di discesa, schemi di Hedgehog e Squid, Mark 6, 7 e 9, bombe di profondità per aerei.", "Weights, sinking speeds, Hedgehog and Squid patterns, Mark 6, 7 and 9, aircraft depth bombs."),
  },
  {
    title: "OEG Report 51, Antisubmarine Warfare in World War II (1946)",
    detail:
      L("Errori di mira di navi e aerei, raggi letali delle bombe d'aereo, esiti degli attacchi del 1943. È la base della scheda Probabilità.", "Aiming errors of ships and aircraft, lethal radii of air-dropped bombs, results of attacks in 1943. It is the basis of the hit-probability section."),
  },
  {
    title: L("Rapporti d'interrogatorio e d'attacco (uboatarchive.net)", "Interrogation and attack reports (uboatarchive.net)"),
    detail: L("U-570, U-701, U-569 e U-118: dove caddero le bombe, che cosa si ruppe, che cosa fece l'equipaggio.", "U-570, U-701, U-569 and U-118: where the bombs fell, what broke, what the crew did."),
  },
  {
    title: L("Stime Royal Navy sul Mark VII", "Royal Navy estimates on the Mark VII"),
    detail:
      L("20 ft / 40 ft in amatol; 26 ft / 52 ft con Torpex o Minol. È l'ancora del verdetto. Le sintesi aperte (fra cui la voce enciclopedica Depth charge) le riportano; non sono un rapporto originale scannerizzato in questo archivio.", "20 ft / 40 ft with amatol; 26 ft / 52 ft with Torpex or Minol. This is the anchor of the verdict. Open summaries (including the encyclopaedia entry Depth charge) give them; they are not an original report scanned into this archive."),
  },
  {
    title: "Clay Blair, Hitler's U-Boat War",
    detail: L("Contesto operativo: perché le cariche mancavano per quota, non perché «non fossero abbastanza potenti».", "Operational context: why charges missed because of depth, not because they “were not powerful enough”."),
  },
  {
    title: "Robert C. Stern, Type VII U-boats",
    detail: L("Sistemazioni interne, torre, passaggio dall'88 al Wintergarten.", "Interior arrangements, tower, the change from the 88 to the Wintergarten."),
  },
  {
    title: L("uboat.net e piano US Navy dell'U-570 / Tipo VIIC", "uboat.net and the US Navy plan of U-570 / Type VIIC"),
    detail:
      L("Schede dei singoli battelli e il disegno quotato del David Taylor Model Basin, dominio pubblico, riprodotto nell'archivio.", "Records of the individual boats and the dimensioned drawing by the David Taylor Model Basin, public domain, reproduced in the archive."),
  },
  {
    title: L("Rapporti USA 1946 sul Tipo XXI", "US reports of 1946 on the Type XXI"),
    detail:
      L("Citati nella discussione tecnica d'archivio: cedimento pratico fra circa 240 e 270 m per difetti di saldatura, a fronte di un calcolo più alto.", "Quoted in the archive technical discussion: practical failure between about 240 and 270 m due to weld defects, against a higher calculated value."),
  },
];
