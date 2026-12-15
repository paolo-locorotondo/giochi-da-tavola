# Piano — il dado di Tabù dentro Tabù

Stato: **da decidere se vale la pena** (2026-12-14). Nessuna implementazione. Dipende dal lavoro «squadre con membri e giri
completi» (già su `main`), perché due facce usano i giocatori.

## 1. Cosa c'è oggi

Il dado esiste solo nel gioco **Dadi**, come dato: `games/dadi/data/it/modelli.json` (id `t5`, «Taboo», 5 facce
equiprobabili, con un testo `info` che le spiega; in inglese `data/en/modelli.json`). Il lancio è `lancia()`
(`games/dadi/src/logica.ts`), il dado animato e il tasto «i» stanno in `games/dadi/src/ui/DadiApp.tsx`. In Tabù nessuna faccia
ha un effetto.

## 2. Le facce e cosa farebbe l'app (scelte dell'utente del 2026-12-14)

| Faccia | Regola | In app | Lavoro |
|---|---|---|---|
| Tempo doppio | la mano dura il doppio | `secondiTurno × 2` per quella mano; il timer è un istante assoluto, quindi regge il refresh | piccolo |
| Taboo classico | nessun effetto | — | nullo |
| Statua di sale | chi descrive resta immobile | solo un avviso (i gesti sono già vietati dalle regole) | piccolo |
| Indovino singolo | risponde un solo compagno | solo un avviso: **lo decidono i giocatori a voce** | piccolo |
| Tutti in gioco | anche gli avversari possono indovinare | **quarto pulsante «Indovinata dagli avversari»: il punto va all'altra squadra** | medio |

«Tutti in gioco» è l'unico cambio di logica: un nuovo esito della carta (oltre a indovinata, vietata detta, passata) che dà
+1 alla squadra avversaria. Tocca `EsitoCarta`, `punteggioTurno`/`chiudiTurno`, `spostaCarta` (correzione a fine turno, che
diventa a quattro liste), il riepilogo del turno e quello finale, i test.

## 3. Come si usa

- **Impostazione «Usa il dado»** nella creazione della partita, **spenta di base**: spenta, il gioco resta com'è oggi.
- **Il dado esce da solo all'inizio della mano** (scelta dell'utente): quando si tocca «Via!» l'app tira, mostra la faccia
  e la sua regola per un attimo sopra il timer, e la tiene visibile per tutta la mano. Con il movimento ridotto niente
  animazione.
- La faccia si salva nella partita: un refresh non fa ritirare.
- Lo storico e il riepilogo finale dicono quale faccia è uscita in ogni mano.

## 4. Riuso del codice

Non far dipendere Tabù da `@gdt/dadi` (un gioco da un altro gioco). Estrarre il necessario in un pacchetto comune,
`packages/dado` (`@gdt/dado`): `lancia`, il generatore casuale e il componente del dado animato (scena e CSS oggi in
`games/dadi`). Dadi e Tabù lo importano. I testi delle 5 facce restano due copie (Dadi e Tabù): è un doppione piccolo e
accettabile, perché in Tabù hanno un effetto e una regola da mostrare.

## 5. Passi e stima

| # | Passo | Stima |
|---|---|---|
| 1 | Estrarre `@gdt/dado` e far usare il pacchetto a Dadi (gli e2e di Dadi devono restare verdi) | 2 h |
| 2 | Logica: impostazione, `tiraDado` puro (con seme), faccia salvata, `secondiDellaMano`, unit test | 1,5 h |
| 3 | «Tutti in gioco»: quarto esito, punteggio, correzione a fine turno a quattro liste, riepiloghi, test | 2,5 h |
| 4 | UI: lancio all'inizio della mano, faccia e regola sopra il timer, storico; testi it/en; e2e | 2 h |
| 5 | README, regolamento, CHANGELOG, verifica visiva a 375 px scuro e chiaro | 0,5 h |

Totale circa **8–9 ore**. Il valore sta soprattutto in «Tempo doppio» e «Tutti in gioco», che cambiano davvero la mano;
«Statua di sale» e «Indovino singolo» in app sono solo avvisi, gli stessi che si avrebbero tirando un dado vero.

## 6. Vale la pena?

- **Sì, se** il dado lo usate davvero al tavolo: l'app tiene il tempo doppio e il punto agli avversari senza contare a mano.
- **No, se** basta tirarlo a voce o con l'app Dadi: l'unico vantaggio vero sarebbe il conteggio di «Tutti in gioco».
- Via di mezzo: solo «Tempo doppio» e gli avvisi (passi 1, 2, 4: circa 5–6 ore), senza il quarto pulsante.
