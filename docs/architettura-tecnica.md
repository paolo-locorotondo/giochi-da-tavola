# Architettura tecnica: stanze, dati sul browser e sicurezza

Per chi vuole capire cosa succede dietro le quinte quando si gioca "ognuno col suo telefono".
Vale per i giochi online: Impostore, Tris, Ultima!, Scopa e Burraco (Lupus online non c'è ancora). Le modalità "un solo telefono" non usano il server.

## I pezzi

```
telefono (browser)  ⇄  WebSocket /ws  ⇄  server Node (apps/server)  →  logica del gioco (modulo puro)
        └── scarica l'app (HTML/JS) dallo stesso server
```

È **un'unica applicazione** con due parti nel codice: il **sito** (`apps/web`, quello che si vede) e il
**server di gioco** (`apps/server`, tiene le partite online). Quante porte vedi dipende solo da come la avvii:

```
pnpm dev            sito (Vite)      → http://localhost:5173   ← l'unico indirizzo da aprire
                    server di gioco  → porta 8081, nessuna pagina; Vite gli inoltra /ws

docker compose up   un solo processo → http://localhost:8080   (sito già costruito + partite, come online)
```

In sviluppo sono due processi per avere il ricaricamento istantaneo del sito. In produzione il server Node
serve anche i file del sito, quindi è un processo solo.

Nota: la porta 8081 non va mai aperta nel browser. Se ci hai aperto in passato una versione costruita del sito,
il browser può aver tenuto un service worker (la parte offline della PWA) che continua a mostrare quella
vecchia versione con F5; il server di sviluppo lo rimuove da solo, oppure: DevTools → Application → Service Workers → Unregister.

- **Server** (`apps/server`): un processo Node. Serve i file dell'app (in produzione) e tiene le partite.
  È lo stesso in `docker compose up` sul PC e su un hosting online.
- **Logica di gioco** (es. `games/impostore/src/online`): funzioni pure `nuovoStato`, `applica`, `vistaPer`.
  Non conoscono la rete. Il server le chiama.
- **Telefono**: mostra la "vista" ricevuta e manda richieste ("vota Anna"). Non decide nulla.

## Le stanze

- Una **stanza** è una partita: codice di 5 caratteri (senza simboli ambigui), stato del gioco, elenco dei telefoni.
- Le stanze stanno **solo nella memoria del server**. Non c'è database né file. Se il server si riavvia (aggiornamento,
  `docker compose down`, hosting che si spegne) **tutte le partite si perdono**.
- Una stanza senza azioni da **6 ore** viene cancellata (controllo ogni 10 minuti). L'organizzatore può chiuderla prima
  con **Chiudi la partita**: la stanza sparisce subito e gli altri telefoni vedono "Partita chiusa".
- Tornare alla lista dei giochi **non** chiude la partita: resta in memoria finché non la chiudi o scadono le 6 ore.
  Creare una nuova partita ne crea un'altra, non cancella la vecchia.
- Limiti contro gli abusi: massimo 300 stanze contemporanee, 60 giocatori per stanza, messaggi fino a 4 KB.

## La partita veloce (stanze aperte)

Senza codici: chi tocca «Partita veloce» entra nella prima stanza aperta del gioco con posti liberi, o ne apre una (e ne è l'organizzatore). Un gioco la abilita con `veloce` (Tris, Ultima!, Scopa e Burraco lo dichiarano; le ultime due con 2 o 4 posti e coppie 1+3 / 2+4, senza avvio anticipato) nel suo `GiocoOnline` (posti, avvio anticipato, squadre, `configVeloce`; vedi `packages/engine/src/online.ts`).

- **La sala vive nel server, fuori dallo stato del gioco** (`apps/server/src/veloce.ts`, modulo puro con tempo e connessioni iniettati). Finché la partita non parte la stanza ha `sala` e `stato` nullo e non accetta azioni; all'avvio il server chiama `nuovoStato(nomi, configVeloce(config, n))`, siede i telefoni ai posti 1..n, manda `avvia` per l'organizzatore e da lì è una stanza normale. I giochi ricevono tutti i nomi insieme, come sempre.
- **Stati**: `attesa` (tempo scelto dall'organizzatore: 1, 2, 3 o 5 minuti, base 2) → `conto` (10 secondi, 30 con le squadre «scelte in sala») → avvio; oppure `scaduta` se non c'è il minimo (60 secondi per decidere, poi la stanza si chiude). L'organizzatore può «Apri adesso», «Continua ad aspettare» (nuova attesa piena) o «Aspetta ancora»; una sala non si rinnova oltre i 15 minuti.
- **Un solo orologio da 1 secondo** in `index.ts` fa avanzare tutte le sale (`tick`, puro). Il client riceve `restaMs` e conta da sé.
- **Grazia di 30 secondi**: il socket chiuso (schermo bloccato, rete) non libera il posto subito; lo libera `tick` dopo 30 secondi. «Esci dalla sala» lo libera subito. Il rientro è quello delle altre stanze (token e codice). Con un token sconosciuto il codice di una sala veloce risponde «stanzaVeloce».
- **Uscita e rientro dal menu** (2026-11-21): la freccia dell'app smonta il gioco e il client manda `esciDaSala` (posto libero subito) solo se in quel momento è in una sala d'attesa; refresh, schermo bloccato, rete e scheda chiusa non passano dal cleanup e restano coperti dalla grazia. Per riprendere il posto il client salva `gdt.<gioco>.ultimaVeloce` (codice della sala; il token sta in `gdt.<gioco>.token.<codice>`) e, riaprendo «Partita veloce», manda `entra { codice, token, riprendi: true }`. Il server accetta `riprendi` solo se il token è già noto alla stanza (`s.telefoni.has(token)`), altrimenti `partitaNonTrovata` (e il client scarta il salvataggio e prosegue con `veloce`): non assegna mai un posto per nome.
- **Squadre** (`squadre(posti)` del gioco = mappa posti → squadra): «in ordine di arrivo» (1°+3° contro 2°+4°), «a caso» (sorteggio all'avvio con `randomInt`) o «scelte in sala».
- **Messaggi**: `anteprimaVeloce` → `anteprima`; `veloce` (con `codice` per entrare in quella vista, con `apri` per aprirne una; se nel frattempo è cambiato: `salaCambiata` / `salaApertaNelFrattempo` e nuova anteprima); `sala` (comandi); `esciDaSala`; `salaVeloce` (la vista della sala) e `fuoriSala`. I vecchi `coda` / `esciDaCoda` restano per una versione come alias per le PWA in cache.
- I testi della sala e dell'apertura sono in `packages/collegamento/src/locales`; i giochi passano solo il riepilogo delle loro impostazioni.

## Come si riconosce un telefono

Non ci sono account. Alla prima connessione il server crea un **token** casuale (16 byte, 128 bit) e lo manda al telefono.
Il telefono lo salva e lo rimanda quando rientra: così dopo refresh, schermo bloccato o caduta della rete torna nello
stesso posto. Chi ha creato la stanza è riconosciuto dal suo token.

Il rientro funziona così:
- Il token vale solo per la stanza che l'ha creato; un token sconosciuto viene sostituito da uno nuovo.
- Se un telefono perde il token (altro browser, dati cancellati, schermata in incognito) e la partita è già avviata,
  vede la lista dei giocatori **senza telefono collegato** e può riprendere il proprio nome. Non può prendere il posto
  di un giocatore che risulta ancora collegato: in quel caso l'organizzatore deve liberarlo (**libera**).
- Più schede dello stesso browser condividono il token e convivono: il server tiene per ogni token **un insieme**
  di connessioni, non una sola. (Prima la nuova connessione chiudeva la vecchia; le due schede si cacciavano a vicenda
  riconnettendosi ogni 1,5 secondi.)
- In ogni schermata il pannello "Stanza" mostra chi è **collegato** adesso: un giocatore è collegato se almeno una sua
  connessione è aperta. Il server se ne accorge dal heartbeat (ping ogni 25 s), quindi un telefono caduto può risultare
  collegato per qualche decina di secondi.

## Cosa viene salvato sul browser

Solo `localStorage` (niente cookie, niente account, niente dati inviati a terzi):

| Chiave | Contenuto | Quando sparisce |
|---|---|---|
| `gdt.<gioco>.token.<CODICE>` | il token del telefono per quella partita online | alla chiusura della partita; altrimenti resta (pochi byte) finché non cancelli i dati del sito |
| `gdt.<gioco>.ultimaVeloce` | l'ultima partita veloce aperta da questo telefono (per riprenderla) | finché non cancelli i dati del sito |
| `gdt.<gioco>.partitaInCorso` | partita a un telefono in corso per i giochi di carte (Scopa, Burraco, Ultima!, Tris) | a fine partita o con "Chiudi la partita" |
| `gdt.<gioco>.uscite` | carte/parole già uscite, per lingua e categoria (modalità un telefono: Tabù, Impostore; online la memoria è lo stato della stanza) | finché non cancelli i dati del sito |
| `gdt-impostore-locale` | partita Impostore a un telefono in corso | a fine partita o con "Chiudi la partita" |
| `gdt-lupus-partita` | partita Lupus in corso | a fine partita o con "Chiudi la partita" |
| `gdt-tabu-partita` | partita Tabù in corso (un turno a metà riparte da "Via!": il timer non si riprende) | a fine partita o con "Chiudi la partita" |
| `gdt-tema` | tema scuro/chiaro scelto | finché non cancelli i dati del sito |
| `gdt-lingua` | lingua scelta (it/en) | finché non cancelli i dati del sito |
| `gdt-audio` | audio acceso/spento | finché non cancelli i dati del sito |
| `gdt-pref-<gioco>-<chiave>`, `gdt-ordine-<nome>` | impostazioni dei giochi e ordine della home | finché non cancelli i dati del sito |

`gdt-stile` viene letta all'avvio (`apps/web/index.html`), ma oggi nessuna schermata la scrive: lo stile è fisso a «tavolo».

Il service worker della PWA mette in cache i file dell'app per farla funzionare offline. Il browser, se
l'archivio è bloccato (navigazione privata), continua a funzionare senza memoria: il refresh in quel caso fa perdere il posto.

## Cosa vede ogni telefono

Il server, per ogni telefono, chiama `vistaPer(stato, posto, host, presenze)` e manda **solo quel risultato**.
La parola e i ruoli altrui non viaggiano mai sulla rete verso chi non deve vederli: non si possono leggere dagli
strumenti del browser. L'organizzatore vede in più chi non ha ancora votato; non vede le carte degli altri.

Controlli lato server (il telefono non è mai considerato affidabile): solo l'organizzatore avvia, avanza, ripete o chiude;
ognuno vota solo per sé (nessuno vota per un altro; il voto si chiude solo quando hanno votato tutti); solo
l'impostore scoperto può tentare la parola; non si vota se stessi né chi non è candidato.

## Limiti di sicurezza (da sapere)

- **Nessuna cifratura sulla rete locale.** Su `http://192.168…` le connessioni sono in chiaro: chi è nella stessa
  rete e sa guardare il traffico può leggere ciò che passa (inclusi i token). Per una serata tra amici sul proprio WiFi
  o hotspot è un rischio accettabile; online l'hosting fornisce HTTPS (`wss://`) e il problema non si pone.
- **Il codice di 5 caratteri si può indovinare**, in teoria: ~31^5 = 28 milioni di combinazioni. Chi entra in una
  stanza vede solo i nomi e può scegliere un nome libero, ma non vede carte o ruoli. Non c'è limite ai tentativi
  per indirizzo: su un server pubblico servirebbe un blocco dopo troppi codici sbagliati.
- **Il token è l'unica prova di identità.** Chi lo copia (o ha accesso al telefono sbloccato) diventa quel giocatore.
- **Chi ha il link può occupare un nome libero**: la sala non è privata. L'organizzatore può liberare un nome
  occupato per sbaglio.
- **Nessun salvataggio**: niente dati personali, solo i nomi scritti dall'organizzatore, tenuti in memoria e mai su disco.
- Le dimensioni di messaggi e stanze sono limitate (vedi sopra), ma il server non è pensato per un uso pubblico di massa.
- **Disponibilità:** un solo processo, una sola macchina, nessuna replica. Se cade, le partite cadono.
