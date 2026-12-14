import { MAX_CARATTERI_NOME, limitaTesto } from "@gdt/engine";
import type { Membri } from "./logica";

/** Nomi delle squadre: vuoti o solo spazi diventano il nome predefinito (di norma «Squadra 1» / «Squadra 2», nella lingua scelta). */
export function nomiSquadre(
  a: string,
  b: string,
  predefiniti: readonly [string, string] = ["Squadra 1", "Squadra 2"],
): [string, string] {
  const pulito = (v: string, predefinito: string) => limitaTesto(v.trim(), MAX_CARATTERI_NOME) || predefinito;
  return [pulito(a, predefiniti[0]), pulito(b, predefiniti[1])];
}

/** Al massimo questi membri per squadra. */
export const MAX_MEMBRI = 10;

/** Perché i membri scritti non vanno bene; la UI li traduce. */
export type ErroreMembri =
  /** Ci sono membri in una squadra sola: o si scrivono per entrambe o per nessuna. `squadra` è quella che ne è senza. */
  | { codice: "unaSolaSquadra"; squadra: 0 | 1 }
  /** Più di `MAX_MEMBRI` membri in una squadra. */
  | { codice: "troppiMembri"; squadra: 0 | 1 }
  /** Lo stesso nome due volte (anche tra le due squadre, senza badare alle maiuscole). `squadra` è dove compare il secondo. */
  | { codice: "doppione"; squadra: 0 | 1; nome: string };

export type EsitoMembri = { ok: true; membri: Membri } | { ok: false; errore: ErroreMembri };

/**
 * Membri delle due squadre dai testi «uno per riga»: righe vuote ignorate, nomi accorciati a `MAX_CARATTERI_NOME`.
 * Nessun membro in entrambe va bene (si gioca per squadre); in una sola squadra no; i doppioni non sono ammessi.
 */
export function validaMembri(testoA: string, testoB: string): EsitoMembri {
  const righe = (t: string) =>
    t
      .split("\n")
      .map((r) => limitaTesto(r.trim(), MAX_CARATTERI_NOME))
      .filter((r) => r.length > 0);
  const membri: Membri = [righe(testoA), righe(testoB)];
  if ((membri[0].length === 0) !== (membri[1].length === 0)) {
    return { ok: false, errore: { codice: "unaSolaSquadra", squadra: membri[0].length === 0 ? 0 : 1 } };
  }
  for (const s of [0, 1] as const) {
    if (membri[s].length > MAX_MEMBRI) return { ok: false, errore: { codice: "troppiMembri", squadra: s } };
  }
  const visti = new Set<string>();
  for (const s of [0, 1] as const) {
    for (const nome of membri[s]) {
      const chiave = nome.toLocaleLowerCase("it-IT");
      if (visti.has(chiave)) return { ok: false, errore: { codice: "doppione", squadra: s, nome } };
      visti.add(chiave);
    }
  }
  return { ok: true, membri };
}
