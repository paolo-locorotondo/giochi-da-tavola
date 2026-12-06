import type { ContestoOnline, RichiestaOnline } from "@gdt/engine";
import { LIVELLI, type Livello } from "./livelli";
import { VELOCITA, eVelocita, type Velocita } from "./velocita";

/**
 * Il gioco contro i bot su un solo telefono, uguale per tutti i giochi di carte. Riusa la macchina a stati
 * dell'online: il telefono fa da server per sé stesso. Chi gioca siede al posto 1 ed è l'organizzatore; ai
 * posti 2..n ci sono i bot, tutti dello stesso livello. La vista è sempre quella del posto 1: la mano dei bot
 * non si vede mai. Puro: il caso arriva dal `seme`, i tempi li decide la UI.
 */

/** Lo stato minimo che questo modulo deve conoscere: tutto il resto è del gioco. */
interface StatoMinimo {
  fase: string;
  nomi: string[];
  partita: { turno: number; fine: unknown } | null;
}

interface VistaMinima {
  nomi: { posto: number; collegato: boolean; organizzatore: boolean }[];
}

export interface ConfigLocale {
  /** Il mio nome e quello dei bot, nell'ordine dei posti. */
  nomi: string[];
  livello: Livello;
  config: unknown;
}

export interface PartitaLocale<S> {
  stato: S;
  livello: Livello;
}

/** Ciò che si salva per riprendere la partita dopo un refresh: lo stato (JSON puro) e la velocità dei bot. */
export interface Salvataggio<S> {
  partita: PartitaLocale<S>;
  velocita: Velocita;
}

export interface DefinizioneLocale<S extends StatoMinimo, A extends { tipo: string }, V extends VistaMinima> {
  /** Crea l'errore del gioco da un codice (`configNonValida`, `azioneNonValida`). */
  errore(codice: string): Error;
  nuovoStato(nomi: string[], config: unknown): S;
  applica(stato: S, azione: A): S;
  traduci(stato: S, ctx: ContestoOnline, richiesta: RichiestaOnline): A | null;
  vistaPer(stato: S, posto: number | null, host: boolean): V;
  /** Fasi in cui una partita si può salvare (una partita finita non si salva). */
  fasiSalvabili: readonly string[];
  /** Richieste che qui non hanno senso (di base solo `mossaBot`: i bot giocano da soli). */
  vietate?: readonly string[];
  /** Controlli in più del gioco sulla configurazione (dopo quello del livello). Lancia l'errore del gioco se non va. */
  controlla?(c: ConfigLocale): void;
}

export function creaGiocoLocale<S extends StatoMinimo, A extends { tipo: string }, V extends VistaMinima>(d: DefinizioneLocale<S, A, V>) {
  /** Il posto di chi gioca. */
  const IO = 1;
  const vietate = d.vietate ?? ["mossaBot"];
  type P = PartitaLocale<S>;
  const azione = (a: Record<string, unknown> & { tipo: string }) => a as unknown as A;

  /** Crea e avvia la partita: tutti i posti sono occupati (io al primo, i bot agli altri). */
  function nuovaPartitaLocale(c: ConfigLocale, seme: number): P {
    if (!LIVELLI.includes(c.livello)) throw d.errore("configNonValida");
    d.controlla?.(c);
    let stato = d.nuovoStato(c.nomi, c.config);
    for (let posto = 1; posto <= stato.nomi.length; posto++) stato = d.applica(stato, azione({ tipo: "occupa", posto }));
    stato = d.applica(stato, azione({ tipo: "avvia", seme }));
    return { stato, livello: c.livello };
  }

  /** Una mia richiesta (gioca, prossimo round…), con gli stessi permessi dell'online. Lancia l'errore del gioco se non è permessa. */
  function agisci(p: P, richiesta: RichiestaOnline, seme: () => number): P {
    if (vietate.includes(richiesta.tipo)) throw d.errore("azioneNonValida");
    const a = d.traduci(p.stato, { posto: IO, host: true, seme, ora: () => Date.now() }, richiesta);
    return a ? { ...p, stato: d.applica(p.stato, a) } : p;
  }

  /** Il bot che deve muovere adesso; null se tocca a me o il round è finito. */
  function botDiTurno(p: P): number | null {
    const s = p.stato;
    if (s.fase !== "partita" || !s.partita || s.partita.fine) return null;
    return s.partita.turno === IO ? null : s.partita.turno;
  }

  /** Pausa prima della prossima mossa di un bot (un gioco può allungarla, per esempio per lasciarmi dire «Ultima!»). */
  const pausaBot = (_p: P, velocita: Velocita): number => VELOCITA[velocita];

  /** Il bot di turno fa la sua mossa. `extra` aggiunge campi all'azione (per esempio l'ora, per le finestre a tempo). */
  function muoviBot(p: P, extra: Record<string, unknown> = {}): P {
    const posto = botDiTurno(p);
    if (posto === null) return p;
    return { ...p, stato: d.applica(p.stato, azione({ tipo: "bot", posto, livello: p.livello, ...extra })) };
  }

  /** Cosa vedo io: la mia mano, degli altri solo quante carte hanno. Tutti risultano collegati. */
  function vistaLocale(p: P): V {
    const v = d.vistaPer(p.stato, IO, true);
    return { ...v, nomi: v.nomi.map((n) => ({ ...n, collegato: true, organizzatore: n.posto === IO })) };
  }

  /** Controllo del salvataggio letto dallo storage: forma, livello, velocità e, in ultimo, che la vista si costruisca. */
  function eSalvataggio(x: unknown): x is Salvataggio<S> {
    try {
      const s = x as Salvataggio<S>;
      const st = s.partita.stato;
      if (!eVelocita(s.velocita) || !LIVELLI.includes(s.partita.livello)) return false;
      if (!d.fasiSalvabili.includes(st.fase) || !Array.isArray(st.nomi) || !st.nomi.every((n) => typeof n === "string")) return false;
      if (st.fase === "partita" && (!st.partita || !Number.isInteger(st.partita.turno))) return false;
      vistaLocale(s.partita);
      return true;
    } catch {
      return false;
    }
  }

  /** Dopo un refresh lo stato si riprende com'è: nessuna finestra a tempo da chiudere. */
  const riprendi = (p: P): P => p;

  return { IO, nuovaPartitaLocale, agisci, botDiTurno, pausaBot, muoviBot, vistaLocale, eSalvataggio, riprendi };
}
