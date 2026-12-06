import { creaRng } from "@gdt/engine";
import { VELOCITA, creaGiocoLocale, type PartitaLocale as Partita, type Salvataggio as Salvato, type Velocita } from "@gdt/bot/logica";
import { PROB_ULTIMA, mossaTaglioBot } from "./bot";
import { ErroreUltima, MAX_GIOCATORI } from "./logica";
import { applica, nuovoStato, ultimaOnline, vistaPer, type StatoOnline } from "./online/gioco";

/**
 * Ultima! su un solo telefono, contro i bot (modulo comune `@gdt/bot`). Chi gioca siede al posto 1; ai posti
 * 2..n ci sono i bot, tutti dello stesso livello. In più del modulo comune: la pausa per lasciarmi dire
 * «Ultima!», il taglio dei bot e la finestra di taglio chiusa dopo un refresh.
 */
const locale = creaGiocoLocale({
  errore: (c) => new ErroreUltima(c),
  nuovoStato,
  applica,
  traduci: ultimaOnline.traduci,
  vistaPer: (s, posto, host) => vistaPer(s, posto, host),
  fasiSalvabili: ["partita", "fineRound"],
  controlla: ({ nomi }) => {
    if (!Array.isArray(nomi) || nomi.length > MAX_GIOCATORI) throw new ErroreUltima("numeroGiocatori");
  },
});

export { VELOCITA, VELOCITA_PREDEFINITA } from "@gdt/bot/logica";
export type { ConfigLocale, Velocita } from "@gdt/bot/logica";
export type PartitaLocale = Partita<StatoOnline>;
export type Salvataggio = Salvato<StatoOnline>;
export const { IO, nuovaPartitaLocale, agisci, botDiTurno, vistaLocale, eSalvataggio } = locale;

/** Versione dello schema della partita salvata (alzarla scarta i salvataggi vecchi). */
export const VERSIONE_SALVATAGGIO = 1;

/**
 * Tempo minimo che i bot lasciano a chi ha calato la penultima carta senza dire «Ultima!»,
 * prima di poterlo beccare (anche con la velocità più alta).
 */
export const RITARDO_BECCATO_MS = 1800;

/**
 * Reazione dei bot a un taglio: mai prima di 1 s (così chi gioca col telefono in mano ha il vantaggio del tocco)
 * e mai oltre 2,5 s (la finestra dura 3 s), altrimenti la pausa scelta per i bot.
 */
export const TAGLIO_BOT_MIN_MS = 1000;
export const TAGLIO_BOT_MAX_MS = 2500;
export const ritardoTaglioBot = (velocita: Velocita): number => Math.min(TAGLIO_BOT_MAX_MS, Math.max(TAGLIO_BOT_MIN_MS, VELOCITA[velocita]));

/** Pausa prima della prossima mossa di un bot: se ho dimenticato «Ultima!» lascio almeno il tempo di dirlo. */
export function pausaBot(p: PartitaLocale, velocita: Velocita): number {
  const dimenticata = p.stato.partita?.ultime.some((u) => u.posto === IO && !u.dichiarata);
  let pausa = dimenticata ? Math.max(VELOCITA[velocita], RITARDO_BECCATO_MS) : VELOCITA[velocita];
  // Se un bot ha un taglio da fare, il bot di turno aspetta che l'abbia fatto.
  if (botDelTaglio(p) !== null) pausa = Math.max(pausa, ritardoTaglioBot(velocita) + 150);
  return pausa;
}

/** Il bot di turno fa la sua mossa (anche «Beccato!» se ho dimenticato «Ultima!»). `ora` apre la finestra di taglio. */
export const muoviBot = (p: PartitaLocale, ora: number = Date.now()): PartitaLocale => locale.muoviBot(p, { ora });

/** Il caso del taglio dipende solo dallo stato, così la decisione non cambia a ogni controllo. */
function rngTaglio(p: PartitaLocale, posto: number) {
  const s = p.stato;
  return creaRng((s.seme ^ Math.imul(s.mosse + 3, 0x85ebca6b) ^ Math.imul(posto, 0xc2b2ae35)) >>> 0);
}

/**
 * Il bot che taglia adesso (se c'è): il posto più basso tra quelli con una carta identica che «se ne accorgono»
 * (probabilità del livello). Deterministico con il seme. La finestra la controlla chi chiama (UI, con l'ora).
 */
export function botDelTaglio(p: PartitaLocale): { posto: number; carta: number } | null {
  const s = p.stato;
  if (s.fase !== "partita" || !s.partita || s.partita.fine || !s.partita.apertaTaglio) return null;
  for (let posto = 1; posto <= s.nomi.length; posto++) {
    if (posto === IO) continue;
    const carta = mossaTaglioBot(s.partita, posto, p.livello, rngTaglio(p, posto));
    if (carta !== null) return { posto, carta };
  }
  return null;
}

/** Il bot taglia. Lancia un `ErroreUltima` (`tagliTardi`…) se la finestra non c'è più. */
export function tagliaBot(p: PartitaLocale, taglio: { posto: number; carta: number }, ora: number = Date.now()): PartitaLocale {
  const dichiara = rngTaglio(p, taglio.posto).next() < PROB_ULTIMA[p.livello];
  return { ...p, stato: applica(p.stato, { tipo: "taglia", chi: taglio.posto, carta: taglio.carta, ora, dichiara }) };
}

/**
 * Dopo un refresh la finestra di taglio (3 s, ora assoluta) è già scaduta o quasi: si chiude, senza bloccare
 * la partita. Il «Ultima!» dimenticato resta com'è: i bot lo beccano dopo la loro pausa, come prima.
 */
export function riprendi(p: PartitaLocale): PartitaLocale {
  const partita = p.stato.partita;
  if (!partita?.apertaTaglio) return p;
  return { ...p, stato: { ...p.stato, partita: { ...partita, apertaTaglio: null } } };
}
