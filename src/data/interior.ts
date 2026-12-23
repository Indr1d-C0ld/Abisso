import { L } from "@/i18n/lang";
import type { Family } from "@/data/types";

export const FAMILY_STRUCTURE: Record<Family, { title: string; body: string[] }> = {
  II: {
    title: L("Scafo unico, costiero", "Single hull, coastal"),
    body: [
      L("Un solo corpo resistente, più stretto di un VII, un solo asse, tre tubi a prua. Non ci sono casse a sella da battello oceanico: il fasciame esterno è una carenatura corta, e quasi tutto il volume che conta è già Druckkörper.", "A single pressure hull, narrower than a VII’s, a single shaft, three tubes forward. There are no saddle tanks as on an ocean-going boat: the outer casing is a short fairing, and almost all the volume that matters is already pressure hull."),
      L("La batteria è una sola, a prua della centrale. Un allagamento lì non ha un secondo locale che tenga la propulsione elettrica: o si isola, o si viene a galla.", "There is only one battery, forward of the control room. Flooding there leaves no second compartment to keep the electric drive going: either it is isolated, or the boat surfaces."),
    ],
  },
  VII: {
    title: L("Cilindro e casse a sella", "Cylinder and saddle tanks"),
    body: [
      L("Il corpo resistente del VIIC è un cilindro di 4,70 m, lamiera 22 mm a centro scafo (misura sull'U-570; 24,5 mm ricostruiti sul /41), lungo 50,50 m, con estremità coniche. Il baglio di 6,20 m non è quel cilindro: è il fasciame esterno e le Satteltanks, allagabili, dove sta la nafta.", "The pressure hull of the VIIC is a cylinder 4.70 m across, with 22 mm plating amidships (measured on U-570; 24.5 mm reconstructed for the /41), 50.50 m long, with conical ends. The 6.20 m beam is not that cylinder: it is the outer casing and the saddle tanks, which flood, where the fuel is carried."),
      L("Da poppa a prua sei locali: motori elettrici e tubo poppiero, sala diesel, sottufficiali sopra la batteria poppiera, centrale sotto la torre, ufficiali e radio sopra la batteria prodiera, camera di lancio prodiera. Le posizioni sono quelle del manuale M.Dv. 371/181. Le due paratie bombate della centrale reggono la pressione, le altre no. La centrale è corta e sta dove la carica al traverso arriva più spesso.", "Six rooms from stern to bow: electric motors and stern tube, diesel room, petty officers above the after battery, control room under the tower, officers and radio above the forward battery, forward torpedo room. The positions are those of the M.Dv. 371/181 manual. The two dished bulkheads of the control room are pressure-proof, the others are not. The control room is short and sits where a charge abeam arrives most often."),
      L("Le ordinate sono interne e il modello non le numera. Il cedimento che si legge è della lamiera del compartimento, non di un’ordinata di cantiere.", "The frames are internal and the model does not number them. The failure shown is that of the compartment’s plating, not of a particular frame."),
    ],
  },
  IX: {
    title: L("Lo stesso schema, più lungo", "The same layout, longer"),
    body: [
      L("Due tubi a poppa, più nafta nelle casse esterne, Druckkörper di 4,40 m con lamiera di 18 mm (rapporto di Portsmouth 1946 sul IXC/40). In proporzione al diametro la lamiera è più sottile di quella del VIIC (22 mm su 4,70 m), ed è per questo che il raggio letale cresce.", "Two tubes aft, more fuel in the outer tanks, a 4.40 m pressure hull with 18 mm plating (Portsmouth report of 1946 on the IXC/40). In proportion to the diameter the plating is thinner than the VIIC’s (22 mm on 4.70 m), which is why the lethal radius grows."),
      L("La differenza vera dal VII è dentro: la sala diesel confina con la centrale, e le due batterie stanno entrambe a prora di questa, una sotto gli ufficiali e una sotto i sottufficiali. Le paratie sono alle ordinate dello Skizzenbuch del IXC/41: quattro resistenti e bombate, due leggere.", "The real difference from the VII is inside: the diesel room adjoins the control room, and both batteries are forward of it, one under the officers and one under the petty officers. The bulkheads stand at the frames given in the IXC/41 Skizzenbuch: four pressure-proof and dished, two light."),
    ],
  },
  XB: {
    title: L("Posamine: largo fuori, stretto dentro", "Minelayer: wide outside, narrow inside"),
    body: [
      L("Il baglio di 9,2 m è pozzi e casse, non un corpo resistente di nove metri. Il Druckkörper resta nell’ordine dei cinque metri. Trenta pozzi per 66 mine SMA: ventiquattro nelle casse laterali, dalla sala diesel agli alloggi, e sei a prora, che attraversano il corpo resistente.", "The 9.2 m beam is shafts and tanks, not a nine-metre pressure hull. The pressure hull stays around five metres. Thirty shafts for 66 SMA mines: twenty-four in the side tanks, from the diesel room to the accommodation, and six forward, passing through the pressure hull."),
      L("Sette locali, con le ordinate del manuale M.Dv. 371/184: quattro paratie sferiche resistenti e due leggere. Non c’è camera di lancio prodiera: a prora ci sono i sei pozzi, le casse di assetto e cinque cuccette. I due tubi sono a poppa.", "Seven rooms, at the frames given in the M.Dv. 371/184 manual: four pressure-proof dished bulkheads and two light ones. There is no forward torpedo room: forward are the six shafts, the trim tanks and five bunks. The two tubes are aft."),
    ],
  },
  XXI: {
    title: L("Otto: lobo alto e lobo delle batterie", "Figure-of-eight: upper lobe and battery lobe"),
    body: [
      L("Il Tipo XXI vero ha sezione a otto. Il lobo superiore è il cilindro abitato; le batterie, circa il triplo di un VII, stanno nel lobo inferiore. Il modello tridimensionale è un inviluppo con la vita stretta: non è quel disegno di lamiera. La fotografia di cantiere, in Archivio, sì.", "The real Type XXI has a figure-of-eight section. The upper lobe is the inhabited cylinder; the batteries, about three times those of a VII, are in the lower lobe. The three-dimensional model is an envelope with a narrow waist: it is not that plating drawing. The yard photograph in the Archive is."),
      L("Niente tubo di poppa. Sei tubi a prua, con la ricarica rapida. Due motori di silenzio oltre ai principali. Lo schnorchel è di progetto, non un’aggiunta del 1944.", "No stern tube. Six tubes forward, with rapid reloading. Two silent-running motors besides the main ones. The schnorchel is part of the design, not a 1944 addition."),
    ],
  },
};

const NOTE: Record<string, string> = {
  poppa:
    L("Poppa del corpo resistente: tubi se ci sono, premistoppa degli assi, barra del timone. La via d’acqua classica è il passaggio dell’asse. Finché il premistoppa tiene è una falla; se non tiene il compartimento si conta perso.", "After end of the pressure hull: torpedo tubes if fitted, shaft glands, steering gear. The classic leak is where the shaft passes through. As long as the gland holds it is a leak; if it does not, the compartment counts as lost."),
  elettrici:
    L("Unica propulsione in immersione. I quadri e i collettori cedono alla scossa anche con la lamiera intera: si può perdere un asse senza avere una falla.", "The only propulsion when submerged. Switchboards and commutators fail under shock even with the plating intact: a shaft can be lost without any leak."),
  diesel:
    L("In immersione i diesel sono fermi, ma occupano il volume insieme a frizioni e compressore. Allagarli toglie la ricarica e la macchina per tornare in superficie.", "Submerged, the diesels are stopped, but they fill the space together with clutches and compressor. Flooding them takes away recharging and the engines for getting home on the surface."),
  "batt-pp":
    L("Batteria sotto il pagliolato, cuccette sopra. Acqua di mare sull’acido libera cloro. È il rischio della caccia lunga, separato dalla rottura della lamiera.", "Battery under the floor plates, bunks above. Sea water on the acid releases chlorine. It is the danger of the long hunt, separate from rupture of the plating."),
  centrale:
    L("Zentrale: pompe di sentina, collettori di zavorra, timoni di profondità, periscopio. Se si perde, le macchine possono ancora girare e il battello non si governa più.", "Zentrale: bilge pumps, ballast manifolds, hydroplanes, periscope. If it is lost, the machinery can still run and the boat can no longer be controlled."),
  "batt-pr":
    L("Seconda batteria, a prua della centrale. Stesso cloro della poppiera. Sul VII qui stanno le cuccette degli ufficiali.", "Second battery, forward of the control room. Same chlorine as the after one. On the VII the officers’ bunks are here."),
  prua:
    L("I tubi attraversano la paratia di collisione: il corpo resistente è già forato di progetto. I siluri di riserva sono peso, non struttura.", "The tubes pass through the collision bulkhead: the pressure hull is already pierced by design. The spare torpedoes are weight, not structure."),
  "mine-pr": L("Sei pozzi verticali attraversano il locale, tre mine ciascuno. Intorno, casse di assetto, tornio e cinque cuccette. Nessun tubo.", "Six vertical shafts pass through the room, three mines each. Around them, trim tanks, a lathe and five bunks. No torpedo tube."),
};

const FAMILY_NOTE: Partial<Record<Family, Record<string, string>>> = {
  II: {
    elettrici:
      L("Sul Tipo II i motori e la poppa sono lo stesso volume. Gli assi sono due, ma tutti e due i motori stanno qui: perdere il locale vuol dire fermarsi.", "On the Type II the motors and the stern are the same volume. There are two shafts, but both motors are in here: losing the room means stopping."),
    "batt-pr": L("Batteria unica. Non c’è un secondo accumulo a poppa che tenga le luci e l’asse.", "The only battery. There is no second bank aft to keep the lights and the shaft going."),
    prua: L("Tre tubi, non quattro. La camera di lancio è corta, come tutto il battello.", "Three tubes, not four. The torpedo room is short, like the whole boat."),
  },
  XXI: {
    poppa: L("Nessun tubo di poppa. Restano i due assi, i timoni e i premistoppa: la via d’acqua, se arriva, arriva da lì.", "No stern torpedo tube. The two shafts, the rudders and the glands remain: if water comes in, it comes in there."),
    elettrici:
      L("Motori principali e, sullo stesso schema, i due motori di silenzio. Sono loro che permettono la corsa lenta senza il rumore dei principali.", "Main motors and, on the same scheme, the two silent-running motors. They are what allows creeping without the noise of the main ones."),
    "batt-pp":
      L("Nel XXI vero queste celle stanno nel lobo inferiore dell’otto, sotto il pagliolato del cilindro abitato. Nello spaccato si vedono al loro posto, a gruppi uno sopra l’altro.", "In the real XXI these cells are in the lower lobe of the eight, under the floor of the inhabited cylinder. The cutaway shows them in place, in groups one above the other."),
    "batt-pr":
      L("Stesso lobo inferiore, metà prodiera. La capacità è dell’ordine del triplo di un VII: è questo, più dello spessore, che fa il battello da immersione.", "Same lower lobe, forward half. The capacity is about three times that of a VII: this, more than thickness, is what makes it a true submarine."),
    centrale:
      L("Centrale del XXI: assetto, schnorchel, idrofono a schiera. L’idrofono sta fuori, a prua, sotto il fasciame; qui c’è solo il suo locale di ascolto.", "XXI control room: trim, schnorchel, array hydrophone. The hydrophone is outside, forward, under the casing; only its listening room is here."),
    prua: L("Sei tubi e il dispositivo di ricarica rapida. La paratia di collisione è forata sei volte, non quattro.", "Six tubes and the rapid-reload gear. The collision bulkhead is pierced six times, not four."),
  },
  IX: {
    poppa: L("Due tubi di poppa, non uno, e otto cuccette ribaltabili fra i siluri di riserva.", "Two stern tubes, not one, and eight folding bunks among the spare torpedoes."),
    "batt-pp":
      L("Subito a prora della centrale: comandante, sala radio e idrofoni, quadrato degli ufficiali. Sotto il pagliolato, la batteria 1.", "Just forward of the control room: captain, radio and hydrophone rooms, officers’ wardroom. Under the floor, battery 1."),
    "batt-pr":
      L("Cucina, capi e sottufficiali, dodici cuccette. Sotto, la batteria 2. Fra questo locale e gli ufficiali c’è solo una paratia leggera: il cloro passa.", "Galley, chiefs and petty officers, twelve bunks. Below, battery 2. Only a light bulkhead separates this room from the officers’: chlorine gets through."),
    prua: L("Quattro tubi e una riserva più grande di quella di un VII: il volume è di un battello oceanico.", "Four tubes and more spare torpedoes than a VII: the volume is that of an ocean-going boat."),
  },
  XB: {
    "batt-pp":
      L("Cucina e dodici sottufficiali, con la batteria 1 sotto il pagliolato. Dai lati si manovrano i pozzi mina esterni.", "Galley and twelve petty officers, with battery 1 under the floor. The outer mine shafts are worked from the sides."),
    "batt-pr":
      L("Il locale più grande del battello: comandante, ufficiali, capi, radio e idrofoni, e due camerate dell’equipaggio una sopra l’altra. Sotto, la batteria 2.", "The largest room in the boat: captain, officers, chiefs, radio and hydrophones, and two crew rooms one above the other. Below, battery 2."),
  },
};

export function compartmentNote(family: Family, id: string) {
  return FAMILY_NOTE[family]?.[id] ?? NOTE[id] ?? L("Locale dello schema di paratie. Non è un piano di cantiere.", "Compartment of the bulkhead scheme. It is not a yard plan.");
}
