import { MAX_CARATTERI_NOME, limitaTesto, type GiocoOnline } from "@gdt/engine";
import {
  SPECIALI,
  candidatiNotte,
  descrittoreNotte,
  fazione,
  gufoLetale,
  haRuoloVivo,
  linciatoEraLupo,
  lupiPer,
  massoni,
  postiVincitori,
  riduci,
  ruoloAttivo,
  ruoloImitato,
  sceltaNotte,
  specialiPredefiniti,
  statoIniziale,
  votantiSecondoTurno,
  type DescrittoreNotte,
  type Fazione,
  type FaseNotte,
  type Ruolo,
  type Stato,
} from "../logica";
import { MAX_GIOCATORI, MIN_GIOCATORI, validaConfigurazione } from "../validazione";

/**
 * Lupus in fabula con un telefono per giocatore. Modulo puro: lo usa il server, che tiene lo stato
 * e manda a ogni telefono solo la sua `Vista`. Le regole sono quelle di `logica.ts` (la stessa partita
 * della modalità a un telefono): qui ci sono solo i posti, chi agisce dal proprio telefono e cosa può vedere.
 *
 * Il narratore è il server: di notte si svegliano soltanto i telefoni di chi ha il ruolo chiamato (vivo);
 * le fasi dei ruoli morti o assenti si saltano da sole, senza che gli altri telefoni lo sappiano.
 */

/** Errore di regola: il messaggio è un codice (`codice` o `codice:n`) che la UI traduce in `errore_<codice>`. */
export class ErroreLupus extends Error {
  readonly codice: string;
  constructor(codice: string, n?: number) {
    super(n === undefined ? codice : `${codice}:${n}`);
    this.name = "ErroreLupus";
    this.codice = codice;
  }
}

export interface ConfigOnline {
  /** Speciali scelti da chi crea la partita; null = quelli previsti per il numero di giocatori che partono. */
  speciali: Ruolo[] | null;
  /** Se all'alba e al linciaggio si dice a tutti il ruolo di chi muore. */
  svelaRuoli: boolean;
  /** La prima notte i lupi si riconoscono soltanto. */
  primaNotteSenzaVittima: boolean;
}

/** Cosa ha scoperto o fatto un ruolo in una notte: resta nel diario del suo telefono. */
export type EsitoDiario = "lupo" | "nonLupo" | "criceto" | "diventaLupo" | "diventaVeggente" | "restaUmano" | "compagni";

export interface VoceDiario {
  notte: number;
  fase: FaseNotte;
  /** Chi ho scelto (o, per il medium, chi era il linciato); null = nessuna scelta. */
  posto: number | null;
  esito: EsitoDiario | null;
  /** Chi era sveglio con me in quella fase (lupi, massoni): così so chi sono i miei compagni. */
  con: number[];
}

export interface StatoOnline {
  nomi: string[];
  config: ConfigOnline;
  /** Posti (indice + 1 in `nomi`) scelti da un telefono. */
  occupati: number[];
  /** Posti che giocano la partita in corso, in ordine orario. */
  inGioco: number[];
  /** La partita di `logica.ts`, con i posti di questa stanza; null = sala d'attesa. */
  partita: Stato | null;
  /** Chi ha visto la propria carta. */
  pronti: number[];
  /** Notte: chi ha il ruolo chiamato e ha confermato. */
  conferme: number[];
  /** Notte, lupi: la proposta di ogni lupo vivo; la vittima vale solo se sono tutti d'accordo. */
  proposte: Record<number, number>;
  /** Voto in corso: chi vota → per chi. */
  voti: Record<number, number>;
  /** L'ultimo turno di voto chiuso, con i conteggi (anonimi). */
  ultimoVoto: { turno: 1 | 2; conteggi: Record<number, number> } | null;
  /** Il diario segreto di ogni posto. */
  diario: Record<number, VoceDiario[]>;
}

export type AzioneOnline =
  | { tipo: "occupa"; posto: number }
  | { tipo: "libera"; posto: number }
  | { tipo: "avvia"; seme: number }
  | { tipo: "pronto"; chi: number }
  | { tipo: "scegli"; chi: number; posto: number }
  | { tipo: "conferma"; chi: number }
  | { tipo: "vota"; chi: number; posto: number }
  /** Solo l'organizzatore: dalla discussione al voto, dalle arringhe al secondo turno, dall'esito alla notte. */
  | { tipo: "avanti" }
  | { tipo: "nuova" };

const RUOLI_SPECIALI: readonly Ruolo[] = SPECIALI.map((x) => x.ruolo);

/** Controlla le impostazioni arrivate dalla rete. */
export function leggiConfig(grezza: unknown): ConfigOnline {
  const c = (grezza ?? {}) as Record<string, unknown>;
  if (typeof c !== "object") throw new ErroreLupus("configNonValida");
  let speciali: Ruolo[] | null = null;
  if (c.speciali !== undefined && c.speciali !== null) {
    if (!Array.isArray(c.speciali) || c.speciali.some((r) => !RUOLI_SPECIALI.includes(r as Ruolo))) throw new ErroreLupus("configNonValida");
    speciali = RUOLI_SPECIALI.filter((r) => (c.speciali as unknown[]).includes(r));
  }
  for (const k of ["svelaRuoli", "primaNotteSenzaVittima"] as const) {
    if (c[k] !== undefined && typeof c[k] !== "boolean") throw new ErroreLupus("configNonValida");
  }
  return { speciali, svelaRuoli: c.svelaRuoli === true, primaNotteSenzaVittima: c.primaNotteSenzaVittima !== false };
}

/** Gli speciali che entrano davvero con `n` giocatori: nell'ordine di `SPECIALI`, finché restano contadini (come nella schermata a un telefono). */
export function specialiPer(n: number, scelti: readonly Ruolo[] | null): Ruolo[] {
  const voluti = scelti ?? specialiPredefiniti(n);
  let liberi = n - lupiPer(n) - 1;
  const fuori: Ruolo[] = [];
  for (const x of SPECIALI) {
    if (voluti.includes(x.ruolo) && x.quanti <= liberi) {
      fuori.push(x.ruolo);
      liberi -= x.quanti;
    }
  }
  return fuori;
}

/** Le carte della partita (pubbliche: tutti sanno quali ruoli ci sono, non chi li ha). */
export function composizioneDi(n: number, speciali: readonly Ruolo[]): { ruolo: Ruolo; quanti: number }[] {
  const lista: { ruolo: Ruolo; quanti: number }[] = [
    { ruolo: "lupo", quanti: lupiPer(n) },
    { ruolo: "veggente", quanti: 1 },
  ];
  for (const x of SPECIALI) if (speciali.includes(x.ruolo)) lista.push({ ruolo: x.ruolo, quanti: x.quanti });
  const contadini = n - lista.reduce((a, x) => a + x.quanti, 0);
  if (contadini > 0) lista.push({ ruolo: "contadino", quanti: contadini });
  return lista;
}

export function nuovoStato(nomi: string[], config: unknown): StatoOnline {
  if (!Array.isArray(nomi)) throw new ErroreLupus("nomiNonValidi");
  const puliti = nomi.map((n) => limitaTesto(String(n).trim(), MAX_CARATTERI_NOME));
  const problema = validaConfigurazione(puliti);
  if (problema) {
    switch (problema.codice) {
      case "nome-vuoto":
        throw new ErroreLupus("nomeVuoto");
      case "nome-duplicato":
        throw new ErroreLupus("nomiUguali");
      case "pochi":
        throw new ErroreLupus("pochiGiocatori", MIN_GIOCATORI);
      case "tanti":
        throw new ErroreLupus("maxGiocatori", MAX_GIOCATORI);
    }
  }
  return {
    nomi: puliti,
    config: leggiConfig(config),
    occupati: [],
    inGioco: [],
    partita: null,
    pronti: [],
    conferme: [],
    proposte: {},
    voti: {},
    ultimoVoto: null,
    diario: {},
  };
}

/** I vivi che hanno il ruolo chiamato da questa fase: sono loro che si svegliano. */
export function titolari(p: Stato, d: DescrittoreNotte): number[] {
  return p.vivi.filter((x) => p.ruoli[x] === d.ruolo);
}

function conta(voti: Record<number, number>): Record<number, number> {
  const c: Record<number, number> = {};
  for (const v of Object.values(voti)) c[v] = (c[v] ?? 0) + 1;
  return c;
}

/** Chi vota nel turno in corso e chi si può votare. */
export function turnoDiVoto(p: Stato, inGioco: readonly number[]): { votanti: number[]; candidati: number[] } | null {
  if (p.fase === "voto") return { votanti: [...inGioco], candidati: [...p.vivi] };
  if (p.fase === "voto2") {
    const indiziati = p.indiziati ?? [];
    return { votanti: p.vivi.filter((x) => !indiziati.includes(x)), candidati: [...indiziati] };
  }
  return null;
}

/** Cosa ha visto un ruolo in questa notte, per il suo diario e per la sua schermata. */
function esitoNotte(p: Stato, d: DescrittoreNotte): { posto: number | null; esito: EsitoDiario | null } {
  switch (d.fase) {
    case "veggente": {
      const x = p.ispezionato;
      if (x === null) return { posto: null, esito: null };
      return { posto: x, esito: p.ruoli[x] === "lupo" ? "lupo" : p.ruoli[x] === "criceto" ? "criceto" : "nonLupo" };
    }
    case "medium":
      return p.linciato === null ? { posto: null, esito: null } : { posto: p.linciato, esito: linciatoEraLupo(p) ? "lupo" : "nonLupo" };
    case "mitomane": {
      if (p.imitato === null) return { posto: null, esito: null };
      const r = ruoloImitato(p, p.imitato);
      return { posto: p.imitato, esito: r === "lupo" ? "diventaLupo" : r === "veggente" ? "diventaVeggente" : "restaUmano" };
    }
    case "massoni":
      return { posto: null, esito: "compagni" };
    case "lupi":
      return d.sceglie(p) ? { posto: p.vittima, esito: null } : { posto: null, esito: "compagni" };
    default:
      return { posto: sceltaNotte(p, d) ?? null, esito: null };
  }
}

/**
 * Dopo ogni cambio di fase: salta le fasi della notte senza nessuno sveglio (ruolo morto o fuori),
 * racconta l'alba (si passa subito alla discussione, o alla fine), chiude da solo un secondo turno
 * senza votanti. Azzera ciò che vale per una sola fase.
 */
function normalizza(s: StatoOnline, p: Stato): StatoOnline {
  for (;;) {
    const d = descrittoreNotte(p.fase);
    if (d && !ruoloAttivo(p, d)) p = riduci(p, { tipo: "avanti" });
    else if (p.fase === "alba") p = riduci(p, { tipo: p.vincitore ? "dopoVoto" : "avanti" });
    else if (p.fase === "voto2" && votantiSecondoTurno(p) === 0) p = riduci(p, { tipo: "chiudiVoto", voti: {} });
    else break;
  }
  return { ...s, partita: p, conferme: [], proposte: {}, voti: {} };
}

/** Tutti i titolari hanno confermato: si scrive il diario e si passa alla fase dopo. */
function chiudiFaseNotte(s: StatoOnline, p: Stato, d: DescrittoreNotte): StatoOnline {
  const diario = { ...s.diario };
  const svegli = titolari(p, d);
  const e = esitoNotte(p, d);
  for (const io of svegli) {
    const con = svegli.filter((x) => x !== io);
    diario[io] = [...(diario[io] ?? []), { notte: p.notte, fase: d.fase, posto: e.posto, esito: e.esito, con }];
  }
  return normalizza({ ...s, diario }, riduci(p, { tipo: "avanti" }));
}

function chiudiVoto(s: StatoOnline, p: Stato): StatoOnline {
  const turno = p.fase === "voto" ? 1 : 2;
  const conteggi = conta(s.voti);
  const dopo = riduci(p, { tipo: "chiudiVoto", voti: conteggi });
  return { ...normalizza(s, dopo), ultimoVoto: { turno, conteggi } };
}

/** Applica un'azione già permessa. Lancia un `ErroreLupus` se non è valida in questa fase. */
export function applica(s: StatoOnline, a: AzioneOnline): StatoOnline {
  const p = s.partita;
  switch (a.tipo) {
    case "occupa":
      if (!Number.isInteger(a.posto) || a.posto < 1 || a.posto > s.nomi.length) throw new ErroreLupus("nomeInesistente");
      if (s.occupati.includes(a.posto)) throw new ErroreLupus("nomeOccupato");
      return { ...s, occupati: [...s.occupati, a.posto] };

    case "libera":
      return p ? s : { ...s, occupati: s.occupati.filter((x) => x !== a.posto) };

    case "avvia": {
      if (p) throw new ErroreLupus("giaIniziata");
      const inGioco = [...s.occupati].sort((x, y) => x - y);
      if (inGioco.length < MIN_GIOCATORI) throw new ErroreLupus("pochiHannoScelto", MIN_GIOCATORI);
      const base = riduci(statoIniziale(), {
        tipo: "avvia",
        nomi: inGioco.map((x) => s.nomi[x - 1] as string),
        seme: a.seme,
        speciali: specialiPer(inGioco.length, s.config.speciali),
        svelaRuoli: s.config.svelaRuoli,
        // Online nessuno tiene il telefono del narratore: i ruoli non si mostrano mai a tutti.
        narratoreGioca: true,
        primaNotteSenzaVittima: s.config.primaNotteSenzaVittima,
      });
      // `logica.ts` numera i giocatori da 1: si riportano ai posti della stanza (chi non è entrato resta fuori).
      const posto = (i: number) => inGioco[i - 1] as number;
      const rimappa = (r: Record<number, Ruolo>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [posto(Number(k)), v])) as Record<number, Ruolo>;
      const partita: Stato = {
        ...base,
        giocatori: base.giocatori.map((g) => ({ ...g, posto: posto(g.posto) })),
        ruoli: rimappa(base.ruoli),
        ruoliIniziali: rimappa(base.ruoliIniziali),
        vivi: base.vivi.map(posto),
      };
      return { ...s, inGioco, partita, pronti: [], conferme: [], proposte: {}, voti: {}, ultimoVoto: null, diario: {} };
    }

    case "pronto": {
      if (!p || p.fase !== "carte") throw new ErroreLupus("nonSiAvanza");
      if (!s.inGioco.includes(a.chi)) throw new ErroreLupus("nonPartecipa");
      const pronti = s.pronti.includes(a.chi) ? s.pronti : [...s.pronti, a.chi];
      if (pronti.length < s.inGioco.length) return { ...s, pronti };
      // Tutti hanno visto la carta: scende la prima notte (in `logica.ts` è il «passa il telefono» dell'ultima carta).
      return normalizza({ ...s, pronti }, riduci({ ...p, indiceCarta: p.giocatori.length - 1 }, { tipo: "prossimaCarta" }));
    }

    case "scegli": {
      const d = p && descrittoreNotte(p.fase);
      if (!p || !d) throw new ErroreLupus("nonTocca");
      const chi = titolari(p, d);
      if (!chi.includes(a.chi)) throw new ErroreLupus("nonTocca");
      if (!candidatiNotte(p).includes(a.posto)) throw new ErroreLupus("sceltaNonValida");
      if (d.unaSolaScelta && sceltaNotte(p, d) !== null) throw new ErroreLupus("sceltaFatta");
      // Un solo sveglio, o una scelta che non si cambia (veggente e mitomane diventato veggente): vale la prima.
      if (chi.length === 1 || d.unaSolaScelta) return { ...s, partita: riduci(p, { tipo: "scegli", posto: a.posto }), conferme: [] };
      // Più titolari (i lupi): la scelta vale solo quando tutti indicano la stessa persona.
      const proposte = { ...s.proposte, [a.chi]: a.posto };
      const accordo = chi.every((x) => proposte[x] === a.posto);
      const partita = accordo ? riduci(p, { tipo: "scegli", posto: a.posto }) : d.campo ? { ...p, [d.campo]: null } : p;
      return { ...s, partita, proposte, conferme: [] };
    }

    case "conferma": {
      const d = p && descrittoreNotte(p.fase);
      if (!p || !d) throw new ErroreLupus("nonTocca");
      const chi = titolari(p, d);
      if (!chi.includes(a.chi)) throw new ErroreLupus("nonTocca");
      if (d.sceglie(p) && sceltaNotte(p, d) === null) throw new ErroreLupus(chi.length > 1 ? "nessunAccordo" : "sceltaMancante");
      const conferme = s.conferme.includes(a.chi) ? s.conferme : [...s.conferme, a.chi];
      if (!chi.every((x) => conferme.includes(x))) return { ...s, conferme };
      return chiudiFaseNotte(s, p, d);
    }

    case "vota": {
      const turno = p && turnoDiVoto(p, s.inGioco);
      if (!p || !turno) throw new ErroreLupus("nonSiVota");
      if (!turno.votanti.includes(a.chi)) throw new ErroreLupus("nonVoti");
      if (a.chi === a.posto || !turno.candidati.includes(a.posto)) throw new ErroreLupus("votoNonValido");
      const voti = { ...s.voti, [a.chi]: a.posto };
      const dopo = { ...s, voti };
      return turno.votanti.every((x) => x in voti) ? chiudiVoto(dopo, p) : dopo;
    }

    case "avanti": {
      if (!p) throw new ErroreLupus("nonSiAvanza");
      if (p.fase === "discussione" || p.fase === "arringhe") {
        const dopo = normalizza(s, riduci(p, { tipo: "avanti" }));
        return p.fase === "discussione" ? { ...dopo, ultimoVoto: null } : dopo;
      }
      if (p.fase === "esito") return { ...normalizza(s, riduci(p, { tipo: "dopoVoto" })), ultimoVoto: null };
      throw new ErroreLupus("nonSiAvanza");
    }

    case "nuova":
      if (!p || p.fase !== "fine") throw new ErroreLupus("nonFinita");
      return { ...s, partita: null, inGioco: [], pronti: [], conferme: [], proposte: {}, voti: {}, ultimoVoto: null, diario: {} };
  }
}

/** Posti che il gioco aspetta (per «sollecita»): chi non ha visto la carta, chi deve votare. */
export function mancanti(s: StatoOnline): number[] {
  const p = s.partita;
  if (!p) return [];
  if (p.fase === "carte") return s.inGioco.filter((x) => !s.pronti.includes(x));
  // Di notte nessun sollecito: la vibrazione e il suono sul telefono di chi è sveglio direbbero a tutti il suo ruolo.
  if (descrittoreNotte(p.fase)) return [];
  const turno = turnoDiVoto(p, s.inGioco);
  return turno ? turno.votanti.filter((x) => !(x in s.voti)) : [];
}

export type FaseVista = "sala" | "carte" | "notte" | "giorno" | "voto" | "arringhe" | "voto2" | "esito" | "fine";

/** La mia azione di notte, solo se il mio ruolo è sveglio adesso. */
export interface AzioneNotte {
  fase: FaseNotte;
  /** Se questa notte si sceglie qualcuno (la prima notte i lupi si riconoscono soltanto). */
  sceglie: boolean;
  unaSolaScelta: boolean;
  candidati: number[];
  /** La mia scelta (per i lupi la mia proposta). */
  mia: number | null;
  /** La scelta che vale (per i lupi solo se sono tutti d'accordo). */
  scelta: number | null;
  /** Lupi: la proposta di ogni compagno sveglio. */
  proposte: Record<number, number>;
  /** Chi è sveglio con me (lupi, massoni). */
  svegli: number[];
  /** Quel che scopro (veggente, medium, mitomane, massoni). */
  risultato: { posto: number | null; esito: EsitoDiario } | null;
  /** Massoni: tutti i massoni della partita. */
  massoni: number[];
  confermato: boolean;
  /** Quanti dei miei compagni hanno confermato (me compreso). */
  confermati: number;
}

export interface Vista {
  fase: FaseVista;
  io: number | null;
  host: boolean;
  config: ConfigOnline;
  /** Le carte in gioco (in sala: con chi è entrato finora). */
  composizione: { ruolo: Ruolo; quanti: number }[];
  gufoLetale: boolean;
  nomi: {
    posto: number;
    nome: string;
    occupato: boolean;
    inGioco: boolean;
    vivo: boolean;
    /** Il ruolo, solo se si può sapere: a fine partita, oppure di un morto quando la partita svela i ruoli. */
    ruolo: Ruolo | null;
    collegato: boolean;
    organizzatore: boolean;
  }[];
  /** La mia carta: il ruolo di adesso, quello ricevuto e i compagni che conosco (lupi tra loro, massoni tra loro). */
  carta: { ruolo: Ruolo; iniziale: Ruolo; compagni: number[] } | null;
  /** Fase delle carte: quanti l'hanno vista e se io l'ho vista. */
  pronti: { quanti: number; io: boolean };
  notte: number;
  azione: AzioneNotte | null;
  /** Chi è morto nell'ultima notte (pubblico dall'alba). */
  mortiNotte: number[];
  indiziati: number[] | null;
  /** Il gufato, se è tra gli indiziati perché l'ha indicato il gufo (non letale). */
  gufato: number | null;
  voto: {
    turno: 1 | 2;
    candidati: number[];
    possoVotare: boolean;
    mioVoto: number | null;
    hannoVotato: number;
    totale: number;
    /** Solo per l'organizzatore: chi non ha ancora votato. */
    mancanti: number[] | null;
  } | null;
  ultimoVoto: { turno: 1 | 2; conteggi: Record<number, number> } | null;
  eliminato: number | null;
  /** Dopo il linciaggio: se scende la notte o la partita è finita (si saprebbe comunque al passo dopo). */
  prossima: "notte" | "fine" | null;
  /** Chi ha il «Benvenuto!» (decide i pareggi); null = il primo dell'elenco. */
  benvenuto: number | null;
  vincitore: Fazione | null;
  vincitori: number[];
  /** Il mio diario delle notti passate. */
  diario: VoceDiario[];
}

function faseVista(p: Stato | null): FaseVista {
  if (!p) return "sala";
  if (descrittoreNotte(p.fase)) return "notte";
  if (p.fase === "alba" || p.fase === "discussione") return "giorno";
  return p.fase as FaseVista;
}

/**
 * I compagni che conosco: chi era sveglio con me in una notte passata (lupi, massoni, anche il mitomane
 * diventato lupo dalla notte dopo) e chi è sveglio con me adesso. Mai prima di essersi svegliati insieme.
 */
function compagni(s: StatoOnline, p: Stato, io: number): number[] {
  const visti = new Set<number>();
  for (const v of s.diario[io] ?? []) for (const x of v.con) visti.add(x);
  const d = descrittoreNotte(p.fase);
  if (d && titolari(p, d).includes(io)) for (const x of titolari(p, d)) if (x !== io) visti.add(x);
  return p.giocatori.map((g) => g.posto).filter((x) => visti.has(x));
}

function azioneNotte(s: StatoOnline, p: Stato, io: number | null): AzioneNotte | null {
  const d = descrittoreNotte(p.fase);
  if (!d || io === null) return null;
  const svegli = titolari(p, d);
  if (!svegli.includes(io)) return null;
  const sceglie = d.sceglie(p);
  const scelta = sceltaNotte(p, d) ?? null;
  const e = esitoNotte(p, d);
  const conRisultato = d.fase === "veggente" || d.fase === "medium" || d.fase === "mitomane" || d.fase === "massoni";
  const proposte: Record<number, number> = {};
  if (svegli.length > 1) for (const x of svegli) if (s.proposte[x] !== undefined) proposte[x] = s.proposte[x] as number;
  return {
    fase: d.fase,
    sceglie,
    unaSolaScelta: d.unaSolaScelta,
    candidati: sceglie ? candidatiNotte(p) : [],
    mia: svegli.length > 1 ? (s.proposte[io] ?? null) : scelta,
    scelta,
    proposte,
    svegli: svegli.filter((x) => x !== io),
    risultato: conRisultato && e.esito !== null ? { posto: e.posto, esito: e.esito } : null,
    massoni: d.fase === "massoni" ? massoni(p) : [],
    confermato: s.conferme.includes(io),
    confermati: s.conferme.filter((x) => svegli.includes(x)).length,
  };
}

/** Cosa può vedere il telefono di `posto`: mai il ruolo, la scelta notturna o il diario di un altro. */
export function vistaPer(s: StatoOnline, posto: number | null, host: boolean): Vista {
  const p = s.partita;
  const fase = faseVista(p);
  const io = posto !== null && s.inGioco.includes(posto) ? posto : null;
  const n = p ? p.giocatori.length : s.occupati.length;
  const speciali = p
    ? SPECIALI.map((x) => x.ruolo).filter((r) => Object.values(p.ruoliIniziali).includes(r))
    : specialiPer(Math.max(n, MIN_GIOCATORI), s.config.speciali);
  const finita = p?.fase === "fine";
  const turno = p ? turnoDiVoto(p, s.inGioco) : null;
  const indiziati = p && (p.fase === "arringhe" || p.fase === "voto2") ? p.indiziati : null;
  const gufato =
    p && indiziati && p.gufato !== null && indiziati.includes(p.gufato) && !gufoLetale(p) && haRuoloVivo(p, "gufo") ? p.gufato : null;
  return {
    fase,
    io: posto,
    host,
    config: s.config,
    composizione: composizioneDi(Math.max(n, MIN_GIOCATORI), speciali),
    gufoLetale: p ? gufoLetale(p) : false,
    nomi: s.nomi.map((nome, i) => {
      const x = i + 1;
      const inGioco = s.inGioco.includes(x);
      const vivo = !p || !inGioco || p.vivi.includes(x);
      const svelato = p && inGioco && (finita || (!vivo && p.svelaRuoli));
      return {
        posto: x,
        nome,
        occupato: s.occupati.includes(x),
        inGioco,
        vivo,
        ruolo: svelato ? (p.ruoli[x] ?? null) : null,
        collegato: false,
        organizzatore: false,
      };
    }),
    carta: p && io !== null ? { ruolo: p.ruoli[io] ?? "contadino", iniziale: p.ruoliIniziali[io] ?? "contadino", compagni: compagni(s, p, io) } : null,
    pronti: { quanti: s.pronti.length, io: io !== null && s.pronti.includes(io) },
    notte: p?.notte ?? 0,
    azione: p ? azioneNotte(s, p, io) : null,
    mortiNotte: p && fase !== "notte" ? p.mortiNotte : [],
    indiziati,
    gufato,
    voto:
      p && turno
        ? {
            turno: p.fase === "voto" ? 1 : 2,
            candidati: turno.candidati,
            possoVotare: io !== null && turno.votanti.includes(io),
            mioVoto: io !== null ? (s.voti[io] ?? null) : null,
            hannoVotato: Object.keys(s.voti).length,
            totale: turno.votanti.length,
            mancanti: host ? turno.votanti.filter((x) => !(x in s.voti)) : null,
          }
        : null,
    ultimoVoto: s.ultimoVoto,
    eliminato: p && (p.fase === "esito" || p.fase === "fine") ? p.eliminato : null,
    prossima: p?.fase === "esito" ? (p.vincitore ? "fine" : "notte") : null,
    benvenuto: p?.benvenuto ?? null,
    vincitore: finita ? p.vincitore : null,
    vincitori: finita ? postiVincitori(p) : [],
    diario: io !== null ? (s.diario[io] ?? []) : [],
  };
}

/** La fazione di un ruolo, per la UI (da che parte sto). */
export { fazione };

export const lupusOnline: GiocoOnline<StatoOnline, AzioneOnline, Vista> = {
  id: "lupus",
  nuovoStato,
  applica,
  momento: (s) => (!s.partita ? "sala" : s.partita.fase === "fine" ? "fine" : "inCorso"),
  inGioco: (s) => (s.partita ? s.inGioco : []),
  mancanti,

  traduci(_s, ctx, a) {
    const mio = ctx.posto;
    const soloHost = () => {
      if (!ctx.host) throw new ErroreLupus("soloHost");
    };
    // Ogni azione di gioco vale per il posto del telefono che la chiede: un campo «chi» dalla rete si ignora.
    const io = () => {
      if (mio === null) throw new ErroreLupus("scegliPrimaNome");
      return mio;
    };
    switch (a.tipo) {
      case "avvia":
        soloHost();
        return { tipo: "avvia", seme: ctx.seme() };
      case "avanti":
        soloHost();
        return { tipo: "avanti" };
      case "nuova":
        soloHost();
        return { tipo: "nuova" };
      case "pronto":
        return { tipo: "pronto", chi: io() };
      case "scegli":
        return { tipo: "scegli", chi: io(), posto: Number(a.posto) };
      case "conferma":
        return { tipo: "conferma", chi: io() };
      case "vota":
        return { tipo: "vota", chi: io(), posto: Number(a.posto) };
      default:
        throw new ErroreLupus("azioneNonValida");
    }
  },

  vistaPer(s, posto, host, presenze) {
    const v = vistaPer(s, posto, host);
    return {
      ...v,
      nomi: v.nomi.map((x) => ({ ...x, collegato: presenze.collegati.has(x.posto), organizzatore: x.posto === presenze.organizzatore })),
    };
  },
};
