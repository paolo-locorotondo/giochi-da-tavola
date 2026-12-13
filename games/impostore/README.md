# Impostore

Tutti ricevono la stessa parola segreta tranne uno (o più): l'impostore. Servono **almeno 3 persone**.

## Regolamento

1. Ognuno guarda la propria carta in segreto: vede la parola, oppure scopre di essere l'impostore.
2. A turno si viene indicati dall'app e ognuno dice a voce (se offline) o digita (se online) **un indizio** sulla parola, senza dirla. L'impostore bluffa.
3. Si discute e si **vota** chi sembra l'impostore.
4. Se votano un innocente, vince l'impostore.
5. Se scoprono l'impostore, lui ha un'ultima occasione: se **indovina la parola** vince lui, altrimenti vincono gli altri.

Impostori consigliati: 1 fino a 6 giocatori, 2 da 7 a 10, 3 da 11; mai più della metà dei giocatori meno uno.

## Modalità di gioco

### Offline (un solo telefono che gira sul tavolo)

Il telefono passa di mano: ognuno guarda la propria carta e lo ripassa, poi si vota toccando il nome. Non serve rete: funziona anche in modalità aereo
dopo la prima apertura ([come installarla](../../docs/app-installabile.md)).

### Online (ognuno col suo telefono)

Serve il server di gioco ([giocare con il PC](../../docs/guida-giocare-con-il-pc.md), [pubblicarlo online](../../docs/guida-deploy-online.md)).

- L'organizzatore scrive i nomi, sceglie categoria e impostori, se i voti sono visibili in diretta e se gli indizi si scrivono nell'app.
- Ottiene un **codice**, un link `…/impostore/CODICE` e un QR code. Ognuno tocca il proprio nome.
- Ognuno vede solo la propria carta; devono votare tutti (l'organizzatore vede chi manca e può sollecitare).
- Pareggio: ballottaggio tra i pari merito; se pareggiano ancora vince l'impostore.
- Refresh o schermo bloccato non fanno perdere il posto. Se il server non risponde entro 8 secondi l'app propone la modalità a un telefono.

Come funzionano stanze, token e sicurezza: [architettura-tecnica.md](../../docs/architettura-tecnica.md).

### Partita veloce (ognuno col suo telefono, senza scrivere i nomi)

Dalla schermata di creazione online, «Partita veloce»: ognuno scrive solo il suo nome. Se c'è già una stanza aperta di Impostore con posti liberi se ne vede la scheda («Stanza di Anna · 1 posto su 5 · Cibi · parole in Italiano») e si tocca «Entra nella stanza»; altrimenti chi tocca sceglie e apre la sua: **quanti giocatori** (da 3 a 10), **lingua e categoria delle parole** (anche «Casuale (tra tutte)»), **numero di impostori** (o «Automatico»), **voti in diretta**, **indizi scritti** e il **tempo d'attesa** (1, 2, 3 o 5 minuti), e ne diventa l'organizzatore. Chi entra accetta le impostazioni.

Nella sala d'attesa tutti vedono chi c'è e il tempo che resta. La partita parte da sola a stanza piena; l'organizzatore può aprire prima («Apri adesso con 4 giocatori») con almeno 3. Scaduto il tempo con almeno 3 giocatori parte un avviso di 10 secondi («Apri adesso» / «Continua ad aspettare»); con meno di 3 l'organizzatore sceglie «Aspetta ancora» o «Chiudi la stanza», e dopo 60 secondi senza risposta la stanza si chiude. Se l'organizzatore esce lo diventa il giocatore arrivato dopo di lui. Un telefono scollegato tiene il posto 30 secondi. Ognuno entra già con il nome scritto: non c'è la scelta «Tocca il tuo nome».

- **Impostori**: «Automatico» (quelli consigliati per i giocatori che partono davvero: 1 fino a 6, 2 da 7 a 10) oppure un numero scelto; `configVeloce(config, n)` in `src/online/gioco.ts` lo limita al massimo consentito per chi parte. Le impostazioni sono le stesse della modalità con un solo telefono e della stanza con codice.
- Dichiarazione in `src/online/modulo.ts`: `veloce: { posti: intervalloPosti(3, 10), anticipato: true, configVeloce }`; le impostazioni scelte all'apertura sono in `src/ui/online/ImpostazioniVeloce.tsx`.
- Finita la partita, «Nuova partita (stessa sala)» funziona come nelle stanze normali (stessi giocatori, categoria cambiabile, il numero di impostori resta quello scelto all'apertura).
- Test: `src/online/regole.test.ts` (`configVeloce`), `apps/server/src/veloce.test.ts` (sala, apertura anticipata, uscita) ed e2e `apps/web/e2e/impostore-veloce.spec.ts` (tre telefoni, due temi).

## Provarlo

```
pnpm install       # solo la prima volta
pnpm dev           # modifiche al codice, anche online e telefono → apri http://localhost:5173/impostore
docker compose up  # build vera, installazione e offline → apri http://localhost:8080/impostore
```

Passi dettagliati, firewall di Windows e problemi comuni: [provare-in-locale.md](../../docs/provare-in-locale.md).

## Cosa controllare

- Meno di 3 nomi, o nomi doppi: errore e la partita non parte. Il consiglio sugli impostori segue il numero di nomi.
- Ognuno vede la propria carta e dopo non resta visibile; l'impostore non vede la parola.
- Voto su un innocente: vincono gli impostori. Voto sull'impostore: campo per indovinare la parola (vale anche con maiuscole, senza accenti, con spazi in più).
- A fine partita compaiono parola e impostori; **Nuova partita** riparte. Nella stessa categoria la parola non si ripete subito.
- Con l'audio acceso (ingranaggio → Audio, spento di default): suono diverso per la vittoria dei civili o degli impostori; online anche il sollecito suona oltre a vibrare.
- Partita veloce: da 3 telefoni; sotto i 3 «Apri adesso» non compare; uscire dalla sala libera il posto; a fine partita l'organizzatore può farne un'altra.
- Online: nome già scelto non selezionabile, nessun telefono mostra la carta altrui, il refresh rientra nello stesso posto.

I test automatici (anche grafici) sono descritti in [test.md](../../docs/test.md).

## Struttura

```
src/logic/       partita dal seme, fasi, sessione a un telefono, validazione (logica pura)
src/online/      partita online, logica pura usata anche dal server
src/ui/          schermate React; ui/online/ per il collegamento WebSocket
src/locales/     testi dell'interfaccia (it.ts, en.ts) e regolamento
src/errori.ts    codici degli errori della logica (tradotti dalla UI)
src/errori-ui.ts traduzione dei messaggi d'errore ricevuti dal server
src/parole.ts    accesso alle parole (per lingua) e VERSIONE_DATI
data/<lingua>/parole.json   categorie: nome da mostrare e parole (it, en)
```

## Come cambiare o aggiungere le parole

Le «carte» di Impostore sono le parole, raggruppate per categoria in `data/<lingua>/parole.json` (oggi `it` e `en`). Non serve toccare il codice, tranne che per aggiungere una lingua.

Nel form si può scegliere **«Casuale (tra tutte)»**: la categoria si pesca fra tutte all'avvio della partita, con il seme della partita (stesso seme, stessa categoria), e resta quella per tutta la partita.

I **nomi dei giocatori** dell'ultima partita restano scritti nel form quando si torna alla configurazione (salvati sul telefono).

```json
"animali": {
  "nome": "Animali",
  "parole": ["cane", "gatto", "elefante"]
}
```

- **Aggiungere o togliere una parola**: modifica la lista `parole` della categoria. **Al massimo 40 caratteri** (`MAX_CARATTERI_PAROLA` in `src/parole.ts`): è anche il limite del campo in cui l'impostore scoperto prova a indovinare la parola, quindi una parola più lunga non potrebbe mai essere scritta (lo verifica un test). Niente doppioni (nemmeno ignorando maiuscole e accenti), nessuno spazio ai bordi.
- **Nuova categoria**: aggiungi un blocco con `nome` (come appare nel menu) e `parole`, almeno 30. Compare da sola in modalità a un telefono e online.
- **Rinominare una categoria**: cambia solo `nome`. Non cambiare la chiave (`animali`): serve al codice e alle partite salvate.
- **Incrementa `VERSIONE_DATI`** in `src/parole.ts` se cambi l'ordine o il contenuto di categorie esistenti. Serve ai codici partita condivisi, perché due telefoni con elenchi diversi darebbero parole diverse; la modalità a un telefono non ne risente. Aggiungere una categoria in fondo non lo richiede.
- **Le chiavi delle categorie sono le stesse in tutte le lingue** (`animali`, `cibi`…): cambia solo `nome` e `parole`. Una categoria nuova va aggiunta in ogni lingua. Le parole inglesi sono originali, non tradotte una a una.
- **Aggiungere una lingua**: crea `data/<lingua>/parole.json` con le stesse chiavi, importalo in `src/parole.ts`, aggiungi `src/locales/<lingua>.ts` ed esportalo da `locales/index.ts` (la lingua va registrata anche in `@gdt/i18n`).
- **Online** la lingua delle parole è scelta dall'organizzatore alla creazione (`config.lingua`); a un telefono si usa la lingua dell'app. Le parole già uscite non tornano finché non sono uscite tutte quelle della categoria (poi il giro ricomincia, senza ripetere subito l'ultima): online vale per tutte le partite della stessa stanza (`usate` nello stato), a un telefono per tutte le partite fatte su quel telefono, per lingua e categoria. La logica comune è `mazzoSenzaRipetere` / `aggiungiUscite` in `@gdt/engine`, la memoria del telefono è `leggiUscite` / `ricordaUscite` in `@gdt/preferenze`.
- Controlla con `pnpm test:unit`: i test verificano, per ogni lingua, numero minimo, doppioni, spazi e nomi.

## Deploy

Impostore è dentro l'app **Giochi da tavola**, che si pubblica una volta sola per tutti i giochi: [guida al deploy](../../docs/guida-deploy-online.md).
La modalità online richiede il server, non il solo sito statico.
