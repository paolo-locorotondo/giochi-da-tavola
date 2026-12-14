import type { Fase, Partita, Turno } from "./logica";

/** Versione del formato salvato in localStorage. 1 = senza campo `versione` (turni per squadra, niente membri). */
export const VERSIONE_SALVATAGGIO = 2;

export const TURNO_VUOTO: Turno = { corrette: [], saltate: [], errori: [] };

export interface Salvata {
  versione: typeof VERSIONE_SALVATAGGIO;
  partita: Partita | null;
  fase: Fase;
  turno: Turno;
  /** Istante assoluto (Date.now() + durata) in cui finisce il turno in corso; null fuori dalla fase "gioco". */
  fineTurno: number | null;
}

export const NESSUNA_PARTITA: Salvata = { versione: VERSIONE_SALVATAGGIO, partita: null, fase: "pronti", turno: TURNO_VUOTO, fineTurno: null };

/** Partita nel formato 1: i turni per squadra al posto dei giri, nessun membro, storico senza chi ha descritto. */
interface PartitaV1 extends Omit<Partita, "membri" | "giri" | "storico"> {
  turniPerSquadra: number;
  storico: { squadra: 0 | 1; turno: Turno }[];
}

/**
 * Porta una partita salvata al formato attuale. Dal formato 1: le squadre diventano due giocatori «virtuali»
 * (nessun membro) e i giri sono i vecchi turni per squadra, quindi le mani totali e chi tocca restano uguali. Pura.
 */
export function migraPartita(p: Partita | PartitaV1): Partita {
  if ("membri" in p && Array.isArray(p.membri) && typeof (p as Partita).giri === "number") return p as Partita;
  const vecchia = p as PartitaV1;
  const { turniPerSquadra, ...resto } = vecchia;
  return {
    ...resto,
    membri: [[], []],
    giri: turniPerSquadra,
    storico: vecchia.storico.map((x) => ({ ...x, descrittore: null })),
  };
}

/**
 * Legge il testo salvato (o null) e restituisce lo stato da cui ripartire, migrando i formati vecchi.
 * Un turno a metà continua con il tempo rimasto (il refresh non ridà tempo); un salvataggio senza istante di fine
 * non si può riprendere con il tempo giusto e il turno riparte da «pronti». Testo rotto o assente: nessuna partita. Pura.
 */
export function leggiSalvataggio(raw: string | null): Salvata {
  if (!raw) return NESSUNA_PARTITA;
  try {
    const s = JSON.parse(raw) as Omit<Salvata, "versione" | "partita"> & { versione?: number; partita: Partita | PartitaV1 | null };
    if (!s.partita || !Array.isArray(s.partita.mazzo) || !s.turno) return NESSUNA_PARTITA;
    if (typeof s.versione === "number" && s.versione > VERSIONE_SALVATAGGIO) return NESSUNA_PARTITA;
    const partita = migraPartita(s.partita);
    if (s.fase === "gioco" && typeof s.fineTurno !== "number") {
      return { versione: VERSIONE_SALVATAGGIO, partita, fase: "pronti", turno: TURNO_VUOTO, fineTurno: null };
    }
    return { versione: VERSIONE_SALVATAGGIO, partita, fase: s.fase, turno: s.turno, fineTurno: s.fase === "gioco" ? s.fineTurno : null };
  } catch {
    return NESSUNA_PARTITA;
  }
}
