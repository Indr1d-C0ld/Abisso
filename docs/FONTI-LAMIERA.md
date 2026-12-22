# Fonti della Fase 2: lamiera, ordinate, petali

Ricerca del 24/11/2026. Stesse convenzioni di `FONTI-RISPOSTA.md`.

## Deformazione permanente (`src/sim/plate.ts`)

- **Yuen, Nurick, Langdon et al. (2017)**, *Deformation of thin plates subjected to
  impulsive load: Part III – an update 25 years on*, Int. J. Impact Eng. 107, 108–117.
  https://eprints.whiterose.ac.uk/159056/1/Yuen%20IJIE%20v%20plates%202017.pdf — verificato.
  - Piastra quadrangolare incastrata: φq = I / (2 H² √(B L ρ σ)), I impulso **totale** (N·s).
  - Fit aggiornato: δ/H = 0,506 φq − 0,158 (356 prove, R² = 0,94); fit 1989:
    δ/H = 0,471 φq + 0,001. Solo modo I (grande deformazione senza strappo), acciai dolci.
- **Lomazzi, Giglio & Manes (2021)**, IJIE, doi 10.1016/j.ijimpeng.2021.103890 — conferma
  la forma con impulso specifico × B × L e il segno −0,158.
- **Cloete (2022)**, tesi Univ. of Cape Town — forma circolare φc = I / (π R H² √(ρσ))
  (con R, non R²); soglie di strappo solo per le sue piastre (modo II ≈ φ 17–18).
- Le fit usano lo snervamento quasi-statico, senza fattore dinamico.
- **Limiti dichiarati nell'app**: prove su piastre di 1–4 mm e 0,1–0,3 m; nessuna fit
  specifica per esplosioni subacquee trovata; impulso di Cole libero, non corretto per
  l'interazione fluido–struttura (Taylor); nessun precarico idrostatico.
- Non trovato: soglie generali di strappo per piastre incastrate (Nurick & Shave 1996).

## Struttura degli U-Boot

| Classe | Ordinate | Lamiera del Druckkörper | Fonte |
|---|---|---|---|
| VIIC | bulbo 197 mm, passo 23½ in ≈ 600 mm, 82 ordinate | ⅞ in ≈ 22 mm a centro scafo (ONI); 22,4 mm a centro, 16 mm alle estremità (britannico) | ONI 28/9/1941 e C.B. 4318 (1943), U-570, uboatarchive.net |
| IXC/40 | bulbo 200 × 11 mm, passo 700 mm | 18 mm (16 alle estremità), Ø 4 400 mm; acciaio "52": snervamento 51 300 psi | Portsmouth 1946, 2G-9C S11 |
| XB | circa 800 mm, 88 ordinate | 20,5 mm (17 alle estremità) | Navy Instruction 371/184 |
| XXI | bulbo esterno 240 × 11, passo 800 mm (400 alle estremità) | fino a 26 mm in alto, 18 mm nel lobo inferiore | Portsmouth 1946, 2G-21 S11 |
| IIB | non trovato (stima 500 mm) | non trovato | — |

## Spessori corretti con le misure di guerra (25/11/2026)

Il catalogo (Rössler e Stern via sintesi secondarie) usava 18,5 mm per VIIC, IX e XB,
21 mm per il VIIC/41 e 23 mm per il XXI. Ora:

| Classe | Prima | Ora | Stato |
|---|---|---|---|
| VIIC, VIIB | 18,5 | 22 | verificato (U-570); VIIB assunto uguale |
| VIIC/41 | 21 | 24,5 | ricostruito: +2,5 mm delle sintesi applicati ai 22 misurati |
| IXB, IXC, IXC/40 | 18,5 | 18 | verificato per il IXC/40 (Portsmouth 1946), assunto per gli altri |
| XB | 18,5 | 20,5 | verificato (Navy Instruction 371/184) |
| XXI | 23 | 26 | verificato per il lobo superiore (Portsmouth 1946); il lobo inferiore ha 18 mm |
| IIB | 15,5 | 15,5 | non trovato |

Il riferimento della scala di scafo (`hullScale`, `src/sim/model.ts`) passa da 18,5/4,7 a
22/4,7: la stima RN di calibrazione ("fende 22 mm a 20 ft") parla del VIIC con 22 mm, e
così l'esito del VIIC resta identico. Le altre classi si spostano rispetto al VIIC.

Effetto su 9 607 combinazioni (5 battelli, tutte le armi e gli schemi, 3 quote, 4 scarti
di scoppio, 5 mancate): 491 esiti cambiati (IXC 169, IIB 161, XXI 93, XB 66), quasi tutti
tutti verso il peggio; VIIC invariato. Il motivo: il VIIC sale di 3,5 mm (+19%), le altre
classi meno o per niente, quindi rispetto al riferimento diventano più deboli. Il IIB, senza
misura, peggiora solo per lo spostamento del riferimento. Casi storici: U-110
(9/5/1941) e U-505 (4/6/1944), entrambi catturati, passavano da "serio" a "perdita". Con il
diametro corretto U-110 torna "serio" alla distanza originale di 12 m. Per U-505 lo
scarto laterale, già un'ipotesi dichiarata, passa da 14 a 16 m: torna "serio", con falle
in ogni compartimento. Il ritocco è scritto nelle sue ipotesi.

Diametro del Druckkörper dei IX (25/11/2026): da 4,90 m (stima di inviluppo) a 4,40 m,
misurato sul IXC/40 (Portsmouth 1946) e assunto per IXB e IXC. Effetto: 85 esiti del IXC
migliorano (58 da perdita a serio), nessuno peggiora. L'involucro di calcolo dei IX si
abbassa da 2,93 a 2,73 m di semialtezza (ora lo fissa il pescaggio) e il modello 3D segue.

## Petali

- **Nam et al. (2015)**, rassegna, ASEAN Eng. J. 5(2), che riporta Wierzbicki (1999) e
  Lee & Wierzbicki (2005): minimo di energia a semiangolo ≈ 50°, cioè circa 4 petali;
  minimo debole, 5–6 frequenti. Originali non aperti (confidenza media).
- **Kazemahvazi, Radford, Deshpande & Fleck (2007)**, J. Mech. Mater. Struct. 2(10):
  quattro petali su piastre colpite da onda d'urto in acqua.
- Resa, non fonte: lunghezza e arricciatura dei petali.

## Paratie, detriti e nuovi dati di scafo (ricerca del 25/11/2026)

Fonti lette su uboatarchive.net: M.Dv. 371/181 (VIIC, ed. 15.7.1940, traduzione inglese),
M.Dv. 371/184 (XB), rapporti di Portsmouth Naval Shipyard 2G-9C (IXC) e 2G-21 (XXI), sezioni
S11 e S29, Admiralty C.B. 4318 e rapporto ONI sull'U-570, interrogatorio dell'equipaggio
dell'U-234.

### Paratie (`src/sim/bulkheads.ts`)

| Classe | Paratie resistenti | Prova | Paratie leggere | Stato |
|---|---|---|---|---|
| VIIC | 2 sferiche, ai lati della centrale (ordinate 39 e 50½) | 30 m dal lato concavo | 3 piane, 1 m | verificato |
| XB | 4 sferiche (ordinate 13½, 45½, 55½, 70½) | 30 m | piane, 2 m | verificato |
| IXC | 4 bombate, acciaio fuso da 22 mm | non trovata | 2, calcolate per 3 psi | posizioni ricostruite |
| XXI | 5 saldate | 50 m, fattore 1,5 | 1 fra motori e manovra | posizioni ricostruite |
| II | non trovato | — | — | — |

Le paratie non erano fatte per la quota massima: 30 m di colonna d'acqua contro i 100 m
di costruzione dello scafo. Il carico calcolato è la differenza di pressione fra un locale
che si allaga (aria intrappolata, isoterma) e quello accanto. È una lettura: non entra
nel verdetto né nell'allagamento.

### Detriti (`src/sim/debris.ts`)

- Fasciame delle casse esterne: 6 mm sul IXC, 5–8 mm sul XXI (Portsmouth 1946) — verificato.
- Ponte di coperta in legno: VIIC, IXC, XB — verificato; sul XXI solo in plancia.
  Essenza e spessore: non trovati (40 mm è un'ipotesi; una fonte secondaria parla di abete
  o pino trattato).
- Fisica ricostruita con formule elementari: lancio v₀ = i / (ρ h), frenata con resistenza
  quadratica, velocità limite. Numero e dispersione dei pezzi: resa.

### Stabilità

- XXI: altezza metacentrica minima di specifica 290 mm in superficie e **320 mm in
  immersione** (Portsmouth 2G-21 S29, p. 5) — verificato, ora nel modello.
- VIIC e XB: i manuali danno solo rapporti (VIIC 5:4:3:2; XB in immersione circa un terzo
  della superficie, ricostruito), i valori assoluti stanno «nei documenti segreti».
- IXC: il rapporto di Portsmouth dichiara il dato non disponibile. Tipo II: non trovato.

### Dati di scafo: discrepanze

| Classe | Nel modello | Trovato | Fonte e stato |
|---|---|---|---|
| VIIC, lamiera | 22 mm | **18,5 mm** cilindro, 16 mm coni | M.Dv. 371/181 (1940), verificato. Contro: 22,4 mm (C.B. 4318, misura sull'U-570) e ⅞ in (ONI, presso un portello, zona rinforzata) |
| XXI, diametro | 5,3 m (era 5,0) | 5,3 m (lobo superiore) | Portsmouth 2G-21, verificato. **Applicato il 25/11/2026**: 103 esiti del XXI su 9 607 combinazioni peggiorano (42 da serio a perdita), nessun caso storico cambia; la stessa lamiera su un cilindro più largo regge meno |
| XB, diametro | 4,9 m | 4,75 m; lunghezza 70,9 m | Gröner via Wikipedia, secondaria; 88 ordinate × 800 mm ≈ 70 m è coerente |
| II, diametro | 3,5 m | 4,00 m; IIB lungo 28,2 m | de.wikipedia, secondaria |
| II, lamiera | 15,5 mm | non trovato | — |
| Quote | — | VIIC costruzione 100 m, prova 105 m; IXC 100 m × 2,5; XXI 135 m × 2,5, modello in scala ceduto a circa 274 m | manuali e Portsmouth, verificato |

Due fonti primarie si contraddicono sullo spessore del VIIC: il manuale tedesco del 1940
e la misura britannica sul battello catturato. **Deciso il 25/11/2026: resta 22 mm**, la
misura sul battello reale, coerente con la stima della Royal Navy usata per la taratura.
La scheda del VIIC riporta entrambe le fonti. Il diametro del XXI è stato applicato; quelli di XB e Tipo II no, perché le fonti
sono secondarie.

## Resa degli squarci (22/12/2026)

- Ordinate del fasciame esterno dietro lo squarcio: passo 0,5 m, **verificato** per IXC (Portsmouth
  1946: 500 mm) e XB (M.Dv. 371/184: 500 mm); per le altre classi è lo stesso valore, assunto.
- **Resa, non fonte**: larghezza dei corsi di lamiera (1,25 m) e distanza dei giunti (6,5 m), profondità
  dell'imbozzamento fra le ordinate, tubi e cavi, quantità di ruggine, distanza a cui salta la
  vernice (cresce fino al raggio usato per il fasciame esterno).
