# Piano — giochi di carte a «schermo intero» (senza scorrimento)

Stato: **decisioni prese il 2026-12-07 (vedi §8)**. Fatti i passi 1, 2, 3 e 6 (Burraco su `SchermataCarte`, 0.36.0): **punto di arresto**, si decide con l'utente se portare il sistema a Scopa (passo 4) e Ultima! (passo 5). Fatti i passi 1 (script di misura) e 2 (componenti `SchermataCarte`, `FoglioCarte`, `MenuPartita`, 2026-12-07); nessun gioco li usa ancora, quindi l'app non cambia. Le due colonne in orizzontale e lo scroll di emergenza sono scritti ma **da vedere a occhio** solo quando Burraco li usa (passo 6). Base: versione 0.35.0. Misure rifatte il 2026-12-07 con `apps/web/scripts/misura-schermo-intero.mjs` (vedi §2): da allora le schede «Noi»/«Loro» (`.bu-squadre`) non esistono più, i punti stanno in una riga sopra il tavolo e i pozzetti sono due mazzetti accanto al mazzo.
Quando il lavoro è finito le scelte vanno nei README dei giochi e in [decisioni.md](decisioni.md), e questo file si elimina.

**Obiettivo.** Mentre si gioca a carte (Scopa, Burraco, Ultima!, poi Briscola e Sette e mezzo) la pagina non scorre
né in alto né in basso: tutto ciò che serve per giocare sta nello schermo visibile. Se le combinazioni di Burraco
aumentano, l'altezza del tavolo **non** cresce.

## 1. Dove siamo

Il tavolo comune c'è ed è usato da tutti e tre i giochi: `TavoloCarte`, `PostoGiocatore`, `ZonaCarte`, `SegnapostoPosa`,
`BarraAzioni` / `AzioniCompatte`, `RegistroEventi`, `PannelloInfo` / `BottoneInfo`, `RiquadroDettaglio`
(`packages/carte/src/tavolo/index.ts`) e `Mano` (`packages/carte/src/ui/Mano.tsx`). Con la 0.33.0 lo schermo largo è
fatto (container query del ventaglio, `cartePerRiga.ts`, contenitore largo) e le azioni della mano stanno nella riga del
titolo. **Resta:** la pagina è ancora una colonna che scorre (testata sticky, stato, punteggi, tavolo, mano, barra,
registro, velocità, «Esci»); Burraco, quando tocca a me, scorre da solo fino a mazzo e mano
(`games/burraco/src/ui/Tavolo.tsx:137-146`), è un palliativo; le combinazioni crescono in altezza senza limite
(`.cg-zona-colonna`, `packages/carte/src/tavolo/tavolo.css:193-236`); gli avvisi di Ultima! si impilano
(`games/ultima/src/ui/Tavolo.tsx:315-405`). Il resto del vecchio piano (scarti nascosti, punteggi accanto ai posti,
angolo del «10», attesa di Burraco in partita veloce) è nei TODO di decisioni.md.

## 2. Il problema, misurato

Misure reali a 375×667 (Chromium, Playwright fuori dalla suite, vite su porta 5399, chiuso a fine lavoro; partite contro i
bot appena iniziate, tema scuro; in px, altezza dell'elemento):

| Blocco | Scopa a 2 | Ultima! a 6 | Burraco a 4, poche comb. | Burraco a 4, «tanti tris» (*) |
|---|---|---|---|---|
| Padding app + testata sticky (`.barra-gioco`, `index.css:42,435`) | ~24 + 73 | ~24 + 73 | ~24 + 73 | ~24 + 73 |
| Stato / «Mano n · fino a» | 71 | 22 + 21 | 21 | 21 |
| Punteggi squadre (`.bu-squadre`, tolti nella 0.34.5: ora in una riga sopra il tavolo) | (nel 71) | — | 88 (superato) | 88 (superato) |
| Tavolo (`.cg-tavolo`, posti + zone) | 231 | 242 | 421 | 905 |
| Mano (`.cg-mano`, ventaglio + titolo) | 231 | 203 | 337 | 337 |
| Anteprima / barra azioni | 42 | (in mano) | 21 | 21 |
| Registro «Cosa è successo» (chiuso) | 58 | 58 | 58 | 58 |
| Velocità bot, «Esci», versione (sotto la sezione) | ~135 | ~135 | ~135 | ~135 |
| **Altezza pagina** | **1029** | **942** | **1357** (da rimisurare) | **~1840** (da rimisurare) |
| Eccedenza su 667 | +362 | +275 | +690 (da rimisurare) | ~+1170 (da rimisurare) |

(*) Caso «Tanti tris e scale lunghe, a 4» di `prova-carte.html` (tavolo misurato lì, totale stimato: 1357 − 421 + 905): zona «Loro» 370 px, «Noi» 225 (poche comb.: 162 e 162);
nella pagina di prova l'altezza totale è 1668 senza testata dell'app. Le colonne si sovrappongono già
(`--cg-passo-colonna` 1,3 rem, `burraco.css:53-62`) ma ogni combinazione lunga è alta ~120-190 px e quelle che non
stanno in riga vanno a capo (`.cg-zona-colonne` è `flex-wrap`, `tavolo.css:193`). A 375×812 la partita sta in 740 px
utili solo se l'eccedenza è < 145 px: nessuno dei casi ci sta senza lavoro.

**Rimisurato il 2026-12-07 (0.35.0, tema scuro, partita appena iniziata)** con `node apps/web/scripts/misura-schermo-intero.mjs`
(server di sviluppo su porta 5399; `--tema`, `--solo`, `--porta`). Altezza pagina, e tra parentesi quanto scorre oltre lo schermo:

| Caso | 375×667 | 375×812 | 768×1024 | 1280×800 |
|---|---|---|---|---|
| Scopa a 2 | 1029 (+362) | 1029 (+217) | 1043 (+19) | 1066 (+266) |
| Ultima! a 6 | 967 (+300) | 967 (+155) | 1024 (sta) | 970 (+170) |
| Burraco a 4, poche comb. | 1167 (+500) | 1167 (+355) | 1198 (+174) | 1169 (+369) |
| Burraco a 4, «tanti tris» (prova-carte) | 1535 (+868) | 1535 (+723) | 1604 (+580) | 1552 (+752) |

Blocchi a 375 px: testata 73; tavolo 231 (Scopa), 242 (Ultima!), 335 (Burraco), 860 (Burraco «tanti tris»); mano 257 / 180 / 337 / 337;
registro chiuso 58. Il caso «tanti tris» ha la pagina di prova, senza testata dell'app. Quindi **a 375×812 nessun caso sta**
(Ultima! per 155 px, Burraco per 355+) e anche su tablet e PC la partita scorre: il lavoro serve a tutte le dimensioni.

Lettura: anche **Scopa e Ultima! non stanno** a 667 (+362 e +275), per cui servono sia un layout a aree fisse sia il
recupero di altezza di ogni blocco; Burraco ha in più il problema della crescita.

## 3. Principi del layout «schermo intero»

- **La partita è alta quanto lo schermo visibile**: contenitore `height: 100dvh` (con ripiego `100vh`) in colonna, la
  testata dell'app dentro il conto; margini con `env(safe-area-inset-*)` (già in `.app`, `index.css:42`). `overflow: hidden`
  sulla pagina solo **durante la partita**; setup, fine mano e fine partita restano pagine normali che scorrono.
- **Aree fisse** (dall'alto): testata compatta (indietro, nome gioco, punteggi in una riga, menu «⋯»); tavolo (flessibile:
  prende lo spazio che resta); mano; barra azioni. Mano e azioni **non scorrono mai** e hanno altezza prevedibile.
- **Sempre visibili**: mano, azioni, «cosa fare» (titolo della mano), di chi è il turno, mazzo, scarti / carte a terra / carta
  scoperta, conteggio carte degli avversari.
- **In pannelli richiamabili** (foglio dal basso o dall'alto, `RiquadroDettaglio` esteso): registro «Cosa è successo»,
  punteggi dettagliati e pozzetti, velocità dei bot, «Esci dalla partita», regole, elenco combinazioni (Burraco), scarti
  (già `BottoneInfo`). Un solo pulsante «⋯» in testata apre un menu con velocità, regole, esci; il registro ha il suo pulsante
  con puntino quando c'è una novità.
- **Il tavolo cede altezza**: se non basta, nell'ordine: carte della mano più piccole (il ventaglio già lo sa fare con le
  container query e `useCartePerRiga`), mano su una riga sola sovrapposta di più, posti avversari ridotti a una riga di
  pillole (nome + n. carte), zone con scroll interno (solo lì). **Mai** lo scroll della pagina.
- **Tastiera e lettore di schermo**: l'ordine nel DOM resta stato → posti → zone → mano → azioni; i pannelli sono dialog con
  `aria-modal`, focus intrappolato, Esc chiude, il focus torna al pulsante che li ha aperti (come `RiquadroDettaglio`);
  `role="status"` per il turno resta; ogni zona con scroll interno è focalizzabile (`tabindex=0`, nome accessibile) e
  scorre con le frecce. Con la tastiera del telefono aperta (campi nel setup, non in partita) l'altezza usa `dvh`: nessun
  campo di testo in partita, quindi nessun problema; da verificare nei pannelli.
- **Movimento ridotto**: niente scroll animato (si elimina l'effetto di Burraco); i pannelli compaiono senza transizione.
- **Testo ingrandito / zoom**: la verità è l'altezza in `dvh`, non i pixel. Se a testo grande (es. 200%) i blocchi fissi non ci
  stanno, scatta una **modalità di emergenza**: la pagina torna a scorrere (come oggi) invece di tagliare qualcosa. Si rileva
  con un `ResizeObserver` sull'area del tavolo: sotto un'altezza minima (es. 7 rem) → classe «scorri». Così non si perde mai
  un'azione. Il criterio di «fatto» si misura con testo al 100%.
- **Orizzontale sul telefono** (667×375): lo schermo è basso; il layout passa a due colonne (tavolo a sinistra, mano e azioni
  a destra) sopra 40 rem di larghezza e < 30 rem di altezza. Da non trascurare ma non è il caso peggiore.

## 4. Il punto difficile: le combinazioni di Burraco

Obiettivo: altezza della zona combinazioni **costante** (circa 150-190 px a 375×667 per le due squadre insieme) con 0 o 20
combinazioni. Opzioni:

| | Idea | Pro | Contro | Quando conviene |
|---|---|---|---|---|
| **a** | Zona ad altezza fissa, scroll interno (orizzontale: combinazioni affiancate, in una riga per squadra) | Poco codice; le colonne restano com'è oggi; gesto naturale | Scroll nascosto (si perde cosa c'è fuori vista); due zone con scroll ravvicinate sono scomode; conflitto con gesti di sistema | Come base, con indicatore «+3 →» e ombra al bordo |
| **b** | Colonne più compresse: passo ridotto quando sono tante (solo l'angolo con valore e seme, ~0,9 rem), tocco per il dettaglio (`RiquadroDettaglio` c'è già) | Si vede tutto in poco spazio; riusa il dettaglio | Sotto ~0,9 rem l'indice non si legge; bersaglio di tocco stretto (< 44 px) | Fino a ~8 combinazioni; combinabile con a |
| **c** | Riassunto per combinazione: pillola «Scala ♥ 3-9» o «Tris 7 ×3», con mini-seme e conteggio; la scala lunga con burraco in evidenza | Altezza minima e prevedibile (una pillola ~32 px, 2-3 per riga); si legge subito cosa c'è; ottimo per lettore di schermo (testo vero) | Si perde il colpo d'occhio delle carte; serve scrivere un buon testo breve (it/en); la matta si indica col simbolo | Quando le combinazioni passano una soglia; unico modo per 20+ |
| **d** | Foglio a scomparsa «Combinazioni» (Noi / Loro) con conteggio sul tavolo («Noi 4 · Loro 6») | Il tavolo non si occupa mai; foglio può essere alto e scorrere | Un tocco in più per vedere; il tavolo sembra vuoto, perde l'idea di «tavolo vero» | Telefono piccolo (375×667) |
| **e** | Schede «Noi / Loro» (una squadra alla volta) | Dimezza l'altezza; il gesto è chiaro | Non si vedono le due squadre insieme; la squadra avversaria conta per decidere cosa attaccare | Solo se a, b, c non bastano |
| **f** | Schermo largo: combinazioni di lato (colonna a sinistra/destra del tavolo e della mano), altezza = quella dello schermo | Molto spazio, nessuna sovrapposizione; c'è già il contenitore largo | Non aiuta il telefono | Da 64 rem di larghezza e altezza ≥ 600 |
| **g** | **Mini-carte con ritaglio di scala**: una scala lunga mostra le prime/ultime 2 carte e un «…» con il numero (es. «3 4 … 9»), tocco = dettaglio | Altezza di una scala lunga = quella di una corta (3 carte); la carta in cima serve per attaccare | Le carte intermedie sono nel dettaglio; l'attacco ai lati non cambia | Scale lunghe (burraco) sul telefono |
| **h** | **Griglia a riga unica** per squadra, ordine: burraco (puliti, sporchi), poi tris, poi scale; ogni cella = colonna compressa + etichetta | Prevedibile; la squadra mia sopra la mano è la più vicina al pollice | Richiede regole di ordinamento | Con a o b |

**Raccomandazione (combinata, per soglie).**
- **Telefono** (< 48 rem): una **riga per squadra** (opzione h), altezza fissa, ognuna con **scroll orizzontale** (a) e colonne
  compresse (b) con la scala lunga ritagliata (g) fino a ~5 combinazioni per squadra visibili; oltre una soglia (es. 6) le colonne
  diventano **pillole** (c) nella stessa riga. Ogni riga ha un contatore («Noi · 7») che apre il **foglio «Combinazioni»**
  (d) con l'elenco completo, le carte a ventaglio e «Attacca qui». Così l'altezza è costante e nulla è irraggiungibile.
- **Tablet e PC** (≥ 48 rem): le colonne come oggi, ma con **altezza massima** in `dvh` e scroll interno solo sopra la soglia;
  da 64 rem le combinazioni di lato (f).
- **Scartate**: schede Noi/Loro (e) come soluzione di base (si perde il confronto), si tiene solo come ripiego se il test a
  375×667 dice che due righe non stanno.

Da provare a occhio prima di scegliere (passo 3 del §7): costruire la riga per squadra con il caso «tanti tris» di
`prova-carte.html` e guardare 375×667 in scuro e chiaro.

## 5. Gli altri giochi

| Gioco | Problema | Proposta |
|---|---|---|
| Scopa | Tante carte a terra (fino a ~10+) vanno a capo in `.cg-zona-fila` (`tavolo.css:160`); la mano da 3 carte e «Posa qui» occupano 231 + zona | Zona terra ad altezza fissa con riga che va a capo fino a 2 righe, oltre scroll interno o carte che si sovrappongono (come le colonne); «Posa qui» sempre nella stessa posizione; punteggio nella testata |
| Ultima! | Fino a 10 giocatori: 3 posti per lato + sopra (`disponiPosti`); avvisi (taglio, cumulo, sfida, scelta colore, scambio, bersagli: `Tavolo.tsx:315-405`) si impilano sopra la mano e spingono giù tutto | **Un solo «avviso attivo»**: un foglio/banda con altezza fissa sopra la mano (o sopra le azioni) che mostra l'avviso in corso con le sue azioni; mai due insieme (la logica ne ha uno alla volta, tranne «in attesa di…» che diventa testo del posto). La scelta del colore diventa foglio con 4 pulsanti grandi |
| Burraco | (dopo la 0.34.5 i punti sono già in una riga sopra il tavolo e `.bu-squadre` non c'è più: da rivedere) Punteggi in `.bu-squadre` (88 px); pozzetto da prendere; «Cosa fare» ripetuto in anteprima e titolo | Punteggi e pozzetti nella testata (una riga: «Noi 340 · Loro 215») e nel foglio «Punteggi»; anteprima della scelta dentro la riga del titolo della mano |
| Fine mano / fine partita | Oggi `FineMano` si impila sopra il tavolo | Foglio a tutto schermo (o pagina normale che scorre) con tabella dei punti; fuori dalla partita, quindi lo scorrimento è ammesso |
| Briscola / Sette e mezzo | Pochi blocchi: mano 3 carte, presa al centro, banco | Usano subito `SchermataCarte` senza zone con scroll; il banco di Sette e mezzo è un posto speciale (già previsto) |

## 6. Cosa diventa comune e cosa resta ai giochi

Comune in `packages/carte/src/tavolo/` (riusa i componenti esistenti):

| Nuovo / esteso | Cosa fa |
|---|---|
| `SchermataCarte` | Colonna a `100dvh` con aree: `testata` (nome, punteggi, menu), `tavolo` (children), `mano`, `azioni`; slot per `avviso` e `fogli`; classe «scorri» di emergenza; dichiara all'app «schermo intero» (c'è già `segnalaSchermoIntero` di `@gdt/preferenze`, ma oggi nasconde la barra: serve la variante «con barra compatta») |
| `FoglioCarte` | Foglio dal basso (estende `RiquadroDettaglio`): titolo, chiudi, focus, Esc, altezza massima in `dvh`, scroll interno |
| `MenuPartita` | Pulsante «⋯» con voci: registro, punteggi, velocità bot, regole, esci (le voci le passa il gioco) |
| `ZonaCarte` esteso | `altezzaMax`, `scorri: "orizzontale"`, compressione automatica dal numero di gruppi, modalità `riassunto` (pillole) |
| `RegistroEventi` | Da accordion a contenuto di `FoglioCarte`, con indicatore di novità |

Restano ai giochi: regole e testi (`locales/{it,en}.ts`), il contenuto delle zone, gli avvisi e le loro azioni, i punteggi,
l'ordine delle squadre, i testi brevi delle pillole. Il modulo comune dei bot (`packages/bot`) è già fatto: «Esci» e «velocità dei bot» sono
`EsciPartita` e `SceltaVelocita`, da spostare nel menu «⋯».

## 7. Passi (piccoli e verificabili)

Criterio di «fatto» per ogni passo che tocca un gioco: **nessuno scroll della pagina in partita** (`scrollHeight <=
innerHeight` misurato con uno script) a 375×667, nei casi normali e (Burraco) nel caso «tanti tris»; poi 768×1024 e
1280×800; screenshot scuro e chiaro a 375, checklist `ui-mobile-checklist`.

| # | Passo | Rischio / stima |
|---|---|---|
| 1 | Misura ripetibile: script di sviluppo (fuori dalla suite) che stampa altezze dei blocchi e `scrollHeight` per Scopa 2, Ultima! 6, Burraco 4 (con `prova-carte.html` e il caso «tanti») a 375×667, 375×812, 768×1024, 1280×800. È il metro di «fatto» | Basso / piccolo |
| 2 | `SchermataCarte` + `FoglioCarte` + `MenuPartita` con test unitari; l'app nasconde il piè di pagina e riduce la testata in partita | Medio / medio |
| 3 | Prova visiva della zona combinazioni (§4) su `prova-carte.html`: righe per squadra, compressione, pillole; scelta con l'utente sui disegni | Medio / medio |
| 4 | Scopa su `SchermataCarte` (il più semplice): registro, velocità, esci nei pannelli; punteggio in testata. Adattare e2e `scopa-*` | Medio / medio |
| 5 | Ultima! su `SchermataCarte`: avviso unico, foglio colore e bersagli, posti a 10; e2e `ultima-*` | Alto / grande |
| 6 | Burraco: punteggi in testata, zona combinazioni a righe (a+b+g), foglio «Combinazioni», tolto lo scroll automatico (`Tavolo.tsx:137-146`); e2e `burraco-*` | Alto / grande |
| 7 | Soglia delle pillole (c) e elenco completo; caso «tanti tris» e 20 combinazioni | Medio / medio |
| 8 | Testo ingrandito: modalità «scorri» di emergenza, prova a 150% e 200% | Medio / piccolo |
| 9 | Tablet e PC: altezza massima in `dvh`, combinazioni di lato da 64 rem (f), snapshot `largo-*` | Medio / medio |
| 10 | Orizzontale sul telefono (due colonne) | Medio / medio |
| 11 | Briscola come primo gioco nato su `SchermataCarte` (collaudo del sistema) | Medio / grande |

**e2e da adattare.** Molti usano `scrollTo`, `scrollIntoView` o classi `cg-*`, `bu-*`, `ul-*`, `sc-*`: `burraco-bot`,
`burraco-online`, `ripresa`, `lingua`, `scopa-bot`, `scopa-online`, `scopa-veloce`, `scopa-aiuti.ts`, `ultima-bot`,
`ultima-online`, `ultima-veloce`, `largo` (`apps/web/e2e/`). Regola: riscriverli su ruoli e nomi accessibili; i pulsanti
spostati nei pannelli (registro, velocità, esci) richiedono prima di aprire il menu; gli screenshot a pagina intera
(`schermataDallAlto` in `scopa-bot.spec.ts`) perdono senso: sarà lo schermo intero. Vanno rigenerati tutti gli screenshot
in partita, con un server di sviluppo avviato da zero.

## 8. Decisioni

### Prese con l'utente il 2026-12-07 (prevalgono sulla tabella sotto)

| # | Scelta | Note |
|---|---|---|
| 1 | **Schede «Noi / Loro»** per le combinazioni di Burraco sul telefono | Scelta diversa dalla raccomandazione: si vede una squadra alla volta, l'altezza è costante. Il passo 3 diventa il disegno delle schede (anche con il contatore dell'altra squadra sempre visibile, da valutare a occhio) invece del confronto tra righe, ritaglio e pillole. Da tablet e PC valgono le colonne con altezza massima (§4) |
| 2 | **Menu «⋯» unico** + puntino sul registro | Come raccomandato |
| 3 | **Riga in testata + dettaglio nel foglio** per Burraco e Scopa; **Ultima! resta com'è** | In Ultima! il tavolo ha solo i giocatori, la carta a terra e il mazzo: non serve toccare i punteggi |
| 4 | **Scroll di emergenza** a testo grande | Come raccomandato |
| 5 | **Pillole sotto 700 px di altezza, omino sopra** | Come raccomandato |
| 6 | **Orizzontale sul telefono: due colonne subito** | Non si aspetta il passo 10: entra nel passo 2 (`SchermataCarte`) e si prova su Burraco |
| 7 | **Ultima!: banda fissa** per l'avviso in corso + **foglio** per scelta colore e bersagli | Come raccomandato |
| 8 | **Burraco per primo** | Motivo dell'utente: Scopa e Ultima! oggi hanno tavolo e mano che già stanno nello schermo, lo scroll serve solo per registro e velocità dei bot. Se il refactor funziona su Burraco lo si porta agli altri giochi di carte, altrimenti si lascia tutto com'è (**punto di arresto** dopo Burraco) |
| 9 | **Togliere lo scorrimento automatico** di Burraco | Come raccomandato |

Nota sulla decisione 8: le misure del 2026-12-07 (§2) dicono che a 375×812 Scopa scorre di 217 px e Ultima! di 155; i blocchi sotto la partita (registro, velocità, esci) valgono ~190 px, quindi a 812 px mancano poche decine di pixel. A 667 px scorrono di 362 e 300. Per questo lo spostamento di registro e comandi nel menu «⋯» è la parte che porta più valore ai due giochi.

Ordine di lavoro aggiornato: passo 1 (fatto) → 2 (`SchermataCarte`, `FoglioCarte`, `MenuPartita`, con le due colonne in orizzontale) → 3 (schede Noi/Loro) → 6 (Burraco) → **si decide se proseguire** → 4 (Scopa) e 5 (Ultima!) → 7-9, 11. Il passo 7 (pillole) decade se le schede bastano; il 10 è assorbito dal 2.

### Tabella originale delle decisioni (prima della scelta)

| # | Decisione | Opzioni (pro / contro) | Raccomandazione |
|---|---|---|---|
| 1 | **Combinazioni di Burraco sul telefono** | a) riga per squadra con scroll orizzontale; c) pillole; d) solo foglio con contatore; e) schede Noi/Loro. Pro/contro in §4 | Combinata: righe + compressione + ritaglio, pillole oltre soglia, foglio con elenco completo; decidere guardando i disegni (passo 3) |
| 2 | **Registro, velocità, esci, regole nei pannelli** | Menu «⋯» unico (poco spazio, un tocco in più) oppure tre pulsanti in testata (più visibili, più larghi) | Menu unico + puntino sul registro |
| 3 | **Punteggi** | Sempre in testata (una riga) oppure sui posti (decisione del 2026-11-23, con «Mano 3 di 6 · a 11») oppure nel foglio | Riga in testata con il dettaglio nel foglio; i posti restano solo con nome e carte |
| 4 | **Se non ci sta (testo grande)** | Scroll di emergenza / tagliare / rimpicciolire le carte oltre il leggibile | Scroll di emergenza (non si perde mai un'azione) |
| 5 | **Posti avversari su 667 px** | Riga di pillole (compatto, perde omino) / omino come oggi (più alto) | Pillole sotto 700 px di altezza, omino sopra |
| 6 | **Orizzontale sul telefono** | Due colonne dedicate / lasciare lo scroll in orizzontale | Lasciare lo scroll in orizzontale fino al passo 10 |
| 7 | **Ultima!: avviso unico** | Foglio sopra la mano / banda nel posto del titolo | Banda sopra la mano ad altezza fissa; foglio solo per scelta colore e bersagli |
| 8 | **Ordine di lavoro** | Scopa → Ultima! → Burraco (rischio crescente) oppure Burraco per primo (problema vero, più difficile) | Scopa per collaudare `SchermataCarte`, Burraco subito dopo (passo 3 prima) |
| 9 | **Scorrimento automatico di Burraco** | Toglierlo (non serve più) / tenerlo in modalità emergenza | Toglierlo |
