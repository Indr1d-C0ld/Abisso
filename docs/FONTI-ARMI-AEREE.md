# Fonti delle armi aeree

Ricerca del 22/12/2026. Stesse convenzioni di `FONTI-RISPOSTA.md`: "verificato" = letto nella
fonte; "ricostruito" = algebra o combinazione; "ipotesi" = scelta dichiarata.
Codice: `src/data/weapons.ts` (bombe), `src/sim/fall.ts` e `src/sim/airdrop.ts` (sgancio),
`src/sim/odds.ts` (errori di mira), `src/sim/hydrostatics.ts` (battello a galla),
`src/render/effects/aircraft.ts` (aerei e bombe), `src/render/effects/Plumes.tsx` (colonne).

## Le bombe

| Bomba | Carica | Peso | Fonte | Stato |
|---|---|---|---|---|
| Mark VIII, amatolo (1941) | 170 lb | 246 lb | [NavWeaps, Regno Unito](http://www.navweaps.com/Weapons/WAMBR_ASW.php) | il peso è della versione al Torpex: per l'amatolo **non trovato** |
| Mark XI, Torpex (1942) | 170 lb | 246 lb | NavWeaps, Regno Unito | verificato; l'OEG dà 193 lb su 265 |
| US Mark 17, TNT (1942) | 234 lb | 325 lb | [NavWeaps, Stati Uniti](http://www.navweaps.com/Weapons/WAMUS_ASW.php) | verificato |
| US Mark 47, Torpex (1944) | 252 lb | 355 lb | NavWeaps, Stati Uniti | verificato |

- **Velocità in acqua, 3 m/s per tutte**: ricostruito. Nessuna tabella la dà per questi tipi. È quella
  del Mark VII adattato agli aerei, e torna con i circa 5 s fra sgancio e scoppio dell'OEG.
- **Spolette**: 50 piedi nel 1941, 25 dal 1942. Quelle americane tardavano: regolate a 25 piedi scoppiavano
  fra 27 e 64, in media a 40 (OEG). Il verdetto usa la quota scelta; la probabilità di colpo
  estrae un ritardo triangolare 2 / 4 / 39 piedi per il Mark 17. Per il Mark 47 non ci sono prove.

## Lo sgancio

Quota 100 piedi e velocità 175 nodi: sono quelle del primo attacco a U-569, usate per tutti i
casi. Caduta senza resistenza dell'aria: 2,5 s, con la bomba sempre sotto l'aereo che l'ha
lasciata. I casi veri differivano (U-701: 50 piedi e 220 miglia orarie; secondo attacco a U-569: circa
600 piedi), e le schede lo dicono.

**Una bomba che cadrebbe sul ponte** scivola in mare dal lato più vicino e scoppia lì accanto, alla quota
della spoletta. È successo: una bomba lanciata su U-118 «hit on deck and rolled off to starboard exploding
alongside» (analisi ASW-6 n. 19). Che accada sempre, e dal lato più vicino, è un'ipotesi.

## Il raggio di rottura

Stessa formula delle armi di nave, **senza ritocchi**. Per un VIIC a galla:

| Bomba | Modello | Raggio letale OEG, cap. 12 | Rapporto |
|---|---|---|---|
| Mark XI, Torpex | 4,9 m | 19 ft (5,8 m) | 0,84 |
| Mark 17, TNT | 4,4 m | 17½ ft (5,3 m) | 0,83 |
| Mark 47, Torpex | 5,5 m | 22 ft (6,7 m) | 0,83 |

Lo scarto è lo stesso per tre bombe diverse: il modello è più prudente di circa un sesto.

## Errori di mira ed esiti

**C. M. Sternhell, A. M. Thorndike, *Antisubmarine Warfare in World War II*, OEG Report 51, 1946**,
cap. 12, [trascrizione HyperWar](https://ibiblio.org/hyperwar/USN/rep/ASW-51/ASW-12.html).

| Dato | Valore | Stato |
|---|---|---|
| Errore medio, attacco lungo la rotta | 139 ft lungo, 66 ft di lato | verificato, tab. 6 |
| Al quarto | 155 e 75 ft | verificato |
| Al traverso | 124 e 75 ft | verificato |
| Battello sparito da meno di 15 s | 192 e 73 ft | verificato |
| Distribuzione | normale, σ = media · √(π/2) | ricostruito |
| Quota del battello appena immerso | uniforme fra 2 e 12 m | ipotesi |

Confronto con la guerra (tab. 5, battelli visibili). Nessun parametro è stato regolato su queste cifre:

| Attacco | Modello, perdita probabile | Guerra |
|---|---|---|
| Quattro Mark XI | 22–39% | 28% (britannici, apr.–ott. 1943) |
| Otto Mark XI | 33–56% | 55% |
| Quattro Mark 17 | 16–22% | 27% (americani, gen.–lug. 1943) |
| Due Mark 17 | 10–13% | 11% per 2–3 bombe |

La forbice del modello viene dalla rotta (0, 45 e 90° rispetto al battello, passo di 23 m) e dal battello, in vista o
appena immerso. Cifre ricalcolate il 23/12/2026 con le paratie riportate ai piani (`FONTI-INTERNI.md`). Per quattro
Mark XI qui si leggeva 26–33%, trascritto male: il calcolo di allora dava 23–43%. I dati americani contano anche i battelli gravemente
danneggiati: il confronto è di ordine, non di precisione.

## Un battello a galla

Sorpreso in superficie ha già le casse piene d'aria: non c'è altro da soffiare. Resta su finché
l'acqua entrata non supera la riserva di spinta (dislocamento in immersione meno quello in superficie), poi
affonda. Ricostruito dai dati di classe. Non sono simulati sbandamento trasversale,
autoaffondamento ed esplosioni a bordo.

## Bolla e colonne

- Se lo scoppio è meno profondo del raggio massimo della bolla, il gas sfoga in aria al primo respiro: niente
  collasso, niente getto. Ricostruito.
- Sotto 4 raggi di profondità si alzano pennacchi e colonne, non una cupola (fonte [M86] di
  `FONTI-RISPOSTA.md`). La velocità iniziale è quella calcolata per la cupola.
- **Resa**: forma, freno dell'aria, durata e colore delle colonne; spruzzi d'ingresso in acqua.

## Gli aerei

Modelli parametrici costruiti dalle dimensioni di catalogo (Hudson 19,96 × 13,50 m, Avenger
16,51 × 12,48 m, Liberator 33,5 × 20,5 m). Sezioni, vetrate, pannelli e mimetiche sono disegnati a occhio: servono a
riconoscere chi attacca. Codici e insegne di reparto non sono riprodotti.

## I casi

| Caso | Fonti |
|---|---|
| U-570, 27 agosto 1941 | [uboatarchive.net](http://www.uboatarchive.net/): rapporto britannico su HMS Graph, interrogatorio, rapporto ONI |
| U-701, 7 luglio 1942 | rapporto d'attacco del tenente Kane, interrogatorio ONI |
| U-569, 22 maggio 1943 | analisi ASW-6 n. 8 e 9 del VC-9, interrogatorio ONI |
| U-118, 12 giugno 1943 | analisi ASW-6 n. 19 del VC-9 |

Dove il modello non torna con la storia:

- **U-570**: il calcolo dà falle a poppa e venti tonnellate d'acqua; a bordo ne entrò pochissima.
- **U-701**: il modello non ha il fondale e lo lascia cadere fino al collasso; il battello vero si posò a
  80–100 m.
- **U-569 e U-118**: il modello li lascia a galla, danneggiati. Il primo fu autoaffondato, il secondo saltò in
  aria per un'esplosione a bordo.
