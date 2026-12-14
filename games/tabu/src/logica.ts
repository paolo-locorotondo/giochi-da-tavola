import { creaRng, mazzoSenzaRipetere } from "@gdt/engine";
import type { Carta } from "./carte";

export interface Squadra {
  nome: string;
  punti: number;
}

/** Chi descrive nella mano: la squadra, il posto tra i suoi membri e il nome (null se la squadra non ha membri scritti). */
export interface Descrittore {
  squadra: 0 | 1;
  posto: number;
  nome: string | null;
}

/** I membri delle due squadre, nell'ordine scritto. Una lista vuota = squadra senza membri: conta come un solo giocatore «virtuale». */
export type Membri = [string[], string[]];

export interface Partita {
  squadre: [Squadra, Squadra];
  /** Membri di ogni squadra, nell'ordine in cui ruotano; vuoti se non sono stati scritti. */
  membri: Membri;
  /** Giri completi: in un giro descrive ogni giocatore (o ogni squadra, senza membri) una volta. */
  giri: number;
  secondiTurno: number;
  /** Mano in corso, a partire da 0: la squadra alterna sempre, i membri ruotano dentro la squadra. */
  turno: number;
  mazzo: Carta[];
  prossima: number;
  /** Mani già chiuse, in ordine: servono al riepilogo finale con tutte le carte e a sapere chi ha descritto. */
  storico: { squadra: 0 | 1; turno: Turno; descrittore: string | null }[];
}

/** Giocatori di una squadra ai fini dei giri: i membri scritti, o uno virtuale se non ce ne sono. */
const giocatoriDi = (membri: readonly string[]): number => Math.max(1, membri.length);

/** Quanti giocatori ci sono in tutto (le squadre senza membri contano uno ciascuna). */
export function numeroGiocatori(membri: Membri): number {
  return giocatoriDi(membri[0]) + giocatoriDi(membri[1]);
}

/** Mani totali della partita: giocatori × giri. */
export function maniTotali(membri: Membri, giri: number): number {
  return numeroGiocatori(membri) * giri;
}

/**
 * Chi descrive nella mano `indiceMano` (da 0). Le squadre si alternano sempre; apre quella con più membri
 * (a parità la prima) e l'alternanza continua da un giro all'altro. Dentro ogni squadra i membri ruotano a cerchio,
 * ognuno con il suo contatore che continua tra i giri: per entrambe le squadre il posto è `floor(mano / 2)` modulo
 * i membri. Pura.
 */
export function descrittoreDellaMano(membri: Membri, indiceMano: number): Descrittore {
  const apre: 0 | 1 = giocatoriDi(membri[0]) >= giocatoriDi(membri[1]) ? 0 : 1;
  const squadra = ((indiceMano + apre) % 2) as 0 | 1;
  const posto = Math.floor(indiceMano / 2) % giocatoriDi(membri[squadra]);
  return { squadra, posto, nome: membri[squadra][posto] ?? null };
}

export type Fase = "pronti" | "gioco" | "riepilogo" | "fine";

export interface Turno {
  corrette: string[];
  saltate: string[];
  /** Parole vietate pronunciate (penalità). */
  errori: string[];
  /**
   * L'ordine delle scelte del turno, dalla prima all'ultima: serve a «Torna indietro», che le annulla una alla volta.
   * Assente nei turni salvati prima di questa versione (lì non si torna indietro).
   */
  scelte?: Scelta[];
}

export type EsitoCarta = "corretta" | "errore" | "saltata";
export interface Scelta {
  parola: string;
  esito: EsitoCarta;
}

const LISTA = { corretta: "corrette", errore: "errori", saltata: "saltate" } as const;

/** Registra la scelta su una carta (nella sua lista e nell'ordine delle scelte). Pura. */
export function scegliCarta(t: Turno, parola: string, esito: EsitoCarta): Turno {
  const lista = LISTA[esito];
  return { ...t, [lista]: [...t[lista], parola], scelte: [...(t.scelte ?? []), { parola, esito }] };
}

/** Quante scelte del turno si possono annullare (0 se il turno non ha l'ordine delle scelte). */
export const scelteAnnullabili = (t: Turno): number => t.scelte?.length ?? 0;

/**
 * Annulla l'ultima scelta del turno: la toglie dalla sua lista (l'ultima occorrenza, che è quella) e dall'ordine.
 * La carta torna in gioco con `tornaACarta`. Null se non c'è nulla da annullare. Pura.
 */
export function annullaUltima(t: Turno): { turno: Turno; scelta: Scelta } | null {
  const scelte = t.scelte ?? [];
  const ultima = scelte[scelte.length - 1];
  if (!ultima) return null;
  const lista = LISTA[ultima.esito];
  const valori = [...t[lista]];
  const i = valori.lastIndexOf(ultima.parola);
  if (i >= 0) valori.splice(i, 1);
  return { turno: { ...t, [lista]: valori, scelte: scelte.slice(0, -1) }, scelta: ultima };
}

export function nuovaPartita(
  nomi: [string, string],
  giri: number,
  secondiTurno: number,
  carte: readonly Carta[],
  seme: number,
  /** Parole già uscite nelle partite precedenti: finché ce ne sono di nuove, vengono prima loro. */
  uscite: readonly string[] = [],
  /** Membri delle squadre (già validati con `validaMembri`); vuoti = si gioca per squadre. */
  membri: Membri = [[], []],
): Partita {
  return {
    squadre: [
      { nome: nomi[0], punti: 0 },
      { nome: nomi[1], punti: 0 },
    ],
    membri: [[...membri[0]], [...membri[1]]],
    giri,
    secondiTurno,
    turno: 0,
    mazzo: mazzoSenzaRipetere(carte, (c) => c.parola, uscite, creaRng(seme)),
    prossima: 0,
    storico: [],
  };
}

/** L'istante assoluto (ms) in cui finisce un turno iniziato adesso: si salva, così il refresh non ridà tempo. */
export function fineTurnoDa(oraInizio: number, secondiTurno: number): number {
  return oraInizio + secondiTurno * 1000;
}

/** Secondi che restano (arrotondati per eccesso, mai sotto zero) a un turno che finisce all'istante `fine`. 0 = scaduto. */
export function secondiRimasti(fine: number, ora: number): number {
  return Math.max(0, Math.ceil((fine - ora) / 1000));
}

/** Chi descrive nella mano in corso, oppure in una successiva (`dopo` mani avanti). */
export function descrittoreDiTurno(p: Partita, dopo = 0): Descrittore {
  return descrittoreDellaMano(p.membri, p.turno + dopo);
}

export function squadraDiTurno(p: Partita): 0 | 1 {
  return descrittoreDiTurno(p).squadra;
}

/** Il giro in corso (da 1), limitato all'ultimo. */
export function giroCorrente(p: Partita): number {
  return Math.min(p.giri, Math.floor(p.turno / numeroGiocatori(p.membri)) + 1);
}

/** La carta da indovinare adesso. Il mazzo non ricomincia: finite le carte, la partita non può andare avanti. */
export function cartaCorrente(p: Partita): Carta {
  const c = p.mazzo[p.prossima];
  if (!c) throw new Error("Mazzo vuoto");
  return c;
}

export function avanzaCarta(p: Partita): Partita {
  return { ...p, prossima: p.prossima + 1 };
}

/** Torna alla carta precedente del mazzo (dopo `annullaUltima`): mai prima della prima carta. Pura. */
export function tornaACarta(p: Partita): Partita {
  return { ...p, prossima: Math.max(0, p.prossima - 1) };
}

export function punteggioTurno(t: Turno): number {
  return t.corrette.length - t.errori.length;
}

/**
 * Chiude la mano: assegna i punti alla squadra di chi ha descritto e passa alla successiva.
 * Se il tempo è scaduto con una carta ancora aperta, quella carta conta come passata (non torna al turno dopo):
 * così la squadra successiva non riparte da una carta già tentata.
 */
export function chiudiTurno(p: Partita, t: Turno): Partita {
  const d = descrittoreDiTurno(p);
  const squadre: [Squadra, Squadra] = [{ ...p.squadre[0] }, { ...p.squadre[1] }];
  squadre[d.squadra].punti += punteggioTurno(t);
  return { ...p, squadre, turno: p.turno + 1, storico: [...p.storico, { squadra: d.squadra, turno: t, descrittore: d.nome }] };
}

/** Il tempo scade con la carta `p.mazzo[p.prossima]` ancora aperta: la si conta come passata e si va alla successiva. */
export function scadeTurno(p: Partita, t: Turno): { partita: Partita; turno: Turno } {
  const carta = p.mazzo[p.prossima];
  const turno = carta ? scegliCarta(t, carta.parola, "saltata") : t;
  return { partita: avanzaCarta(p), turno };
}

/** Tutte le carte di tre tipi giocate finora, da tutti i turni chiusi. */
export function carteDellaPartita(p: Partita): Turno {
  return {
    corrette: p.storico.flatMap((x) => x.turno.corrette),
    saltate: p.storico.flatMap((x) => x.turno.saltate),
    errori: p.storico.flatMap((x) => x.turno.errori),
  };
}

export function eFinita(p: Partita): boolean {
  return p.turno >= maniTotali(p.membri, p.giri);
}

export function vincitrice(p: Partita): 0 | 1 | null {
  const [a, b] = p.squadre;
  if (a.punti === b.punti) return null;
  return a.punti > b.punti ? 0 : 1;
}

/**
 * Sposta una carta del turno da una lista all'altra (es. da «indovinate» a «vietata detta» quando chi controllava
 * si è accorto di un errore). Toglie l'ultima occorrenza dalla lista di partenza e la mette in coda a quella di
 * arrivo; se la carta era nell'ordine delle scelte, la scelta cambia esito. Pura: restituisce un nuovo turno.
 */
export function spostaCarta(t: Turno, parola: string, da: EsitoCarta, a: EsitoCarta): Turno {
  if (da === a) return t;
  const lista = LISTA[da];
  const valori = [...t[lista]];
  const i = valori.lastIndexOf(parola);
  if (i < 0) return t;
  valori.splice(i, 1);
  const arrivo = LISTA[a];
  const scelte = (t.scelte ?? []).map((s) => s);
  // Cambia l'esito dell'ultima scelta di quella parola, così «Torna indietro» continua a funzionare.
  for (let k = scelte.length - 1; k >= 0; k--) {
    if (scelte[k]!.parola === parola && scelte[k]!.esito === da) {
      scelte[k] = { parola, esito: a };
      break;
    }
  }
  return { ...t, [lista]: valori, [arrivo]: [...t[arrivo], parola], ...(t.scelte ? { scelte } : {}) };
}
