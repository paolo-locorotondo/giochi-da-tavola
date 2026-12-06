/** I tre livelli dei bot, uguali in tutti i giochi. Cosa cambia da un livello all'altro lo decide ogni gioco. */
export type Livello = "facile" | "medio" | "difficile";
export const LIVELLI: readonly Livello[] = ["facile", "medio", "difficile"];

export const eLivello = (x: unknown): x is Livello => LIVELLI.includes(x as Livello);
