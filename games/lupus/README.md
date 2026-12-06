# Lupus in fabula

Il villaggio dorme, i lupi no. Due modi di giocare: **un telefono** al centro del tavolo fa da **narratore a voce** (sintesi vocale, funziona offline), oppure **ognuno col suo telefono** e il server fa da narratore. Servono **da 8 a 24 persone**.

## Regolamento

> Regole scritte dalla conoscenza del gioco classico (esistono varianti), non copiate da un regolamento ufficiale: controllale e dimmi cosa cambiare.

1. Ognuno vede in segreto il proprio **ruolo**. I compagni (lupi, massoni) si riconoscono poi di notte.
2. **Notte**: tutti chiudono gli occhi. Il narratore chiama, nell'ordine (`FASI_NOTTE`): il medium (dalla seconda notte: sente se l'ultimo linciato era un lupo), i massoni (solo la prima notte: si riconoscono), il gufo (indica uno a ogni notte), il medico (dalla seconda notte: protegge qualcuno, non sé stesso; può ripetere la stessa persona), il veggente (scopre se un giocatore è lupo), i lupi (scelgono una vittima, non un lupo), il mitomane (solo la seconda notte: imita un vivo). Ogni ruolo si sveglia anche se è morto, senza mostrare nulla.
3. **Giorno**: si scopre chi è morto, si discute (timer facoltativo, 3 minuti se non lo si cambia nelle impostazioni; i morti non parlano).
4. **Primo turno**: votano tutti, anche i morti (fantasmi); i voti si segnano con + e −. I due più votati sono gli **indiziati** e fanno un'arringa.
5. **Secondo turno**: votano in segreto solo i vivi non indiziati; il più votato è linciato. Nei pareggi vince chi siede più vicino, in senso orario, a chi ha il «Benvenuto!» (l'ultimo morto; il primo giorno il narratore, quindi il primo nome dell'elenco).
6. Vincono i **contadini** se muoiono tutti i lupi, i **lupi** quando sono almeno quanti gli altri vivi. Il **criceto mannaro**, se è vivo alla fine, vince da solo.

Ruoli: 2 lupi da 8 a 15 giocatori, 3 da 16; un veggente; poi gli speciali dal numero minimo (si possono togliere o aggiungere prima di iniziare): medium da 9, indemoniato da 10, medico da 11, gufo da 12 (letale da 20), due massoni da 13, criceto mannaro da 15, mitomane da 16. Il resto contadini.

| Ruolo | Dove sta | Cosa fa |
|---|---|---|
| Lupo | con i lupi | di notte sceglie una vittima, non un lupo |
| Contadino | villaggio | niente di speciale: vota e basta |
| Veggente | villaggio | di notte scopre se un giocatore è lupo |
| Medico | villaggio | di notte protegge un giocatore (non sé stesso); se i lupi scelgono lui, nessuno muore |
| Indemoniato | con i lupi | è umano per il veggente e per il conteggio, ma vince con i lupi (non sa chi siano) |
| Massone | villaggio | i due massoni si riconoscono la prima notte |
| Medium | villaggio | dalla seconda notte sa se l'ultimo linciato era un lupo (un Indemoniato o un contadino conta come «non lupo») |
| Gufo | villaggio | ogni notte indica uno: sotto i 20 giocatori sarà tra gli indiziati del primo turno; da 20 (Gufo Letale) muore all'alba, salvo lupi e criceto. Il medico non lo ferma |
| Mitomane | villaggio | una volta, alla fine della seconda notte, indica un vivo: se è lupo diventa lupo, se è il veggente diventa veggente, altrimenti resta umano; poi si sveglia con il nuovo ruolo. Se muore quella notte non cambia nulla |
| Criceto mannaro | a sé | i lupi non possono sbranarlo; se il veggente lo guarda muore insieme allo sbranato; vince da solo se è vivo a fine partita (per il conteggio è umano) |

## Modalità di gioco

Aprendo `/lupus` si sceglie «Come giocate?»: **Un solo telefono** oppure **Ognuno col suo telefono**. Un link `/lupus/CODICE` porta direttamente nella partita online.

### Offline (un solo telefono che gira sul tavolo)

Il telefono fa da narratore, passa di mano per i ruoli e resta al centro di notte.
Funziona senza rete dopo la prima apertura ([come installarla](../../docs/app-installabile.md)).

### Online (ognuno col suo telefono)

Serve il server di gioco ([giocare con il PC](../../docs/guida-giocare-con-il-pc.md), [pubblicarlo online](../../docs/guida-deploy-online.md)). Le regole sono le stesse della modalità a un telefono (la partita è lo stesso `Stato` di `src/logica.ts`); cambia chi fa il narratore.

- **Creare**: l'organizzatore scrive i nomi (da 8 a 24; online l'ordine non conta), sceglie gli speciali (se non tocca niente compaiono da soli in base a quanti iniziano), «La prima notte nessuno muore» e «Si dice a tutti il ruolo di chi muore». Ottiene un **codice**, un link `…/lupus/CODICE` e un QR code. Ognuno tocca il proprio nome; si parte con almeno 8 seduti (chi non è entrato resta fuori, gli speciali si contano su chi parte). Non c'è la partita veloce: una partita di Lupus si organizza tra persone che si conoscono.
- **Ruoli**: ognuno scopre il proprio ruolo sul suo telefono; la prima notte scende quando l'hanno visto tutti. Durante la partita «Rivedi il mio ruolo» lo mostra di nuovo (con il ruolo iniziale se il mitomane è cambiato) e «Quello che hai scoperto» tiene il diario delle notti (risultati del veggente e del medium, compagni riconosciuti, chi hai scelto).
- **Notte**: il server chiama i ruoli nell'ordine di `FASI_NOTTE`; si sveglia **solo il telefono di chi ha il ruolo ed è vivo**, gli altri vedono la stessa schermata «Occhi chiusi» per tutta la notte (anche chi non ha ruoli notturni, così non si capisce chi agisce). Le fasi di un ruolo morto o assente si saltano. Ognuno sceglie e tocca «Conferma e torna a dormire» (o «Ho visto…»); i **lupi** vedono la proposta del compagno e la vittima vale solo quando indicano **la stessa persona**; i **massoni** si vedono tra loro.
- **Giorno**: tutti leggono chi è morto (e il ruolo, se la partita lo svela); si discute a voce; l'organizzatore apre il voto. **Primo turno**: votano tutti, anche i morti, tra i vivi. I due più votati (più il gufato) fanno l'arringa; **secondo turno**: votano solo i vivi non indiziati. Ognuno vota dal suo telefono e può cambiare finché non hanno votato tutti; i voti restano segreti, a turno chiuso si vedono i conteggi. Pareggi: come a un telefono, decide il «Benvenuto!».
- **Fine**: tutti vedono chi vince e i ruoli di tutti; l'organizzatore può far partire un'altra partita nella stessa sala.
- **Niente sollecito**: nemmeno l'organizzatore può far vibrare i telefoni di chi manca (carta, voto, notte). Un telefono che vibra direbbe agli altri chi ha ancora da fare, e di notte chi è sveglio, cioè qualcosa del ruolo. L'organizzatore vede solo il conteggio («hanno votato 5 su 8») e chiede a voce.
- Refresh o schermo bloccato non fanno perdere il posto; un telefono nuovo può riprendere il posto di un giocatore scollegato. Se il server non risponde l'app propone la modalità a un telefono.

**Cosa non viaggia sulla rete.** Ogni telefono riceve solo la sua vista (`vistaPer` in `src/online/gioco.ts`): il proprio ruolo, i compagni che il ruolo conosce (dopo essersi svegliati insieme), l'azione della notte solo mentre il proprio ruolo è sveglio, il proprio diario e il proprio voto. I ruoli degli altri arrivano solo a fine partita, o dei morti se la partita li svela. Lo controllano i test `src/online/gioco.test.ts` e `apps/server/src/lupus.test.ts` (tra cui «NIENTE FUGHE»: nel JSON mandato a ogni telefono durante tutta una notte non compare nessun ruolo altrui).

**Scelte di questa versione** (diverse dal gioco a un telefono): niente voce del narratore né transizioni (ognuno guarda il suo telefono; la voce resta nella modalità a un telefono); niente timer della discussione; la discussione inizia subito dopo il racconto dell'alba; l'organizzatore gioca come gli altri e non vede nulla in più (solo chi manca al voto).

## Provarlo

```
pnpm install       # solo la prima volta
pnpm dev           # modifiche al codice, anche online e telefono → apri http://localhost:5173/lupus
docker compose up  # build vera, installazione e offline → apri http://localhost:8080/lupus
```

Passi dettagliati, firewall e problemi comuni: [provare-in-locale.md](../../docs/provare-in-locale.md). Per provarlo offline (un telefono): `pnpm --filter @gdt/web build`, apri il sito una volta, poi spegni la rete e ricarica.

**Online con più telefoni**: servono almeno 8 telefoni o finestre. Sul PC basta aprire 8 finestre in incognito (o profili diversi del browser: ognuno ha il suo token) su `http://localhost:5173/lupus`, crearne la partita da una e aprire il link nelle altre. Con i telefoni veri: stessa rete WiFi del PC e l'indirizzo «Network» di `pnpm dev`, oppure `docker compose up` (guida: [giocare con il PC](../../docs/guida-giocare-con-il-pc.md)). Il test e2e `apps/web/e2e/lupus-online.spec.ts` gioca una partita intera con 8 browser.

## Pulsanti di fine turno e transizione

Quando il narratore chiama un ruolo, chi ha finito tocca il pulsante e lascia il telefono al centro:

- lupi, medico e gufo: «Conferma e torna a dormire»; medium e mitomane: «Ho capito, torna a dormire»; massoni: «Ho visto, tornate a dormire» (medium e massoni non hanno scelte da fare);
- veggente: «Ho visto, torna a dormire» (il veggente vede la carta del giocatore scelto, poi chiude gli occhi);
- l'ultima carta della distribuzione resta «Ho visto, passa il telefono».

Dopo ogni pulsante di fine turno tra un ruolo e l'altro compare una **schermata di transizione** sempre uguale, con la luna e il testo «Occhi chiusi». Prima del racconto dell'alba ne compare una diversa, con il sole e «Il villaggio si risveglia»: dice a tutti di aprire gli occhi. Serve a non vedere la schermata del ruolo successivo mentre si torna a dormire. Dura il tempo scelto nelle impostazioni del gioco (ingranaggio → Lupus in fabula → Schermata di transizione: un selettore a minuti e secondi, da 1 secondo a 1 minuto, predefinito 5; serve a regolare la durata sulle registrazioni). Durante la transizione il narratore tace (si sente solo il suono, per esempio il gallo): la voce parte quando la schermata è finita e ogni suono è terminato.

Nelle stesse impostazioni c'è il **Timer della discussione**: ore, minuti e secondi con le frecce su e giù, come il timer del telefono (tenendo premuta una freccia il numero scorre), da 1 secondo a 1 ora; predefinito 3 minuti.

**Suoni e voce.** Quando scende la notte si sente l'ululato, all'alba il gallo (mp3 in `src/suoni/`; lì ci sono anche `lupo_piange.mp3`, alla morte di un lupo, e `ninna_nanna_carillon.mp3`, durante «Occhi chiusi»); la voce del narratore aspetta sempre la fine di ogni suono (mp3 o sintetizzato, anche quelli in ritardo; per i file al massimo 15 secondi) prima di parlare, così non si sovrappongono. Lo garantisce `attendiSuoni()` di `@gdt/suoni`.

Le impostazioni di gioco sono salvate sul telefono e non fanno parte della partita: si cambiano anche tra una partita e l'altra. Sono dichiarate in `src/impostazioni.ts` (pacchetto `@gdt/preferenze`).

## Cosa controllare

Online:

- Di notte, sul telefono di un contadino la schermata «Occhi chiusi» non cambia mai finché non è l'alba; solo chi ha il ruolo chiamato vede il suo turno.
- I lupi vedono il nome del compagno e devono scegliere la stessa vittima; se scelgono persone diverse non si conferma.
- Il veggente vede «È un lupo!» / «Non è un lupo.» solo sul suo telefono, e lo ritrova in «Quello che hai scoperto».
- Voto: un morto vota al primo turno ma non è votabile; al secondo turno gli indiziati non votano.
- Refresh di un telefono a metà notte: torna nello stesso punto (stessa scelta, stessa conferma).

A un telefono:

- Ogni ruolo chiude con lo stesso gesto: «Conferma e torna a dormire» (o «Ho visto, torna a dormire» per il veggente), poi la transizione. La transizione dura sempre almeno 1 secondo.
- La voce italiana parla a ogni fase. Serve l'audio acceso (ingranaggio → Audio, spento di default); spegnerlo ferma subito la voce. La casella "Voce del narratore" spegne solo la voce.
- Con l'audio acceso: ululato quando scende la notte, gallo all'alba, un verso diverso per ruolo (lupo, contadino, veggente, medico; indemoniato, massone, medium, criceto, gufo e mitomane riusano quelli di lupo, contadino e veggente) quando muore qualcuno, solo se è attiva «Il narratore dice il ruolo di chi muore»; due suoni di fine partita (contadini o lupi). Gallo, ululato, `lupo_piange.mp3` e la ninna nanna sono file mp3 in `games/lupus/src/suoni/` (si sostituiscono rimpiazzando i file, stesso nome; se non partono suona la versione sintetizzata); gli altri sono sintetizzati e si ritoccano in `games/lupus/src/suoni/index.ts`. Se non si sente: volume e voci italiane installate.
- Lupi non scelgono un lupo; il medico non protegge sé stesso ma può proteggere la stessa persona due notti di fila.
- Con 9 giocatori il medium compare dalla seconda notte; con 13 i massoni si riconoscono la prima notte (e non appaiono più dopo). Con 10 l'Indemoniato non è lupo per il veggente: «non è un lupo».
- Medium: il messaggio «era un lupo» compare solo se il linciato era davvero un lupo (non l'Indemoniato). Se il medium è morto, la sua fase si gioca senza messaggi.
- Fine partita: l'Indemoniato vince con i lupi, non con i contadini.
- Gufo (12 giocatori): di notte indica uno; con 12–19 giocatori compare tra gli indiziati; con 20+ muore all'alba (se non è lupo o criceto).
- Mitomane (16 giocatori): si sveglia per ultimo, solo la seconda notte; il risultato dice «Ora sei un lupo / il veggente» o «Non cambia nulla».
- Criceto (15 giocatori): se i lupi lo scelgono, nessuno muore; se il veggente lo guarda compare «È un criceto mannaro…» e all'alba muoiono due persone (lo sbranato e il criceto); se è vivo a fine partita vince solo lui («Vince il criceto mannaro!»).
- Si lincia sempre qualcuno: i pareggi li decide il «Benvenuto!», non c'è più il ballottaggio. I nomi vanno inseriti in ordine orario.
- Fine partita: l'elenco mostra i ruoli di tutti.

I test automatici (anche grafici) sono descritti in [test.md](../../docs/test.md).

## Struttura

- `src/logica.ts`: regole pure (ruoli, candidati della notte, voto, vittoria); non produce frasi, solo codici (es. gli `indiziati`). `src/validazione.ts`: controllo dei nomi, restituisce un codice d'errore.
- `src/online/gioco.ts`: modulo online puro (`lupusOnline`, contratto `GiocoOnline` di `@gdt/engine`), registrato nel server in `apps/server/src/giochi.ts`. Usa `logica.ts` per le regole e aggiunge posti, conferme di notte, accordo dei lupi, voti dal telefono, diario e la vista per posto (`vistaPer`). Errori a codici (`ErroreLupus`), tradotti da `src/errori-ui.ts` con le voci `errore_*`.
- `src/ui/Lupus.tsx`: «Come giocate?»; `src/ui/LupusLocale.tsx`: schermate e narratore a un telefono; `src/ui/online/LupusOnline.tsx` (con `collegamento.ts` e `online.css`): le schermate online; `src/ui/voce.ts`: sintesi vocale nella lingua dell'app (`it-IT`, `en-US`).
- `data/<lingua>/personaggi.json`: i testi dei personaggi per lingua; `src/personaggi.ts` li legge.
- `src/locales/<lingua>.ts` (`it.ts` è il riferimento) e `src/locales/index.ts`: tutti gli altri testi visibili (schermate, frasi del narratore, regolamento, impostazioni).
- `src/impostazioni.ts` e `src/manifest.ts`: impostazioni e testi per l'app (`manifest.testi(lingua)`).

## Personaggi: cosa si cambia nei dati e cosa nel codice

In Lupus le «carte» sono i **personaggi**. Un personaggio ha due parti:

- **Testi** (nei dati, `data/<lingua>/personaggi.json`): per ogni ruolo `nome`, `tuo` (cosa legge il giocatore sulla propria carta, in seconda persona) e `regolamento` (la voce di «I personaggi» nel regolamento, in terza persona). **Modificare questi testi non richiede il codice**: cambi il file e basta. Esempio (una voce di `data/it/personaggi.json`; `plurale` è il nome al plurale):

  ```json
  "veggente": {
    "nome": "Veggente",
    "plurale": "veggenti",
    "tuo": "Ogni notte scopri se un giocatore è un lupo.",
    "regolamento": "Ogni notte scopre se un giocatore è un lupo."
  }
  ```
- **Poteri** (nel codice, `src/logica.ts`): chi si sveglia, cosa può scegliere, come si risolve la notte, chi vince, quanti ce ne sono ogni N giocatori. Questa parte non è nei dati: sono regole, e un errore nel JSON non deve poterle rompere.

**Aggiungere un personaggio nuovo** (per esempio la guardia o il cacciatore) richiede quindi entrambe le parti, e il compilatore ti guida perché ogni elenco di ruoli è un `Record<Ruolo, …>`:

1. Aggiungi il ruolo al tipo `Ruolo` in `src/logica.ts`.
2. Scrivi i suoi testi in **ogni** `data/<lingua>/personaggi.json` (`it`, `en`); il compilatore segnala dove manca.
3. Decidi in `distribuisciRuoli` da quanti giocatori compare.
4. Se agisce di notte: aggiungi la fase, il candidato (`candidatiNotte`), l'azione e la risoluzione in `riduci`, e la schermata in `src/ui/LupusLocale.tsx` (titolo, testo del narratore e pulsante di fine turno in `TESTI_NOTTE`, e la fase in `FASI_CON_TRANSIZIONE`). Online la fase si gioca da sola (sveglia i titolari vivi del ruolo): aggiungi titolo e pulsante in `TESTI_NOTTE` di `src/ui/online/LupusOnline.tsx` e, se il ruolo scopre qualcosa, l'esito in `esitoNotte` di `src/online/gioco.ts` (e la frase in `fraseEsito`).
5. Aggiungi il suo verso di morte in `VERSO_MORTE` di `games/lupus/src/suoni/index.ts`.
6. Aggiorna il regolamento («Ruoli: …») qui e in `src/locales/{it,en}.ts` (regolamento, e anche le frasi del narratore e dell'interfaccia del nuovo ruolo), e scrivi i test in `src/logica.test.ts`.

La fase di notte è un elenco ordinato di descrittori in `src/logica.ts` (`FASI_NOTTE`: chi si sveglia, chi può scegliere, effetto). Un ruolo notturno nuovo si aggiunge lì, e la UI della notte ne deriva.

## Lingue

Italiano e inglese. La lingua si sceglie dall'ingranaggio dell'app; il narratore a voce parla nella stessa lingua (serve una voce installata sul telefono per quella lingua). I **suoni** (ululato, gallo, versi dei ruoli, fine partita) non dipendono dalla lingua, la **voce** sì.

**Aggiungere una lingua** (es. `fr`):

1. Aggiungila in `LINGUE` e `NOME_LINGUA` di `packages/i18n/src/index.ts` (e il codice voce in `LINGUA_VOCE` di `src/ui/voce.ts`).
2. Copia `src/locales/en.ts` in `src/locales/fr.ts`, traduci i valori (le chiavi restano uguali) e aggiungila in `src/locales/index.ts`.
3. Copia `data/en/personaggi.json` in `data/fr/personaggi.json`, traduci e aggiungila in `PERSONAGGI` di `src/personaggi.ts`.

Il compilatore segnala una lingua o una chiave mancante.

**Tradurre o cambiare un personaggio**: modifica `nome`, `tuo` e `regolamento` in `data/<lingua>/personaggi.json`, senza toccare il codice. Le chiavi (`lupo`, `contadino`, `veggente`, `medico`, `indemoniato`, `massone`, `medium`, `criceto`, `gufo`, `mitomane`) sono i ruoli del codice e non si traducono. Ogni ruolo ha anche `plurale` (per l'elenco della composizione, «2 massoni»).

## Deploy

Insieme al resto dell'app: [guida al deploy](../../docs/guida-deploy-online.md) (`apps/web/vercel.json` rimanda ogni percorso a `index.html`, quindi `/lupus` si apre direttamente).

- **Un telefono**: è nel sito statico (anche su Vercel) e funziona offline.
- **Ognuno col suo telefono**: serve il server di gioco (`apps/server`, immagine Docker del `Dockerfile` in cima al repo), che serve anche il sito: `docker compose up` sul PC o un hosting che esegue contenitori e regge i WebSocket (Render). Il modulo `@gdt/lupus/online` entra nel server da `apps/server/src/giochi.ts`; nessuna variabile o configurazione in più. Dal solo sito statico il pulsante online, senza server, dopo 8 secondi propone di giocare con un telefono.
