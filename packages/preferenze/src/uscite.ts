import { aggiungiUscite } from "@gdt/engine";

/**
 * Carte uscite nelle partite a un telefono solo, salvate nel telefono: è la «stanza» di chi gioca
 * su un telefono. Chiave `gdt.<gioco>.uscite`, un elenco per insieme di carte (es. lingua e categoria).
 * La logica dei giri è in `@gdt/engine` (`mazzoSenzaRipetere`, `aggiungiUscite`).
 * Se lo storage non c'è il gioco funziona lo stesso, solo senza memoria.
 */

const chiaveUscite = (gioco: string) => `gdt.${gioco}.uscite`;

function leggiTutte(gioco: string): Record<string, string[]> {
  try {
    const v = JSON.parse(localStorage.getItem(chiaveUscite(gioco)) ?? "{}") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

/** Le carte già uscite di un insieme, dalla più vecchia. */
export function leggiUscite(gioco: string, insieme: string): string[] {
  const v = leggiTutte(gioco)[insieme];
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

/** Segna come uscite le carte appena giocate (`totale` = quante carte ha l'insieme, per ricominciare il giro). */
export function ricordaUscite(gioco: string, insieme: string, nuove: readonly string[], totale: number): void {
  if (nuove.length === 0) return;
  try {
    const tutte = leggiTutte(gioco);
    tutte[insieme] = aggiungiUscite(leggiUscite(gioco, insieme), nuove, totale);
    localStorage.setItem(chiaveUscite(gioco), JSON.stringify(tutte));
  } catch {
    /* storage non disponibile: nessuna memoria */
  }
}
