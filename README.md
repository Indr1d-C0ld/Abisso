# ABISSO

*Italiano · [English](README.en.md)*

**Studio analitico del danno da carica di profondità sugli U-Boot della seconda guerra
mondiale** (Atlantico settentrionale, 1939–1945).

Un modello fisico costruito sulla letteratura aperta, una scena 3D che ricostruisce nel
tempo lo scoppio e le sue conseguenze, e un archivio di casi storici in cui ciò che è
documentato resta sempre separato da ciò che è ipotesi.

**Online: <https://timrouter.dns.army/abisso/>** (in inglese: <https://timrouter.dns.army/abisso/en.html>)

[![Test](https://github.com/Indr1d-C0ld/Abisso/actions/workflows/test.yml/badge.svg)](https://github.com/Indr1d-C0ld/Abisso/actions/workflows/test.yml)

![Squarcio nel fianco di un Tipo VIIC: lamiera strappata in petali, ordinate piegate, vernice saltata](docs/img/squarcio.jpg)

> Modello di studio, non strumento operativo. Ogni formula dichiara la sua fonte e il suo
> stato: *verificata*, *ricostruita* o *non trovata*. Il verdetto è un indice calibrato su
> una stima d'epoca, non una previsione.

## Che cosa fa

- **Calcola** il danno di una o più cariche su un battello: picco di pressione, impulso,
  raggio di rottura scalato su carica, scafo e quota, livello di danno per compartimento.
- **Ricostruisce nel tempo** discesa delle cariche, onda d'urto, bolla di gas con getto e
  frusta dello scafo, allagamento, assetto, emersione o implosione. Ogni fase ha la sua
  scala temporale (millisecondi, decimi di secondo, minuti), dichiarata sulla barra.
- **Mostra il danno sullo scafo**: lamiera ammaccata che prende luce, campate che rientrano fra le
  ordinate, vernice che salta fino al minio e all'acciaio attorno allo scoppio, squarci con i
  lembi arrotolati e le ordinate spezzate, detriti, acqua nei locali, carico sulle paratie,
  cloro nelle batterie, nafta in superficie.
- **Fa entrare nei battelli**: locali arredati per tutte e cinque le famiglie, da guardare in spaccato o
  da visitare a piedi, con squarci, getti d'acqua, buio e cloro dove li mette il calcolo.
- **Riassume** il colpo in testa al report (distanza, raggio di rottura, locali allagati, acqua,
  assetto, sorte) e tiene il dettaglio in quattro schede: *Esito*, *Danni*, *Fisica*, *Fonti*.
- **Risponde mentre si prova**: spostando un cursore la ricostruzione resta nel punto che si
  sta guardando e il danno cambia lì.
- **Confronta** due casi affiancati con la stessa camera e la stessa barra del tempo.
- **Stima la probabilità di colpo**: ripete l'attacco 8.000 volte con gli errori di mira misurati
  allora (OEG Report 51, 1946), disegna dove cadono le salve e confronta con i risultati della guerra.
- **Si condivide con un link**: chi lo apre vede lo stesso caso, ricalcolato nel suo browser. I dati
  stanno dopo il `#`, quindi non arrivano al server.
- **Attacca dal cielo**: bombe di profondità sganciate in fila da Hudson, Avenger e Liberator, con la caduta,
  lo scoppio vicino alla superficie e le colonne d'acqua. Il battello può essere sorpreso a galla.
- **Fa reagire l'equipaggio**: pompe di sentina, timoni di profondità e motori lottano per la quota, con le
  portate e le superfici dei manuali dell'epoca. Si spengono con un clic, e il report confronta i due esiti.
- **Ricostruisce casi storici** (U-99, U-110, U-118, U-175, U-202, U-505, U-569, U-570, U-701, U-736) con camera
  guidata e, fase per fase, una riga *Documentato* e una riga *Ipotesi*.
- **Emerge in un mare vero**: onde, cielo coperto, schiuma dove lo scafo taglia l'acqua,
  chiazza di nafta che smorza le increspature.
- **Esporta** immagini PNG e video WebM a 30 fotogrammi al secondo, tutto nel browser.
- **Parla italiano e inglese**: il link in alto a destra cambia lingua e conserva il caso e la scheda aperta.

## Interfaccia

![Lo Studio: comandi, ricostruzione e report](docs/img/interfaccia.jpg)

A sinistra il colpo, al centro la ricostruzione con i comandi della vista, a destra il report.

| Tasto | Effetto |
|---|---|
| `Spazio` | avvia o ferma la ricostruzione |
| `←` `→` | mezzo secondo indietro o avanti; con `Maiusc` un fotogramma |
| `Inizio` `Fine` | all'inizio o alla fine |
| `1`–`6`, `R` | camere fisse, regia |
| `A`, `S`, `L` | resa, soglie di danno, legenda |
| `I`, `V` | spaccato, visita (`W` `S` per camminare, `A` `D` per girarsi, `Esc` per uscire) |
| `H`, `F` | nasconde i pannelli, schermo intero |
| `?` | elenco completo |

## Interni

![Un VIIC con il fianco tolto, da poppa a prora, e la centrale da vicino](docs/img/spaccato.jpg)

**Spaccato**: sparisce il fianco verso chi guarda e restano i locali, dai motori elettrici ai siluri di prua.
**Visita**: si cammina dentro, da una paratia all'altra, e si sale in torretta.

![Sei locali: centrale, diesel, ufficiali e radio, siluri di prua del VIIC; centrale del XXI; pozzi mina del XB](docs/img/interni.jpg)

Le paratie stanno alle ordinate dei manuali tedeschi e dei rapporti del 1946. Metterle al loro posto ha
corretto anche il calcolo: allagamento e assetto dipendono da dove finisce un locale e comincia l'altro.

![La centrale sfondata alla luce di una torcia; la stessa allagata; cloro nel locale batterie](docs/img/interni-danno.jpg)

Il danno è lo stesso visto da fuori. Dove la lamiera cede si aprono i lembi, entra il getto e saltano le lampade.
L'acqua sale secondo il calcolo, gli strumenti segnano quota e assetto, e al buio si va con la torcia.

Il Tipo II e molti dettagli del XXI sono ricostruiti: che cosa è letto e che cosa è dedotto sta in
[`docs/FONTI-INTERNI.md`](docs/FONTI-INTERNI.md).

## Probabilità di colpo

![Pianta di 900 attacchi per carica singola, Hedgehog e Squid, colorati per esito](docs/img/probabilita.jpg)

Carica singola, Hedgehog e Squid contro lo stesso battello a 4 nodi. Ogni punto è il centro di una
salva, il tratteggio contiene metà degli attacchi. La carica di profondità arriva quando la
posizione nota è già vecchia di mezzo minuto; Hedgehog e Squid sparano in avanti e sbagliano meno.

## Armi aeree

![Un Hudson e un Avenger sganciano quattro bombe; le colonne d'acqua attorno a un Tipo VIIC a galla; il fronte d'urto sotto lo scafo](docs/img/attacco-aereo.jpg)

Quattro bombe di profondità (Mark VIII e XI britanniche, Mark 17 e 47 americane), da una a otto in fila, con
rotta e intervallo a scelta. La formula del danno è quella delle armi di nave, senza ritocchi. Con gli
errori di mira misurati sulle fotografie del 1943, quattro bombe su un battello in vista danno una perdita nel
28–39% dei casi, secondo la rotta; gli aerei britannici ottennero il 28%.

Quattro casi veri: U-570, che si arrese a un Hudson; U-701, affondato da un A-29 al largo di Cape
Hatteras; U-569 e U-118, colpiti dagli Avenger della portaerei di scorta Bogue.

## Pompe, timoni e motori

![Timoni di prora e di poppa inclinati dal calcolo; grafico della quota con e senza la reazione dell'equipaggio](docs/img/pompe-timoni.jpg)

Lo stesso VIIC, lo stesso colpo a 14 m. Se l'equipaggio pompa, governa e mette tutta forza, emerge in due minuti. Se
soffia soltanto aria nelle casse, risale appena, ripiomba e in tre minuti passa la quota di collasso. Le pompe da sole
contano poco: a 70 m pareggiano un foro di 6 cm². Conta di più la velocità, perché i timoni spingono con il suo quadrato.

Quando un locale si perde si perdono anche i suoi mezzi: centrale sfondata, niente pompe né timoni; batterie sommerse,
niente corrente. A schermo i timoni si inclinano degli angoli calcolati e le eliche girano con la velocità.

## Galleria

| | |
|---|---|
| ![Resa Atlantico](docs/img/studio-atlantico.jpg) | ![Soglie di danno](docs/img/soglie.jpg) |
| Resa *Atlantico*: acqua, luce e particelle cambiano con la quota. | *Soglie di danno*: rottura, allagamento, falle e scossa attorno alla carica. |
| ![Allagamento](docs/img/allagamento.jpg) | ![Implosione](docs/img/implosione.jpg) |
| Spaccato in resa *Controllo*: acqua nei locali con il pelo libero orizzontale. | Oltre la quota di collasso: sezioni schiacciate fra le campate e nube d'aria. |

| ![Lampo](docs/img/lampo.jpg) | ![Bolla](docs/img/bolla.jpg) |
|---|---|
| Lo scoppio illumina lo scafo; il fronte d'urto piega l'immagine come una lente. | La bolla di gas si contrae, si increspa e lascia una nuvola di bollicine. |

**Emersione**: un VIIC colpito a poppa e senza governo rompe la superficie con la prua, poi si raddrizza.

![Un VIIC rompe la superficie con la prua](docs/img/emersione.jpg)

**Confronto affiancato**: lo stesso VIIC colpito a 8 m (affonda) e a 12 m (emerge).

![Confronto di due casi](docs/img/confronto.jpg)

**Caso storico**: U-505, 4 giugno 1944, cinque momenti della ricostruzione guidata.

![U-505](docs/img/caso-u505.jpg)

**Archivio dei modelli**: cinque famiglie di battelli (IIB, VIIC, IXC, XB, XXI, con le
varianti del 1944) e nove ordigni di nave (Mark VII, Mark VII Heavy, Mark X, US Mark 6, 7 e 9,
Hedgehog, Squid). Aerei e bombe aeree sono invece costruiti dal codice, da misure di catalogo.

| ![Battelli](docs/img/battelli.jpg) | ![Armi](docs/img/armi.jpg) |
|---|---|

## Avvio

Serve Node.js 22.15 o successivo.

```bash
npm install
npm run dev        # http://localhost:8080 in italiano, http://localhost:8080/en.html in inglese
npm test           # 129 test: calibrazione, catalogo, fisica, casi storici, armi aeree, equipaggio, interni, video, interfaccia, resa, link, probabilità, caricamento, lingue
npm run build      # controllo dei tipi + sito statico in dist/
npm run smoke      # screenshot headless (richiede `npm run preview` attivo)
node scripts/comprimi-modelli.mjs   # comprime i GLB nuovi in public/models
```

**Che cosa si scarica.** All'apertura circa 2 MB: interfaccia, motore 3D, il battello e l'arma del
caso. Comandi e report compaiono mentre il motore 3D è ancora in viaggio; altri modelli, galleria e
grafici arrivano quando servono. I modelli sono compressi con `EXT_meshopt_compression`, con uno
scarto di posizione sotto il millimetro.

Il build è un sito statico con base relativa: si serve da qualunque cartella. I font sono
ospitati localmente, senza risorse esterne a runtime. L'interfaccia è pensata per PC.

**Lingue.** `index.html` è in italiano ed `en.html` in inglese, con lo stesso programma: la lingua la dice
`<html lang>`. Nei sorgenti ogni testo si scrive `L("italiano", "English")`, le due versioni una accanto
all'altra, e un test fallisce se ne manca una. I commenti del codice e le note sulle fonti in `docs/` sono in italiano.

## Il modello fisico

| Fenomeno | Formula o dato | Fonte | Stato |
|---|---|---|---|
| Picco di pressione | similitudine di Cole, 52,16 MPa, esponente 1,13 | Cole 1948 | verificato |
| Raggio di rottura | 6,1 m per il Mark VII su un VIIC a 75 m | stima della Royal Navy | calibrazione |
| Bolla: raggio massimo | 3,50 · W^⅓ / (d + 10)^⅓ | Swisdak 1978 | verificato |
| Bolla: cicli e risalita | rapporti di periodo e raggio; 12,3 √W / (d + 10) | Riley 2010, Brainard 2015 | √W ricostruito |
| Getto della bolla | anisotropia ζ = 0,195 γ⁻², somma vettoriale con il galleggiamento | Supponen et al. 2016 | verificato |
| Frusta dello scafo | primo modo libero–libero, massa virtuale 2 × dislocamento | Yin et al. 2014, Stettler 1995 | ampiezza illustrativa |
| Lamiera fra le ordinate | δ/H = 0,506 φ − 0,158 | Nurick–Martin, Yuen et al. 2017 | estrapolato |
| Spessori e ordinate | VIIC 22 mm, passo 600 mm; IXC/40 18 mm; XXI 26/18 mm | ONI 1941 (U-570), Portsmouth 1946 | verificato |
| Assetto in immersione | Δ · BG · tan θ = w · x | USNA EN400 | BG stimato |
| Aria compressa | VIIC: 12 bombole da 325 l a 205 at | M.Dv. 371,181 (1940) | verificato |
| Pompe di sentina | VIIC: 1658 l/min a 15 m, 700 a 105 m | M.Dv. 371,181 (1940) | verificato, 57 m ricostruito |
| Timoni di profondità | VIIC: 4,8 m² a prora, 4,5 a poppa, fino a 30–35° | M.Dv. 371,181 (1940) | portanza ipotizzata |
| Portanza dello scafo | derivate del SUBOFF, adattate alla snellezza | Roddy 1990, da Kıyçak e Kınacı 2023 | adattamento ricostruito |
| Risalita della nafta | legge di Johansen, 7,6 cm/s per gocce di 2 mm | Nordam et al. 2020 | diametro ipotizzato |
| Errore di mira | E = √(60² + 240 v² + 22 v³) iarde, scalato con il tempo cieco | OEG Report 51, 1946 | verificato |
| Errore di mira aereo | medie 139 × 66 piedi lungo la rotta, 124 × 75 al traverso | OEG Report 51, 1946, cap. 12 | verificato |
| Implosione | compressione in 37 ms | Rule 2018 (USS Scorpion) | forma di resa |

Le fonti complete, con pagine e collegamenti, sono in:

- [`docs/FONTI-RISPOSTA.md`](docs/FONTI-RISPOSTA.md): bolla, getto, frusta, superficie
- [`docs/FONTI-LAMIERA.md`](docs/FONTI-LAMIERA.md): lamiera, ordinate, spessori, petali
- [`docs/FONTI-CONSEGUENZE.md`](docs/FONTI-CONSEGUENZE.md): acqua, assetto, cloro, nafta, implosione
- [`docs/FONTI-POMPE-TIMONI.md`](docs/FONTI-POMPE-TIMONI.md): pompe, timoni, motori, condotta dell'equipaggio
- [`docs/FONTI-INTERNI.md`](docs/FONTI-INTERNI.md): paratie, locali, arredi, che cosa è ricostruito
- [`docs/FONTI-PROBABILITA.md`](docs/FONTI-PROBABILITA.md): errori di mira, probabilità di colpo, confronto con la guerra
- [`docs/FONTI-ARMI-AEREE.md`](docs/FONTI-ARMI-AEREE.md): bombe, sgancio, errori di mira aerei, casi, battello a galla
- [`docs/PIANO-MOTORE-DANNI.md`](docs/PIANO-MOTORE-DANNI.md): piano delle fasi e stato

### Limiti dichiarati

- La distanza fra baricentro e centro di carena degli U-Boot non è stata trovata: gli
  assetti grandi dipendono da una stima.
- I 250 m di collasso del VIIC non hanno conferma in un documento d'epoca.
- Nessun tasso di produzione del cloro: la nebbia nei locali batterie è solo resa.
- La condotta dell'equipaggio (quando soffia, pompa, accelera) è un'ipotesi ispirata alle regole d'immersione.
- In U-99, U-110, U-175 e U-505 motori e timoni sono spenti perché il battello vero venne su subito: è dedotto
  dall'esito, non documentato.
- Il manuale del VIIC dà per le pompe anche una tabella più severa delle portate usate qui.
- Negli eventi storici lo scarto in metri quasi mai è documentato: è scelto dal modello,
  e la scheda lo dice.
- La probabilità di colpo è più ottimista della storia, soprattutto per l'Hedgehog.
- Delle bombe aeree non è stata trovata la velocità di discesa in acqua: 3 m/s è una stima. Tutti gli aerei
  attaccano da 30 m a 175 nodi, anche nei casi in cui quello vero fece altro.
- Interni: la disposizione del Tipo II e molti dettagli del XXI sono ricostruiti; dove trafilano i giunti è un'ipotesi.
- Non sono modellati fondale, sbandamento trasversale, artiglieria, razzi e siluri a ricerca acustica.

## Struttura

| Percorso | Contenuto |
|---|---|
| `src/sim/model.ts` | Modello di danno: Cole, bolla, raggio di rottura, livelli, allagamento |
| `src/sim/timeline.ts` | Linea del tempo: tempo reale ↔ tempo a schermo per fase |
| `src/sim/response.ts` | Getto della bolla, cicli, frusta dello scafo, effetti in superficie |
| `src/sim/plate.ts` | Lamiera fra le ordinate, numero di danno, petali |
| `src/sim/hydrostatics.ts` | Peso, assetto, soffiatura, caduta, emersione, implosione |
| `src/sim/crew.ts` | Pompe, timoni di profondità, motori: curve, superfici, che cosa si perde |
| `src/sim/fate.ts` | Sorte ricostruita e motivi del verdetto, in parole |
| `src/sim/odds.ts` | Probabilità di colpo: 8.000 attacchi con gli errori di mira dell'epoca |
| `src/sim/airdrop.ts`, `src/sim/fall.ts` | Sgancio dall'aereo: caduta, rotta, battello a galla |
| `src/state/link.ts` | Un caso in un indirizzo, da condividere |
| `src/i18n/lang.ts` | Lingua della pagina e `L(italiano, inglese)` |
| `src/sim/shape.ts` | Geometria parametrica degli scafi per famiglia |
| `src/render/` | Shader del danno, mare e cielo, post-processing, effetti, esportazione (`webm.ts` scrive il contenitore) |
| `src/render/interior/` | Interni: pianta, arredi, luce calcolata per locale, acqua, materiali; si costruiscono in un worker |
| `src/components/abisso/` | Interfaccia: `Controls`, `Viewport`, `Report`, casi, archivio, metodo |
| `src/components/abisso/scene/` | La scena (React Three Fiber): scafo, camere, interni, appendici; il palco è `Scene.tsx` |
| `src/data/` | Battelli, ordigni, eventi storici, batterie, struttura interna |
| `public/models/` | Modelli 3D in formato GLB, con provenienza in `README.md` |
| `public/archive/` | Tavole e fotografie d'archivio di dominio pubblico |
| `tests/` | `node:test` con alias `@/` (vedi `tests/alias.mjs`) |
| `scripts/` | Smoke test, fotogrammi dello studio e dei casi storici con Chromium, compressione dei modelli |
| `.github/workflows/` | A ogni push: tipi, stile, test, compilazione e prova della pagina in Chrome |

## Resa grafica

Tutto il dettaglio delle superfici è calcolato negli shader, in metri e nel riferimento del
battello; i modelli 3D danno solo forma e materiali di base.

- **Scafo**: corsi di lamiera e saldature, imbozzamento fra le ordinate al passo delle fonti, ruggine che
  cola dagli ombrinali, velo verde al galleggiamento, scafo bagnato all'emersione.
- **Acqua**: assorbimento che spegne prima il rosso, caustiche, fasci di luce, ombre, riflessi da un
  ambiente che cambia con la quota.
- **Danno**: rilievo delle ammaccature dallo stesso profilo del calcolo; il contorno dello squarcio è
  una sola funzione, condivisa fra shader e geometria dei petali (un test le confronta).
- **Interni**: luce delle lampade calcolata su una griglia per ogni locale, con le ombre degli arredi; targhe,
  quadranti e scritte disegnati dal codice; circa mezzo milione di triangoli per battello, nessun file in più.
- **Cielo**: aerei parametrici con giunti e vetrate, bombe che si inclinano lungo la traiettoria, colonne d'acqua fatte
  di migliaia di getti con peso e freno dell'aria.
- **Scoppio**: lampo con luce propria, bolla con riflessione totale e schiuma, getto d'acqua al primo collasso,
  distorsione del fronte.

Che cosa è calcolato e che cosa è resa è scritto nei sorgenti. Se la scena va a scatti: *Vista* →
*Qualità alta* spenta toglie ombre, caustiche e grana fine.

## Tecnologie

Vite 8, React 19, TypeScript, three.js con React Three Fiber e drei, postprocessing,
zustand, Recharts, Tailwind 4. Il danno è disegnato in shader sul materiale standard
(`onBeforeCompile`), con una copia GLSL della curva degli effetti confrontata nei test
con quella del modello.

## Origine e crediti

- La prima versione è nata come prototipo in Grok App Builder; qui è stata estratta in
  un sito statico e poi estesa (motore del danno, ricostruzione nel tempo, conseguenze,
  lettura analitica, casi storici).
- I modelli 3D di battelli e ordigni sono stati generati con
  [Thrixel](https://thrixel.com) a partire da descrizioni e piani d'epoca; non sono
  rilievi e hanno difetti noti, elencati in `public/models/README.md`. Gli interni sono invece costruiti dal codice.
- Le fotografie d'archivio sono di dominio pubblico (US Navy, Imperial War Museums con
  Crown Copyright scaduto); le didascalie nell'app riportano la collocazione.
- Sviluppo assistito da Claude Code.

## Licenza

Il codice è software libero, distribuito con licenza
[GNU General Public License versione 3](LICENSE) o successiva (GPL-3.0-or-later): si può
usare, studiare, modificare e ridistribuire, a patto che le versioni derivate restino sotto
la stessa licenza. È fornito senza alcuna garanzia.

Le fotografie in `public/archive/` sono di dominio pubblico e non sono coperte dalla
licenza del codice; le didascalie nell'app ne riportano la collocazione.
