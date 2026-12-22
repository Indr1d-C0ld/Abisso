# Pompe di sentina, timoni di profondità e motori: fonti

Che cosa può fare l'equipaggio dopo lo scoppio, e con quali numeri. Codice in `src/sim/crew.ts`
(dati e curve) e `src/sim/hydrostatics.ts` (integrazione nel tempo). Aggiunto il 23/12/2026.

Stati usati: **verificato** (letto nella fonte primaria), **ricostruito** (calcolato da valori
verificati), **stima**, **ipotesi** (scelta nostra, dichiarata).

## Pompe

| Classe | Quota → portata | Fonte | Stato |
|---|---|---|---|
| VIIC | 15 m → 1300 + 358 l/min; 105 m → 500 × 1,4 l/min | M.Dv. 371,181 (1940) | verificato |
| VIIC, 57 m | 600 × 1,4 = 840 l/min | curva di una girante per i due punti dichiarati | ricostruito |
| IXC | 10 m → 2300 l/min; 105 m → 667 × 1,4 l/min | Skizzenbuch IXC, tav. 17; Portsmouth 1946 (2G-9C, S48-1) | verificato, 57 m ricostruito |
| XXI | fino a 30 m 1416 + 764 l/min; 300 m → 666 l/min | Portsmouth 1946 (2G-21, S48-1): 88 gpm per pompa in prova | verificato |
| II | VIIC scalato con il dislocamento | | stima |
| XB | come il IXC | | stima |

- **M.Dv. 371,181**: la pompa principale lavora in parallelo alle basse prevalenze e in serie alle
  alte; le due modalità si equivalgono verso 57 m, si cambia a 50 m. L'ausiliaria in serie alla
  principale dà il 40% in più oltre i 50 m. **Verificato.**
- Pescando a poppa la principale dà 700 l/min, a prua 550, invece di 1300 (in parallelo, 15 m):
  le condotte strozzano. Alle alte prevalenze il limite è la girante, quindi la perdita sparisce
  verso i 57 m (**ricostruito**).
- Oltre 105 m l'acqua passa in una cassa di assetto in pressione (al più 14 at) e di lì fuori con al
  più 8 at di salto: 22 at in tutto (regole d'immersione, §185). Lavora la sola ausiliaria. Oltre i
  220 m, niente (**ricostruito**).
- Oltre 20° di assetto si pesca solo in centrale (**ipotesi**; Portsmouth 1946 osserva che le pompe
  di centrale perdono la presa ai grandi angoli, senza dire quali).
- Escluse: le due pompe piccole da 15 m³/h del IXC e la pompa a mano portatile da circa 8 m³/h.
- **Punto non risolto.** Il manuale del VIIC ha anche una tabella «sezione della falla contro quota»
  (1 cm² a 57 m, 10 cm² a 18 m, dalla centrale). È più severa delle portate dichiarate nello stesso
  manuale e non siamo riusciti a conciliarle. Il modello usa le portate: le pompe potrebbero quindi
  rendere meno di quanto si vede.

## Timoni di profondità

| Classe | Prora | Poppa | Fonte | Stato |
|---|---|---|---|---|
| VIIC | 2 × 2,40 m², ±30° | 2 × 2,25 m², 25° a salire, 35° a scendere | M.Dv. 371,181 | verificato |
| IXC | 2 × 2,84 m², ±25° | 2 × 2,56 m², ±30° | Portsmouth 1946 (2G-9C, S22) | verificato |
| XXI | 47,2 piedi², ±28° | 64,2 piedi², ±28° | Portsmouth 1946 (2G-21, S22) | verificato |
| II, XB | scalati con il quadrato della lunghezza | | | stima |

- Da tutto a scendere a tutto a salire in 6 s: specifica del XXI, usata per tutte le classi. A mano,
  senza corrente, un terzo (**ipotesi**).
- Portanza: ala corta di Helmbold, allungamento 1,33 raddoppiato dallo specchio dello scafo; tetto
  a CL 1,1 per lo stallo (**ipotesi**).
- Bracci: 0,38 della lunghezza a prora, 0,43 a poppa, letti sui modelli e sui piani (**stima**).

## Motori

- VIIC: 2 × 276 kW per 60 minuti (M.Dv. 371,181), 8 nodi. XXI: 2 × 2470 HP, 16,5 nodi (Portsmouth).
  **Verificati.** II, IX e XB vengono da sintesi correnti: **non verificati**.
- La resistenza all'avanzamento è quella che i motori vincono alla velocità massima, con un
  rendimento propulsivo di 0,6 (**ipotesi**). Tutta forza dura al più un'ora.

## Moto nel piano verticale

Tre equazioni: avanzamento, immersione, beccheggio. Passo di 0,25 s; con 0,1 s nessuno dei 31 casi
di prova cambia esito e i tempi si spostano di pochi secondi.

- **Portanza dello scafo**: derivate del SUBOFF nudo (Roddy 1990), lette in Kıyçak e Kınacı 2023,
  tab. 12: Y′v −0,005948, N′v −0,012795, Y′r 0,001811, N′r −0,001597. **Verificate**; adattate alla
  snellezza del battello con il volume del modello, circa 0,70 m³ (**ricostruito**).
- **Resistenza di traverso**: Cd 0,53, come in `FONTI-CONSEGUENZE.md`.
- **Parti emerse**: la fetta di scafo sopra il pelo dell'acqua non dà spinta e pesa. Sono 21 sezioni circolari con il
  volume ripartito come le sezioni dello scafo (**ricostruito**). Ferma i battelli che vengono su inclinati e li raddrizza.
- **Acqua che entra**: la stessa legge di prima, ma alla quota dell'istante, non a quella dello scoppio.

## Condotta dell'equipaggio

Dalle regole d'immersione tedesche (*Tauchvorschriften*, uboatarchive.net), **verificate**; la loro traduzione in
soglie e tempi è **ipotesi**.

- §205: in emersione tre quarti di forza. §254: l'assetto si contrasta con velocità e timoni. §255: con acqua a prua
  si fermano i motori e si soffiano centro e prora, senza superare 10–15° di poppa bassa. §256: con acqua a poppa
  subito tutta forza, soffiando centro e poppa.
- Pompe, timoni e motori cominciano 10 s dopo lo scoppio, l'aria dopo 25 s.
- Per risalire si soffia l'acqua imbarcata più 30 t; rotta la superficie, tutto il resto. Se il battello
  scende di oltre 15 m, tutto subito.
- L'aria va prima alla cassa dal lato pesante, al ritmo di soffiatura. Casse d'estremità del VIIC: 31, 47,75 e
  25,3 t (rapporto britannico su U-570, ONI); le proporzioni valgono per tutte le classi (**stima**).

## Che cosa si perde

- Centrale sfondata o allagata oltre il 35%: niente pompe, niente timoni.
- Tutte le batterie sfondate o sommerse: niente corrente, quindi niente pompe e niente motori.
- Sala motori sfondata o allagata oltre il 35%, o poppa sfondata: niente motori.
- Poppa o prua sfondata: niente timoni da quel lato.

Il 35% è **ipotesi**.

## Confronto con la storia

Con l'equipaggio padrone di pompe, timoni e motori, U-99, U-110, U-175, U-505 e U-570 nel modello
resterebbero sotto da una decina a una quarantina di minuti, o del tutto. Nella realtà vennero in superficie subito. In quei cinque casi
motori e timoni sono quindi spenti, e la scheda lo dichiara. Per U-570 è documentato: era mancata la corrente. Per
gli altri è **dedotto dall'esito**, non è una prova.

U-202: lo scarto passa da 8 a 9 m. A 8 m il modello, ora che l'acqua segue la quota, sfonda la centrale e il battello
non risale; quello vero restò a galla per circa quaranta minuti.

## Limiti

- Il XXI era «molto delicato e difficile da governare alle basse velocità» (Portsmouth 1946): il modello non lo rende.
- Gli assetti oltre 30° sono calcolo: a bordo l'acido usciva dalle celle e nulla restava al suo posto.
- Le eliche a schermo girano in proporzione alla velocità, non ai giri veri (resa). I timoni di poppa del XXI
  restano fermi: nel modello 3D sono un pezzo solo con gli stabilizzatori.

## Collegamenti

- M.Dv. 371,181, *Vorläufige U-Boots-Angaben Typ VIIC*: <http://www.uboatarchive.net/Manual/Manual.htm>
- Regole d'immersione: <http://www.uboatarchive.net/Diving/DivingRegulations.htm>
- Portsmouth Naval Shipyard, 1946, IXC S48-1: <http://www.uboatarchive.net/Design/DesignStudiesTypeIXC-S48-1.htm>
- Kıyçak e Kınacı 2023, *Journal of Naval Sciences and Engineering* 19(1): <https://dergipark.org.tr/en/download/article-file/2948373>
