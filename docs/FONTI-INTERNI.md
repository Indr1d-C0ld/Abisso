# Interni dei battelli: fonti

Dove stanno le paratie, che cosa c'è in ogni locale e con quali misure. Codice in
`src/render/interior/` (pianta, arredi, luce, materiali), dati in `src/data/boats.ts`.
Aggiunto il 23/12/2026. Gli interni sono costruiti dal codice, in metri: nessun modello scaricato.

Stati usati: **verificato** (letto nella fonte primaria), **ricostruito** (dedotto da valori
verificati o da fotografie), **stima**, **ipotesi** (scelta nostra, dichiarata).

## Fonti

- **VIIC.** Manuale M.Dv. 371/181 del 1940, tradotto su [uboatarchive.net](http://www.uboatarchive.net/Manual/Manual.htm);
  [piano generale](https://uboatarchive.net/U-570/U-570GeneralPlan.htm),
  [quaderno di progetto](https://uboatarchive.net/U-570/U-570DesignBook.htm),
  [fotografie dopo la cattura](https://uboatarchive.net/U-570/U-570CapturePhotos.htm) e
  [rapporto britannico](https://uboatarchive.net/U-570/U-570BritishReport.htm) sull'U-570.
- **IXC.** Skizzenbuch del IXC/41, tavole [1](https://www.uboatarchive.net/Manual/IXCSkizzenbuchPlate1.htm),
  4, 6, [7](https://www.uboatarchive.net/Manual/IXCSkizzenbuchPlate7.htm) e 8;
  [rapporti di Portsmouth del 1946](https://www.uboatarchive.net/Design/DesignStudiesTypeIXC.htm) sul IXC/40.
- **XB.** Manuale [M.Dv. 371/184](http://www.uboatarchive.net/Manual/ManualXB.htm).
- **XXI.** [Rapporti di Portsmouth del 1946](https://www.uboatarchive.net/Design/DesignStudiesTypeXXI.htm);
  lunghezza delle otto [sezioni di cantiere](https://www.relikte.com/brm_valentin/valentin_innen.htm);
  sezione in `public/archive/xxi-section.jpg`.
- **II.** Nessun piano con le ordinate. Due assi e due eliche: [DUBM](https://dubm.de/?p=3525) e
  [Warships & Submarines](https://warshipssubmarines.blogspot.com/2024/03/u-boat-type-iib.html).

## Paratie

Posizione in metri dal centro del corpo resistente, positiva verso prora.

| Classe | Fonte | Paratie, da poppa | Stato |
|---|---|---|---|
| VIIC, 50,5 m | ordinate 16½, 29, 39, 50½, 63 di 80 | −15,0 · −7,7 · −1,8 · 5,4 · 13,6 | verificato |
| IXC, 58,8 m | ordinate 15½, 24, 38, 48, 56½, 66½, passo 0,7 m | −18,2 · −12,2 · −2,3 · 4,5 · 10,2 · 17,5 | verificato |
| XB, 70,9 m | ordinate 13½, 22, 35½, 45½, 55½, 70½ di 89, passo 0,8 m | −24,6 · −17,8 · −7,0 · 1,0 · 9,0 · 21,1 | verificato |
| XXI, 60 m | sezioni da 12,7 · 10,0 · 8,4 · 5,2 · 7,6 · 12,0 · 6,8 · 14,0 m | −25,6 · −15,7 · −7,3 · −2,0 · 5,6 · 17,6 | ricostruito |
| II | | −10,2 · −2,6 · 4,5 · 10,9 | stima |

Controllo indipendente sul VIIC: il manuale dà anche volume e centro di ogni locale
(62, 88, 47, 45, 77 e 72 m³). La pianta del modello li ritrova, e un test lo verifica.

### Che cosa è cambiato nei dati

Le paratie del modello erano messe a occhio. Quelle vere hanno corretto anche il calcolo:

- **VII**: sei locali, non sette. Motori elettrici, compressori e tubo di poppa stanno insieme.
- **IX**: la sala diesel confina con la centrale. Le due batterie sono entrambe a prora della
  centrale: la 1 sotto gli ufficiali, la 2 sotto i sottufficiali.
- **IX e XB**: corpo resistente di 58,8 e 70,9 m, non 58 e 68 stimati.
- **XB**: il locale dei «pozzi mina centrali» non esisteva. I pozzi laterali stanno nelle casse, fuori
  dal corpo resistente; i sei di prora lo attraversano.
- **Torri**: sopra la centrale, qualche metro più a poppa di dove le metteva il modello esterno.
- **Estremità**: il corpo resistente si rastrema con lunghezze e raggi letti sui piani per VII e IX,
  ricostruiti per gli altri.
- **II**: due assi e due eliche, non uno. Corretto anche nel modello esterno.
- **Casi storici**: per l'U-570 lo scarto longitudinale passa da 10 a 8 m, per l'U-736 quello
  laterale da 36 a 36,25 m. Sono valori scelti dal modello, non documentati: servono a ritrovare
  l'esito noto con i locali al posto giusto.

## Che cosa c'è nei locali

| Locale | Arredi | Da dove vengono |
|---|---|---|
| Centrale | periscopi e pozzi, volanti dei timoni di profondità, manometri di quota, collettori delle casse, bussola giroscopica, tavolo di carteggio, pompe, scala della torretta | manuale e foto dell'U-570 per il VII; tavole 6–8 per il IX |
| Torretta | periscopio d'attacco con sellino, calcolatore di tiro, portavoce | VII: 2950 × 1760 × 2630 mm; XB: 3460 × 2080 × 2427 mm (manuali) |
| Diesel | due motori in linea, 6 o 9 cilindri secondo la classe, aste delle valvole, telegrafo, quadro dei manometri | manuale, Portsmouth 1946 |
| Motori elettrici | due motori, quadri di propulsione con coltelli e reostati, compressori | manuale, foto dell'U-570 |
| Alloggi | cuccette a due piani, stipetti, tavole ribaltabili, cucina, sala radio e idrofoni, alloggio del comandante con tenda; batterie sotto il pagliolo | manuale, Skizzenbuch |
| Camere di lancio | culatte dei tubi, siluri di riserva sotto il pagliolo e appesi, rotaie e paranchi, cuccette ribaltabili, provviste | manuale, Skizzenbuch |
| Mine (XB) | sei pozzi verticali, tornio, casse di assetto, cinque cuccette | M.Dv. 371/184 |

- Le scritte sono in tedesco, come a bordo. Le fasce colorate dei tubi distinguono i servizi: lo schema
  è semplificato (**ricostruito**).
- Lampade a gabbia su due circuiti, metà per ciascuno: **verificato** sul VIIC. Se il primo cade, resta il
  secondo; se manca la corrente resta una luce d'emergenza (**ipotesi** sull'intensità).
- Gli strumenti segnano i valori del calcolo: quota, assetto, tensione, ora.

## Danno visto da dentro

- **Squarcio**: stesso contorno e stesso numero di lembi dello scafo esterno. I lembi si piegano verso l'interno.
- **Acqua**: livello dalla curva di allagamento del locale, pelo libero orizzontale, assetto del battello.
- **Getti**: uno per squarcio, e getti sottili nei locali con falle. Dove trafilano è un'**ipotesi**:
  il calcolo dà la portata del locale, non il punto.
- **Luce**: nel locale sfondato saltano le lampade; l'acqua che sale le spegne. Chi visita accende una torcia,
  che è un aiuto per vedere e non un fatto.
- **Cloro**: velo verdastro basso nei locali batteria quando il modello lo segnala. La quantità è resa.

## Limiti

- **Tipo II**: la disposizione è ricostruita dalla lunghezza dello scafo e per analogia con il VII, senza un piano.
- **XXI**: dettagli ricostruiti. Il lobo inferiore è disegnato entro il rivestimento esterno, quindi poco
  più piccolo del vero. Quale paratia fosse quella leggera è ricostruito.
- La posizione del tavolo di carteggio e di alcuni quadri è scelta per lasciare libero il passaggio.
- La potenza delle lampade è relativa: è resa, non fotometria.
- Non ci sono persone a bordo.
- Un locale può differire fra battelli della stessa classe: gli arredi cambiarono di cantiere in cantiere
  e durante la guerra.
