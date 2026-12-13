import type { Rng } from "./rng";

/**
 * Carte (o parole) già uscite, per non ripeterle tra una partita e l'altra.
 *
 * Funziona a giri: finché restano carte mai uscite si pesca solo tra quelle; quando sono uscite tutte,
 * il giro ricomincia. Le carte uscite sono identificate da una stringa (la parola) e tenute nell'ordine
 * in cui sono uscite, dalla più vecchia.
 *
 * Dove si tiene la memoria lo decide chi la usa: online nello stato della stanza (vale per tutte le
 * partite fatte nella stessa stanza), a un telefono solo nel telefono (`@gdt/preferenze`). Puro.
 */

/** Il mazzo della partita: prima le carte mai uscite (mescolate), poi quelle già uscite dalla più vecchia. */
export function mazzoSenzaRipetere<T>(elenco: readonly T[], idDi: (c: T) => string, uscite: readonly string[], rng: Rng): T[] {
  const gia = new Set(uscite);
  const nuove = rng.mescola(elenco.filter((c) => !gia.has(idDi(c))));
  const perId = new Map(elenco.map((c) => [idDi(c), c] as const));
  const vecchie = uscite.map((id) => perId.get(id)).filter((c): c is T => c !== undefined);
  return [...nuove, ...vecchie];
}

/**
 * Aggiunge alle uscite quelle appena giocate. Se così sono uscite tutte le `totale` carte, il giro
 * ricomincia e restano solo le ultime giocate (così non tornano subito nella partita dopo).
 */
export function aggiungiUscite(uscite: readonly string[], nuove: readonly string[], totale: number): string[] {
  const nuoveSet = new Set(nuove);
  const unite = [...uscite.filter((id) => !nuoveSet.has(id)), ...nuoveSet];
  return unite.length >= totale ? [...nuoveSet] : unite;
}
