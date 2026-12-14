# Tabù

Gioco a squadre con un solo telefono. Servono **almeno 4 persone**, divise in due squadre.

## Regolamento

> Regole scritte dalla conoscenza del gioco classico, non copiate da un regolamento ufficiale: controllale e dimmi se qualcosa non torna.

1. Le squadre si alternano. Nella propria mano un giocatore **descrive** a voce la parola in cima alla carta, i compagni cercano di indovinarla.
2. Non può dire la parola né le **cinque parole vietate**, né usare gesti, parti della parola o traduzioni.
3. Una persona della squadra avversaria controlla: se sente una parola vietata, chi tiene il telefono tocca **Vietata detta (−1)**.
4. Parola indovinata: **Indovinata (+1)**. Carta troppo difficile: **Passa** (nessun punto). Se hai toccato per sbaglio, **Torna indietro** annulla l'ultima carta e la rimette in gioco; il tempo continua a scorrere.
5. Allo scadere del tempo si sommano i punti alla squadra di chi ha descritto e tocca all'altra squadra; dentro ogni squadra i membri si danno il cambio, uno alla volta.
6. Dopo i giri scelti vince la squadra con più punti.

Le carte sono **originali** (569 parole in italiano, 587 in inglese): non sono quelle del gioco commerciale. Il mazzo non ricomincia: una carta non torna mai nella stessa partita.

## Squadre, membri e giri

- Per ogni squadra si possono scrivere i **membri** (facoltativo, uno per riga, da 1 a 10, nell'ordine in cui giocano). Le squadre possono essere **dispari** (es. 4 contro 3) e anche 1 contro 1. Righe vuote ignorate; lo stesso nome due volte (anche tra le due squadre, senza badare alle maiuscole) è un errore. Se si scrivono i membri di **una sola** squadra è un errore: o tutte e due, o nessuna. I membri dell'ultima partita si ricordano sul telefono (`gdt-tabu-membri`): alla partita successiva i campi sono già pieni, basta cambiarli o svuotarli.
- **Giri completi** (1–10): in un giro descrive ogni giocatore una volta, quindi le mani sono *giocatori × giri* (es. 7 giocatori × 2 giri = 14 mani). Senza membri le due squadre contano come due giocatori: 2 × giri mani, come i vecchi «turni per squadra».
- **Ordine delle mani**: le squadre si alternano sempre (apre quella con più membri, a parità la prima) e l'alternanza continua da un giro all'altro; dentro ogni squadra i membri ruotano a cerchio, ognuno con il suo contatore. Con Blu = B1…B4 e Rossi = R1…R3:
  - giro 1: B1 R1 B2 R2 B3 R3 B4
  - giro 2: R1 B1 R2 B2 R3 B3 R1
  - giro 3: B4 R2 B1 R3 B2 R1 B3
- Il punteggio resta per squadra: la squadra di chi descrive prende i punti della mano.

## Modalità di gioco

### Offline (un solo telefono che gira sul tavolo)

È l'unica modalità: chi descrive tiene il telefono. Funziona senza rete dopo la prima apertura ([come installarla](../../docs/app-installabile.md)).

### Online (ognuno col suo telefono)

Non prevista: il gioco è pensato per un telefono solo.

## Provarlo

```
pnpm install     # solo la prima volta
pnpm dev         # http://localhost:5173/tabu (anche dal telefono, vedi l'indirizzo "Network")
```

Passi dettagliati, firewall e problemi comuni: [provare-in-locale.md](../../docs/provare-in-locale.md). Per provarlo offline: `pnpm --filter @gdt/web build`, apri il sito una volta, poi spegni la rete e ricarica.

## Cosa controllare

- Con l'audio acceso (ingranaggio → Audio, spento di default): suoni diversi per Indovinata, Vietata detta e Passa, e un segnale a fine turno.
- «Torna indietro» annulla l'ultima carta e la rimette in gioco; il tempo continua a scorrere; senza carte da annullare il pulsante lo dice.
- A tempo scaduto la carta aperta conta come **passata**: il turno dopo parte dalla carta successiva, senza riproporre quella appena scaduta.
- A fine turno si **tocca una parola** del riepilogo (indovinate, vietata detta, passate): un modale chiede in quale altra lista spostarla e il punteggio si ricalcola. Serve quando chi controllava si accorge di un errore. A fine turno le tre liste sono aperte.
- Il massimo di giri impostabili è 10; sotto il selettore il totale («7 giocatori × 2 giri = 14 mani», senza membri «2 squadre × …»).
- Con i membri: in «pronti» compaiono chi descrive con la squadra («B1 (Blu)»), «Mano 3 di 14 · giro 1 di 2» e chi viene dopo; l'ordine segue l'esempio sopra. Nel riepilogo finale ogni mano dice chi ha descritto.
- Membri di una sola squadra o un nome ripetuto: l'errore compare sotto il campo e la partita non parte.
- Una partita in corso salvata con la versione precedente (turni per squadra) si riprende dopo l'aggiornamento: diventa una partita senza membri con giri = turni per squadra.
- Il timer scade e compare il riepilogo; il punteggio va alla squadra giusta.
- Refresh a metà turno: il turno continua con il tempo rimasto (non riparte da capo) e le parole già fatte; se nel frattempo il tempo è finito compare subito il riepilogo. Il gesto «trascina giù per ricaricare» non c'è.
- Le squadre si alternano e la partita finisce quando le mani sono finite; il refresh a metà partita tiene chi descrive.
- Il testo è leggibile sul telefono e le carte non si ripetono finché c'è mazzo.

I test automatici (anche grafici) sono descritti in [test.md](../../docs/test.md).

## Struttura

- `data/<lingua>/carte.json` (`it`, `en`): le carte (parola + 5 vietate), una riga per carta; `src/carte.ts` sceglie il mazzo della lingua.
- `src/locales/{it,en}.ts`: tutti i testi dell'interfaccia e il regolamento; `src/manifest.ts` li espone all'app.
- `src/logica.ts`: regole pure (punti, mani, ordine di chi descrive con `descrittoreDellaMano`, vincitore); `src/validazione.ts`: nomi delle squadre e membri (`validaMembri`, codici d'errore); `src/salvataggio.ts`: formato salvato in `localStorage` (`gdt-tabu-partita`, con `versione`) e migrazione dal formato vecchio.
- `src/ui/TabuApp.tsx`: le schermate.

## Come cambiare o aggiungere le carte

Le carte stanno in `data/it/carte.json`, una per riga. Non serve toccare il codice.

```json
{"parola": "Pizza", "vietate": ["forno", "mozzarella", "pomodoro", "Napoli", "impasto"]}
```

- **Aggiungere una carta**: aggiungi una riga in fondo (attenzione alla virgola tra una riga e l'altra, e niente virgola dopo l'ultima). Servono la parola e **esattamente cinque** parole vietate.
- **Modificare o togliere**: cambia o cancella la riga.
- Regole controllate dai test (`pnpm test:unit`): almeno 120 carte, nessuna parola da indovinare ripetuta (ignorando maiuscole), nessuno spazio ai bordi, la parola non compare tra le sue vietate, cinque vietate diverse.
- Le carte devono essere **originali**: non copiare quelle del gioco commerciale.

## Lingue

Italiano e inglese. Le **carte non si traducono**: ogni lingua ha il proprio mazzo originale (`data/it/carte.json`, `data/en/carte.json`), perché un gioco di parole vietate dipende dalla lingua. Cambiando lingua dall'ingranaggio, la prossima partita usa il mazzo corrispondente (una partita in corso mantiene il suo).

- **Cambiare un testo**: modifica la chiave in `src/locales/it.ts` e in `src/locales/en.ts`; il compilatore segnala se manca in una lingua.
- **Aggiungere una lingua**: aggiungila in `packages/i18n`, poi crea `src/locales/<lingua>.ts` e `data/<lingua>/carte.json` (stesse regole dei test: almeno 120 carte, cinque vietate diverse).
- Nel codice niente frasi: il TSX usa `t("chiave")`.

## Deploy

Insieme al resto dell'app: [guida al deploy](../../docs/guida-deploy-online.md) (`apps/web/vercel.json` rimanda ogni percorso a `index.html`, quindi `/tabu` si apre direttamente).
