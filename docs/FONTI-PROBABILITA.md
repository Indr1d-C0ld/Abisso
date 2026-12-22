# Fonti della probabilità di colpo

Ricerca del 22/12/2026. Stesse convenzioni di `FONTI-RISPOSTA.md`: "verificato" = letto nella
fonte; "ricostruito" = algebra o combinazione; "ipotesi" = scelta dichiarata.
Codice: `src/sim/odds.ts` (calcolo), `src/sim/odds.worker.ts` (fuori dal filo della pagina),
`src/components/abisso/OddsRead.tsx`. Il danno è quello del modello: qui cambia solo dove
cadono le cariche. 8.000 attacchi per caso, con seme fisso.

## Fonte principale

**C. M. Sternhell, A. M. Thorndike, *Antisubmarine Warfare in World War II*, OEG Report 51,
Washington 1946**, cap. 11, [trascrizione HyperWar](https://ibiblio.org/hyperwar/USN/rep/ASW-51/ASW-11.html).

| Dato | Valore | Dove | Stato |
|---|---|---|---|
| Errore probabile, lanci di poppa | E = √(60² + 240 v² + 22 v³) iarde, v in nodi | eq. 3, fig. 8 | verificato |
| Forma generale | E² = K₁² + K₂² (vt)² + K₃² (vt)³ | eq. 2 | verificato |
| Distribuzione | quasi gaussiana | p. 117 | verificato |
| Lancio in avanti (Hedgehog, 3 nodi, 12 s) | 41 iarde | tab. 3, es. 9 | verificato |
| Contatto perso | 176 iarde (lug.–dic. 1942), 279 (mar. 1944–mag. 1945) | tab. 2 | verificato |
| Quota ignota | uniforme fra 100 e 300 ft | tab. 4 | verificato |
| Squid | errore standard di quota 30 ft | tab. 4 | verificato |
| Ritrovare il contatto | 0,54 / 0,68 nave sola; 0,8 / 0,9 gruppo | tab. 5 | verificato |
| Attacchi ripetuti | P = Pₐ (1 − Cⁿ(1−Pₐ)ⁿ) / (1 − C(1−Pₐ)) | eq. 5 | verificato |

## Che cosa è ricostruito o ipotizzato

- **Nave a 15 nodi** durante l'attacco: ipotesi. Con 200 iarde di contatto perso e 25 s di
  discesa (le prove dell'eq. 3) dà un tempo cieco di 49 s; la fonte ne descrive uno tipico di 50.
- **Altre armi e quote**: i termini in v dell'eq. 3 sono scalati con il tempo cieco secondo
  l'eq. 2 (ricostruito).
- **Lanci in avanti**: K₁ = 39 iarde, cioè le 41 della prova meno i termini di moto. Lo stesso
  valore vale per lo Squid (ipotesi). Volo: parabola a 45° per 200 e 275 iarde (ricostruito).
- **Scarto tipo per asse** = E / 1,1774, relazione della gaussiana a due dimensioni.
- **Anni**: l'allestimento 1941 usa i dati più vecchi disponibili, che sono del 1942–43.
- L'errore è centrato sul battello: chi attacca tiene conto del moto stimato, e lo sbaglio di
  quella stima è già dentro E. L'orientamento dello schema è casuale.

## Controllo del metodo

Con le ipotesi della fonte (raggio letale fisso di 21 ft, battello a 61 m, da 2 a 5 nodi):

| Arma | Qui | OEG, tab. 4 |
|---|---|---|
| 10 cariche in fila | 3–5% | 6% (9 cariche) |
| Squid singolo / doppio | 13–17% / 21–22% | 16% / 26% |
| Hedgehog USA | 48–58% | 28% |

**L'Hedgehog qui è sovrastimato.** Il modello conta ogni urto sullo scafo esterno; contando solo
la pianta del corpo resistente si scende dal 55 al 40% circa. La fonte corregge anche per i
colpi di striscio (nota 17) e parla di risultati iniziali peggiori della teoria. Il valore
non è stato ritoccato per farlo tornare.

## Confronto con la guerra

- **OEG 51, tab. 9**, dati britannici per attacco: cariche 5,4 / 4,0 / 6,4 / 5,1 / 7,0% nei periodi
  dal primo semestre 1943 al primo trimestre 1945; Hedgehog 7,5 / 15,4 / 28,1 / 23%; Squid 18,2%
  singolo e 33,3% doppio (secondo semestre 1944), 62% (primo trimestre 1945). Nella
  trascrizione il primo semestre 1944 delle cariche è "604%", letto 6,4%.
- La fonte avverte che gli studi britannici scartano gli attacchi ritenuti inefficaci: quelli
  su tutti gli attacchi danno valori più bassi.
- **Il "60 a 1" delle cariche di profondità** (5.174 attacchi, 85,5 affondamenti), ripreso da molte
  sintesi, viene da una [tabella di NavWeaps](https://navweaps.com/Weapons/WAMBR_ASW.php) in cui il
  secondo semestre 1943 conta 4.011 attacchi, contro 554 e 404 dei semestri vicini. Con 401 il
  conto dà 3,7%, in linea con il 4,0% dell'OEG, e il totale scende a circa 18 a 1. **È una
  nostra deduzione: probabile refuso, non confermato.** Per questo la pagina non usa quel rapporto.
- Il calcolo resta più ottimista della storia: gli errori vengono da prove con contatto sicuro
  e quota nota, e "perdita probabile" comprende battelli che potevano emergere e arrendersi.
