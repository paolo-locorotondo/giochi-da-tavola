import { creaGiocoLocale, type PartitaLocale as Partita, type Salvataggio as Salvato } from "@gdt/bot/logica";
import { ErroreBurraco } from "./logica";
import { applica, burracoOnline, nuovoStato, vistaPer, type StatoOnline } from "./online/gioco";

/**
 * Burraco su un solo telefono, contro i bot (modulo comune `@gdt/bot`). Chi gioca siede al posto 1; ai posti
 * 2..n ci sono i bot, tutti dello stesso livello. A 4 giocatori il compagno (posto 3) è un bot e gioca sulla
 * tua squadra. Ogni mossa di un bot è un passo (pesca, cala o scarta).
 */
const locale = creaGiocoLocale({
  errore: (c) => new ErroreBurraco(c),
  nuovoStato,
  applica,
  traduci: burracoOnline.traduci,
  vistaPer: (s, posto, host) => vistaPer(s, posto, host),
  fasiSalvabili: ["partita", "fineMano"],
});

export { VELOCITA, VELOCITA_PREDEFINITA } from "@gdt/bot/logica";
export type { ConfigLocale, Velocita } from "@gdt/bot/logica";
export type PartitaLocale = Partita<StatoOnline>;
export type Salvataggio = Salvato<StatoOnline>;
export const { IO, nuovaPartitaLocale, agisci, botDiTurno, pausaBot, muoviBot, vistaLocale, eSalvataggio, riprendi } = locale;

/** Versione dello schema della partita salvata (alzarla scarta i salvataggi vecchi). */
export const VERSIONE_SALVATAGGIO = 1;
