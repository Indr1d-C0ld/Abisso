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
      L("Da poppa a prua le paratie stagne separano camera di lancio poppiera, sala elettrica, sala diesel, alloggi con batteria poppiera, centrale sotto la torre, alloggi con batteria prodiera, camera di lancio prodiera. La centrale è corta e sta dove la carica al traverso arriva più spesso.", "From stern to bow the watertight bulkheads separate the after torpedo room, motor room, diesel room, accommodation with the after battery, control room under the tower, accommodation with the forward battery, forward torpedo room. The control room is short and sits where a charge abeam arrives most often."),
      L("Le ordinate sono interne e il modello non le numera. Il cedimento che si legge è della lamiera del compartimento, non di un’ordinata di cantiere.", "The frames are internal and the model does not number them. The failure shown is that of the compartment’s plating, not of a particular frame."),
    ],
  },
  IX: {
    title: L("Lo stesso schema, più lungo", "The same layout, longer"),
    body: [
      L("Due tubi a poppa, più nafta nelle casse esterne, Druckkörper di 4,40 m con lamiera di 18 mm (rapporto di Portsmouth 1946 sul IXC/40). La disposizione è quella del VII: macchine a poppa della centrale, batterie sotto gli alloggi, tubi a prua. In proporzione al diametro la lamiera è più sottile di quella del VIIC (22 mm su 4,70 m), ed è per questo che il raggio letale cresce.", "Two tubes aft, more fuel in the outer tanks, a pressure hull 4.40 m across with 18 mm plating (Portsmouth report 1946 on the IXC/40). The arrangement is that of the VII: machinery abaft the control room, batteries under the accommodation, tubes forward. In proportion to its diameter the plating is thinner than the VIIC’s (22 mm on 4.70 m), which is why the lethal radius grows."),
      L("La lunghezza del corpo resistente, per il IX, è una stima di questo studio. Le paratie sono lo schema, non il piano di un cantiere.", "For the IX, the length of the pressure hull is an estimate of this study. The bulkheads follow the scheme, not a yard plan."),
    ],
  },
  XB: {
    title: L("Posamine: largo fuori, stretto dentro", "Minelayer: wide outside, narrow inside"),
    body: [
      L("Il baglio di 9,2 m è pozzi e casse, non un corpo resistente di nove metri. Il Druckkörper resta nell’ordine dei cinque metri. I pozzi SMA sono verticali, nel fasciame: una carica li apre, e con loro la nafta, prima di fendere la lamiera stagna.", "The 9.2 m beam is shafts and tanks, not a nine-metre pressure hull. The pressure hull stays around five metres. The SMA shafts are vertical, in the casing: a charge opens them, and the oil with them, before it splits the watertight plating."),
      L("Non c’è camera di lancio prodiera. A prua stanno assetto e mine. I due tubi sono a poppa.", "There is no forward torpedo room. Forward are trim tanks and mines. The two tubes are aft."),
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
  "mine-c":
    L("Pozzi verticali nel fasciame, non nel cilindro stagno. Il colore di questo locale dice se la carica ha aperto casse e mine, prima ancora del Druckkörper.", "Vertical shafts in the casing, not in the watertight cylinder. The colour of this compartment tells whether the charge has opened tanks and mines, even before the pressure hull."),
  "mine-pr": L("Pozzi di prua. Nessun tubo. La prua del XB è zavorra e mine.", "Forward shafts. No torpedo tube. The bow of the XB is ballast and mines."),
};

const FAMILY_NOTE: Partial<Record<Family, Record<string, string>>> = {
  II: {
    elettrici:
      L("Sul Tipo II la sala elettrica e la poppa sono lo stesso volume: un asse solo. Perderlo vuol dire fermarsi.", "On the Type II the motor room and the stern are the same volume: a single shaft. Losing it means stopping."),
    "batt-pr": L("Batteria unica. Non c’è un secondo accumulo a poppa che tenga le luci e l’asse.", "The only battery. There is no second bank aft to keep the lights and the shaft going."),
    prua: L("Tre tubi, non quattro. La camera di lancio è corta, come tutto il battello.", "Three tubes, not four. The torpedo room is short, like the whole boat."),
  },
  XXI: {
    poppa: L("Nessun tubo di poppa. Restano i due assi, i timoni e i premistoppa: la via d’acqua, se arriva, arriva da lì.", "No stern torpedo tube. The two shafts, the rudders and the glands remain: if water comes in, it comes in there."),
    elettrici:
      L("Motori principali e, sullo stesso schema, i due motori di silenzio. Sono loro che permettono la corsa lenta senza il rumore dei principali.", "Main motors and, on the same scheme, the two silent-running motors. They are what allows creeping without the noise of the main ones."),
    "batt-pp":
      L("Nel XXI vero queste celle stanno nel lobo inferiore dell’otto, sotto il pagliolato del cilindro abitato. Il modello le segna nel tratto di lunghezza, non in quel lobo.", "In the real XXI these cells are in the lower lobe of the eight, under the floor of the inhabited cylinder. The model places them along the length, not in that lobe."),
    "batt-pr":
      L("Stesso lobo inferiore, metà prodiera. La capacità è dell’ordine del triplo di un VII: è questo, più dello spessore, che fa il battello da immersione.", "Same lower lobe, forward half. The capacity is about three times that of a VII: this, more than thickness, is what makes it a true submarine."),
    centrale:
      L("Centrale del XXI: assetto, schnorchel, idrofono a schiera. L’idrofono sta fuori, a prua, sotto il fasciame; qui c’è solo il suo locale di ascolto.", "XXI control room: trim, schnorchel, array hydrophone. The hydrophone is outside, forward, under the casing; only its listening room is here."),
    prua: L("Sei tubi e il dispositivo di ricarica rapida. La paratia di collisione è forata sei volte, non quattro.", "Six tubes and the rapid-reload gear. The collision bulkhead is pierced six times, not four."),
  },
  IX: {
    poppa: L("Due tubi di poppa, non uno. Due premistoppa, due vie d’acqua possibili.", "Two stern tubes, not one. Two shaft glands, two possible leaks."),
    prua: L("Quattro tubi e una riserva più grande di quella di un VII: il volume è di un battello oceanico.", "Four tubes and more spare torpedoes than a VII: the volume is that of an ocean-going boat."),
  },
};

export function compartmentNote(family: Family, id: string) {
  return FAMILY_NOTE[family]?.[id] ?? NOTE[id] ?? L("Locale dello schema di paratie. Non è un piano di cantiere.", "Compartment of the bulkhead scheme. It is not a yard plan.");
}
