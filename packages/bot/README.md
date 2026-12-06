# @gdt/bot

Il gioco contro i bot su un solo telefono, comune a Scopa, Burraco e Ultima!. Il telefono fa da server per sé
stesso: riusa la macchina a stati del modulo online del gioco. Chi gioca siede al posto 1; ai posti 2..n ci sono
i bot, tutti dello stesso livello.

## Cosa c'è

| Ingresso | Contenuto |
|---|---|
| `@gdt/bot/logica` | Puro, senza React: `LIVELLI` / `Livello`, `VELOCITA` / `Velocita`, `creaGiocoLocale`. Lo usano le logiche dei giochi (e quindi il server). |
| `@gdt/bot` | In più la parte React: `usaPartitaLocale` (salvataggio e ripresa dopo un refresh), `usaTurniBot` (turni dei bot con la pausa della velocità, nuovo tentativo se una mossa non riesce, errori delle mie mosse), `SceltaVelocita`, `EsciPartita`, `caso` (seme a 32 bit). |

`creaGiocoLocale` riceve dal gioco `nuovoStato`, `applica`, `traduci`, `vistaPer` del modulo online, la funzione che
crea l'errore del gioco e le fasi in cui la partita si può salvare; restituisce `nuovaPartitaLocale`, `agisci`,
`botDiTurno`, `pausaBot`, `muoviBot`, `vistaLocale`, `eSalvataggio`, `riprendi`. Lo stato del gioco deve avere
`fase`, `nomi` e `partita: { turno, fine } | null`; il modulo online deve accettare `occupa`, `avvia` e
`{ tipo: "bot", posto, livello }`.

## Usarlo in un gioco

`games/<gioco>/src/offline.ts`:

```ts
import { creaGiocoLocale } from "@gdt/bot/logica";
const locale = creaGiocoLocale({
  errore: (c) => new ErroreGioco(c),
  nuovoStato, applica, traduci: giocoOnline.traduci,
  vistaPer: (s, posto, host) => vistaPer(s, posto, host),
  fasiSalvabili: ["partita", "fineRound"],
});
export const { IO, nuovaPartitaLocale, agisci, botDiTurno, pausaBot, muoviBot, vistaLocale, eSalvataggio, riprendi } = locale;
```

Un gioco può ridefinire una funzione (Ultima! allunga `pausaBot` per lasciare il tempo di dire «Ultima!», passa
l'ora a `muoviBot` e chiude la finestra di taglio in `riprendi`) e aggiungere regole sue (`controlla`, `vietate`).

Nella UI (`*Locale.tsx`): `usaPartitaLocale` per la partita, `usaTurniBot` nella schermata di gioco, poi
`SceltaVelocita` ed `EsciPartita` sotto il tavolo. I testi comuni (velocità, «Esci dalla partita») stanno in
`src/locales/{it,en}.ts`; il resto (livelli spiegati, «sta pensando…») resta al gioco.

## Test

`pnpm --filter @gdt/bot test`: `locale.test.ts` su un gioco finto (posti, permessi, mosse dei bot, vista,
salvataggio) e `ui/Comandi.test.tsx`.
