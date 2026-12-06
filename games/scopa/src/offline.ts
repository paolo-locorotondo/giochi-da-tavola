import { creaGiocoLocale, type PartitaLocale as Partita, type Salvataggio as Salvato } from "@gdt/bot/logica";
import { ErroreScopa } from "./logica";
import { applica, nuovoStato, scopaOnline, vistaPer, type StatoOnline } from "./online/gioco";

/**
 * Scopa su un solo telefono, contro i bot (modulo comune `@gdt/bot`). Chi gioca siede al posto 1; ai posti
 * 2..n ci sono i bot, tutti dello stesso livello. A 4 posti il bot al posto 3 è il compagno.
 */
const locale = creaGiocoLocale({
  errore: (c) => new ErroreScopa(c),
  nuovoStato,
  applica,
  traduci: scopaOnline.traduci,
  vistaPer: (s, posto, host) => vistaPer(s, posto, host),
  fasiSalvabili: ["partita", "fineRound"],
  // Le coppie a 4 sono fisse contro i bot: il compagno è al posto 3.
  vietate: ["mossaBot", "squadre"],
});

export { VELOCITA, VELOCITA_PREDEFINITA } from "@gdt/bot/logica";
export type { ConfigLocale, Velocita } from "@gdt/bot/logica";
export type PartitaLocale = Partita<StatoOnline>;
export type Salvataggio = Salvato<StatoOnline>;
export const { IO, nuovaPartitaLocale, agisci, botDiTurno, pausaBot, muoviBot, vistaLocale, eSalvataggio, riprendi } = locale;

/** Versione dello schema della partita salvata (alzarla scarta i salvataggi vecchi). */
export const VERSIONE_SALVATAGGIO = 1;
