import type { Lingua } from "@gdt/i18n";
import { ErroreGioco } from "../errori";
import { MAX_CARATTERI_NOME, aggiungiUscite, limitaTesto, type Giocatore } from "@gdt/engine";
import { carta, creaPartita, eImpostore, impostoriConsigliati, impostoriMassimi, verificaTentativo, type Carta, type Partita } from "../logic/partita";
import { vincitore, type Vincitore } from "../logic/fasi";
import { paroleDi, categorie, categoriaCasuale, lingueParole, type Categoria } from "../parole";

/**
 * Impostore con un telefono per giocatore. Modulo puro: lo usa il server, che tiene lo stato
 * e manda a ogni telefono solo la sua `vista` (la carta altrui non viaggia mai sulla rete).
 */

export type FaseOnline = "sala" | "carte" | "indizi" | "voto" | "tentativo" | "fine";

export interface ConfigOnline {
  numImpostori: number;
  /** true = gli impostori seguono quanti giocatori partono (partita veloce: si ricalcolano all'avvio). */
  impostoriAuto?: boolean;
  /** Una categoria, oppure «casuale»: se ne pesca una a ogni avvio (vedi `categoriaInUso`). */
  categoria: Categoria | "casuale";
  /** Lingua delle parole, scelta da chi crea la partita: tutti vedono le stesse parole qualunque sia la lingua della loro interfaccia. */
  lingua: Lingua;
  /** true = contatori dei voti in diretta; false = si rivelano a voto chiuso. */
  votiVisibili: boolean;
  /** true = gli indizi si scrivono nell'app, uno alla volta in ordine (per chi non è allo stesso tavolo). */
  indiziScritti?: boolean;
}

/** Un indizio scritto. */
export interface Indizio {
  posto: number;
  testo: string;
}

const MAX_INDIZIO = 60;

export interface EsitoRound {
  conteggi: Record<number, number>;
  /** null = pareggio. */
  eliminato: number | null;
  ballottaggio: boolean;
}

export interface StatoOnline {
  fase: FaseOnline;
  nomi: string[];
  config: ConfigOnline;
  /** Posti (indice+1) i cui nomi sono stati scelti da un telefono. */
  occupati: number[];
  partita: Partita | null;
  /** Posti che partecipano alla partita in corso. */
  inGioco: number[];
  viste: number[];
  voti: Record<number, number>;
  /** Indizi scritti finora, nell'ordine di turno (solo se `config.indiziScritti`). */
  indizi: Indizio[];
  /** Candidati del ballottaggio; null = primo round. */
  candidati: number[] | null;
  ultimoEsito: EsitoRound | null;
  eliminato: number | null;
  indovinato: boolean;
  /** Categoria della partita in corso (quella pescata, se la scelta è «casuale»); null in sala. */
  categoriaInUso: Categoria | null;
  /** Cosa ha scritto l'impostore scoperto per indovinare la parola; null se non ha tentato. */
  tentativo: string | null;
  /** Parole già uscite in questa stanza (dalla più vecchia): non tornano finché non sono uscite tutte quelle della categoria. */
  usate: string[];
  seme: number;
}

export type AzioneOnline =
  | { tipo: "occupa"; posto: number }
  | { tipo: "libera"; posto: number }
  | { tipo: "avvia"; seme: number }
  | { tipo: "avanti" }
  | { tipo: "visto"; posto: number }
  | { tipo: "indizio"; chi: number; testo: string }
  | { tipo: "vota"; chi: number; posto: number }
  | { tipo: "tenta"; testo: string }
  /** Nuova partita nella stessa sala; `categoria` (facoltativa) cambia la categoria delle parole. */
  | { tipo: "nuova"; categoria?: Categoria | "casuale" };

/** Partita veloce: da 3 a 10 giocatori (si può aprire con la sala parziale, dal minimo). */
export const POSTI_VELOCE = { min: 3, max: 10 } as const;

/**
 * Impostazioni scelte da chi apre una stanza veloce (arrivano dalla rete: si controllano campo per
 * campo; i campi assenti hanno il valore di base). Gli impostori, se non scelti, sono quelli
 * consigliati per il numero di giocatori che partono (`giocatori`), così con la sala aperta
 * prima del tempo restano in proporzione; se scelti, non superano il massimo per quanti partono.
 */
export function configVeloce(grezza: unknown, giocatori: number): ConfigOnline {
  const c = (typeof grezza === "object" && grezza !== null && !Array.isArray(grezza) ? grezza : {}) as Record<string, unknown>;
  const categoria = c.categoria === undefined ? "casuale" : c.categoria;
  if (typeof categoria !== "string" || (categoria !== "casuale" && !categorie.includes(categoria as Categoria))) throw new ErroreGioco("categoriaNonValida");
  const lingua = c.lingua === undefined ? "it" : c.lingua;
  if (typeof lingua !== "string" || !lingueParole.includes(lingua as Lingua)) throw new ErroreGioco("linguaNonValida");
  const votiVisibili = c.votiVisibili === undefined ? true : c.votiVisibili;
  const indiziScritti = c.indiziScritti === undefined ? false : c.indiziScritti;
  if (typeof votiVisibili !== "boolean" || typeof indiziScritti !== "boolean") throw new ErroreGioco("configNonValida");
  // `impostoriAuto` lo scrive questa stessa funzione: la config passa di qui due volte (apertura e avvio).
  const scelti = c.impostoriAuto === true ? undefined : (c.numImpostori ?? undefined);
  if (scelti !== undefined && (typeof scelti !== "number" || !Number.isInteger(scelti) || scelti < 1)) throw new ErroreGioco("configNonValida");
  return {
    numImpostori: scelti === undefined ? impostoriConsigliati(giocatori) : Math.min(scelti, impostoriMassimi(giocatori)),
    ...(scelti === undefined ? { impostoriAuto: true } : {}),
    categoria: categoria as Categoria | "casuale",
    lingua: lingua as Lingua,
    votiVisibili,
    indiziScritti,
  };
}

export function nuovoStato(nomi: string[], config: ConfigOnline): StatoOnline {
  const puliti = nomi.map((n) => limitaTesto(n.trim(), MAX_CARATTERI_NOME)).filter(Boolean);
  if (new Set(puliti.map((n) => n.toLocaleLowerCase("it-IT"))).size !== puliti.length) {
    throw new ErroreGioco("nomiUguali");
  }
  if (puliti.length < 3) throw new ErroreGioco("pochiGiocatori");
  if (config.categoria !== "casuale" && !categorie.includes(config.categoria)) throw new ErroreGioco("categoriaNonValida");
  if (!lingueParole.includes(config.lingua)) throw new ErroreGioco("linguaNonValida");
  if (config.numImpostori < 1 || config.numImpostori > impostoriMassimi(puliti.length)) {
    throw new ErroreGioco("troppiImpostori", impostoriMassimi(puliti.length));
  }
  return {
    fase: "sala",
    nomi: puliti,
    config: { ...config, indiziScritti: config.indiziScritti === true },
    occupati: [],
    partita: null,
    inGioco: [],
    viste: [],
    voti: {},
    indizi: [],
    candidati: null,
    ultimoEsito: null,
    eliminato: null,
    indovinato: false,
    categoriaInUso: null,
    tentativo: null,
    usate: [],
    seme: 0,
  };
}

function conta(voti: Record<number, number>): Record<number, number> {
  const c: Record<number, number> = {};
  for (const v of Object.values(voti)) c[v] = (c[v] ?? 0) + 1;
  return c;
}

function chiudiRound(s: StatoOnline): StatoOnline {
  const conteggi = conta(s.voti);
  const max = Math.max(...Object.values(conteggi));
  const primi = Object.entries(conteggi)
    .filter(([, v]) => v === max)
    .map(([p]) => Number(p))
    .sort((a, b) => a - b);

  if (primi.length > 1 && s.candidati === null) {
    // Pareggio: ballottaggio solo tra i pari merito.
    return {
      ...s,
      candidati: primi,
      voti: {},
      ultimoEsito: { conteggi, eliminato: null, ballottaggio: true },
    };
  }
  if (primi.length > 1) {
    // Secondo pareggio: nessuno viene eliminato e vince l'impostore.
    return { ...s, fase: "fine", voti: {}, eliminato: null, ultimoEsito: { conteggi, eliminato: null, ballottaggio: false } };
  }
  const eliminato = primi[0] as number;
  const partita = s.partita as Partita;
  const esito: EsitoRound = { conteggi, eliminato, ballottaggio: false };
  return {
    ...s,
    voti: {},
    eliminato,
    ultimoEsito: esito,
    fase: eImpostore(partita, eliminato) ? "tentativo" : "fine",
  };
}

/**
 * Aggiunge la parola appena uscita alle usate della stanza. Il giro si conta sulle parole della categoria
 * in uso: quando sono uscite tutte ricomincia (e l'ultima non torna subito); le parole di altre categorie
 * restano ricordate.
 */
export function aggiornaUsate(usate: readonly string[], parola: string, parole: readonly string[]): string[] {
  const inCategoria = new Set(parole);
  const dellaCategoria = usate.filter((p) => inCategoria.has(p));
  const altre = usate.filter((p) => !inCategoria.has(p));
  return [...altre, ...aggiungiUscite(dellaCategoria, [parola], parole.length)];
}

/** Applica un'azione. Lancia un errore se non è permessa in questa fase. */
export function applica(s: StatoOnline, a: AzioneOnline): StatoOnline {
  switch (a.tipo) {
    case "occupa":
      if (a.posto < 1 || a.posto > s.nomi.length) throw new ErroreGioco("nomeInesistente");
      if (s.occupati.includes(a.posto)) throw new ErroreGioco("nomeOccupato");
      return { ...s, occupati: [...s.occupati, a.posto] };

    case "libera":
      return { ...s, occupati: s.occupati.filter((p) => p !== a.posto) };

    case "avvia": {
      if (s.fase !== "sala") throw new ErroreGioco("giaIniziata");
      const inGioco = [...s.occupati].sort((a, b) => a - b);
      if (inGioco.length < 3) throw new ErroreGioco("pochiHannoScelto");
      if (s.config.numImpostori * 2 >= inGioco.length) {
        throw new ErroreGioco("troppiImpostori", impostoriMassimi(inGioco.length));
      }
      const giocatori: Giocatore[] = inGioco.map((p) => ({ posto: p, nome: s.nomi[p - 1] as string }));
      // «Casuale»: si pesca una categoria all'avvio e resta quella per tutta la partita.
      const categoriaInUso = s.config.categoria === "casuale" ? categoriaCasuale(a.seme) : s.config.categoria;
      const parole = paroleDi(categoriaInUso, s.config.lingua);
      const partita = creaPartita(
        { giocatori, numImpostori: s.config.numImpostori, parole, escluse: s.usate },
        a.seme,
      );
      return {
        ...s,
        fase: "carte",
        partita,
        inGioco,
        viste: [],
        voti: {},
        indizi: [],
        candidati: null,
        ultimoEsito: null,
        eliminato: null,
        indovinato: false,
        categoriaInUso,
        tentativo: null,
        usate: aggiornaUsate(s.usate, partita.parola, parole),
        seme: a.seme,
      };
    }

    case "visto":
      if (s.fase !== "carte" || !s.inGioco.includes(a.posto)) return s;
      return s.viste.includes(a.posto) ? s : { ...s, viste: [...s.viste, a.posto] };

    case "indizio": {
      if (s.fase !== "indizi" || !s.config.indiziScritti) throw new ErroreGioco("indiziNonOra");
      if (turnoIndizio(s) !== a.chi) throw new ErroreGioco("nonTocca");
      const testo = a.testo.trim().slice(0, MAX_INDIZIO);
      if (!testo) throw new ErroreGioco("indizioVuoto");
      return { ...s, indizi: [...s.indizi, { posto: a.chi, testo }] };
    }

    case "avanti":
      if (s.fase === "carte") {
        if (s.viste.length < s.inGioco.length) throw new ErroreGioco("nonTuttiVisto");
        return { ...s, fase: "indizi" };
      }
      if (s.fase === "indizi") {
        if (s.config.indiziScritti && turnoIndizio(s) !== null) throw new ErroreGioco("nonTuttiScritto");
        return { ...s, fase: "voto", voti: {}, candidati: null, ultimoEsito: null };
      }
      throw new ErroreGioco("nonSiAvanza");

    case "vota": {
      if (s.fase !== "voto") throw new ErroreGioco("nonSiVota");
      if (!s.inGioco.includes(a.chi)) throw new ErroreGioco("nonPartecipa");
      const candidati = s.candidati ?? s.inGioco;
      if (!candidati.includes(a.posto)) throw new ErroreGioco("votoNonValido");
      if (a.chi === a.posto) throw new ErroreGioco("votoTeStesso");
      const voti = { ...s.voti, [a.chi]: a.posto };
      const next = { ...s, voti };
      return mancanti(next).length === 0 ? chiudiRound(next) : next;
    }

    case "tenta": {
      if (s.fase !== "tentativo" || !s.partita) throw new ErroreGioco("nessunTentativo");
      return { ...s, fase: "fine", indovinato: verificaTentativo(s.partita, a.testo), tentativo: a.testo.trim().slice(0, 100) };
    }

    case "nuova":
      if (s.fase !== "fine") throw new ErroreGioco("nonFinita");
      if (a.categoria !== undefined && a.categoria !== "casuale" && !categorie.includes(a.categoria)) throw new ErroreGioco("categoriaNonValida");
      return { ...s, config: a.categoria !== undefined ? { ...s.config, categoria: a.categoria } : s.config, fase: "sala", partita: null, inGioco: [], viste: [], voti: {}, indizi: [], candidati: null, ultimoEsito: null, eliminato: null, indovinato: false, categoriaInUso: null, tentativo: null };
  }
}

/**
 * L'ordine in cui si danno gli indizi: dal primo di turno, poi nell'ordine della lista dei nomi,
 * ricominciando dall'inizio.
 */
export function ordineIndizi(s: StatoOnline): number[] {
  if (!s.partita) return [];
  const ordinati = [...s.inGioco].sort((a, b) => a - b);
  const i = Math.max(0, ordinati.indexOf(s.partita.primoDiTurno));
  return [...ordinati.slice(i), ...ordinati.slice(0, i)];
}

/** Di chi è il turno di scrivere l'indizio; null se non si scrive o hanno scritto tutti. */
export function turnoIndizio(s: StatoOnline): number | null {
  if (s.fase !== "indizi" || !s.config.indiziScritti) return null;
  return ordineIndizi(s)[s.indizi.length] ?? null;
}

/** Chi non ha ancora votato nel round in corso. */
export function mancanti(s: StatoOnline): number[] {
  if (s.fase === "indizi") {
    const t = turnoIndizio(s);
    return t === null ? [] : [t];
  }
  if (s.fase !== "voto") return [];
  return s.inGioco.filter((p) => !(p in s.voti));
}

export interface Fine {
  parola: string;
  impostori: number[];
  eliminato: number | null;
  scoperto: boolean;
  vincitore: Vincitore;
  /** Cosa ha scritto l'impostore scoperto per indovinare; null se non ha tentato. */
  tentativo: string | null;
}

export interface Vista {
  fase: FaseOnline;
  config: ConfigOnline;
  /** Categoria della partita in corso (quella pescata, se casuale); null in sala. */
  categoriaInUso: Categoria | null;
  /** Quanti impostori ci sono (quelli della partita in corso, o quelli previsti dalle impostazioni). */
  numImpostori: number;
  /** Il mio posto; null se non ho ancora scelto il nome. */
  io: number | null;
  host: boolean;
  nomi: {
    posto: number;
    nome: string;
    occupato: boolean;
    inGioco: boolean;
    /** Un telefono di questo giocatore è collegato adesso (lo riempie il server, che conosce le connessioni). */
    collegato: boolean;
    /** Questo giocatore è l'organizzatore (lo riempie il server, che sa chi ha creato la partita). */
    organizzatore: boolean;
  }[];
  /** La mia carta: solo la mia. */
  carta: Carta | null;
  viste: number;
  primo: number | null;
  /** Indizi scritti: null se la partita li dice a voce. */
  indizi: { ordine: number[]; scritti: Indizio[]; turno: number | null } | null;
  voto: {
    candidati: number[];
    mioVoto: number | null;
    hannoVotato: number;
    totale: number;
    /** Contatori: solo se i voti sono visibili. */
    conteggi: Record<number, number> | null;
    /** Solo per l'organizzatore. */
    mancanti: number[] | null;
    ballottaggio: boolean;
  } | null;
  /** Esito dell'ultimo round chiuso (voti rivelati). */
  ultimoEsito: EsitoRound | null;
  eliminato: number | null;
  fine: Fine | null;
}

/** Cosa può vedere il telefono di `posto`. Non include mai la carta altrui. */
export function vistaPer(s: StatoOnline, posto: number | null, host: boolean): Vista {
  const p = s.partita;
  const inPartita = posto !== null && s.inGioco.includes(posto);
  const vistaVoto =
    s.fase === "voto"
      ? {
          candidati: s.candidati ?? s.inGioco,
          mioVoto: posto !== null ? (s.voti[posto] ?? null) : null,
          hannoVotato: Object.keys(s.voti).length,
          totale: s.inGioco.length,
          conteggi: s.config.votiVisibili ? conta(s.voti) : null,
          mancanti: host ? mancanti(s) : null,
          ballottaggio: s.candidati !== null,
        }
      : null;

  let fine: Fine | null = null;
  if (s.fase === "fine" && p) {
    const scoperto = s.eliminato !== null && eImpostore(p, s.eliminato);
    fine = {
      parola: p.parola,
      impostori: [...p.impostori],
      eliminato: s.eliminato,
      scoperto,
      vincitore: vincitore(scoperto, s.indovinato),
      tentativo: s.tentativo,
    };
  }

  return {
    fase: s.fase,
    config: s.config,
    categoriaInUso: s.categoriaInUso,
    numImpostori: p ? p.impostori.length : s.config.numImpostori,
    io: posto,
    host,
    nomi: s.nomi.map((nome, i) => ({
      posto: i + 1,
      nome,
      occupato: s.occupati.includes(i + 1),
      inGioco: s.inGioco.includes(i + 1),
      collegato: false,
      organizzatore: false,
    })),
    carta: p && inPartita && s.fase !== "sala" ? carta(p, posto as number) : null,
    viste: s.viste.length,
    primo: p ? p.primoDiTurno : null,
    indizi:
      s.config.indiziScritti && p && (s.fase === "indizi" || s.fase === "voto" || s.fase === "tentativo" || s.fase === "fine")
        ? { ordine: ordineIndizi(s), scritti: s.indizi, turno: turnoIndizio(s) }
        : null,
    voto: vistaVoto,
    ultimoEsito: s.ultimoEsito,
    eliminato: s.eliminato,
    fine,
  };
}
