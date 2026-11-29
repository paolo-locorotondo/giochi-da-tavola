import { useLayoutEffect, useState, type RefObject } from "react";

/**
 * Quante carte stanno in una riga del ventaglio, dalla larghezza vera del contenitore:
 * la prima carta intera e le altre con almeno la parte visibile minima (`min`) ciascuna.
 * `larghezza`, `carta` e `min` in pixel. Mai meno di 1. Pura: si prova a parte.
 */
export function carteCheStanno(larghezza: number, carta: number, min: number): number {
  if (!(larghezza > 0) || !(carta > 0) || !(min > 0)) return 1;
  if (larghezza <= carta) return 1;
  return Math.max(1, 1 + Math.floor((larghezza - carta) / min));
}

/** Legge in pixel una custom property di lunghezza (es. «4.5rem») calcolata su un elemento. */
function px(el: Element, nome: string, ripiego: number): number {
  const v = getComputedStyle(el).getPropertyValue(nome).trim();
  if (!v) return ripiego;
  const n = parseFloat(v);
  if (Number.isNaN(n)) return ripiego;
  if (v.endsWith("rem")) return n * parseFloat(getComputedStyle(document.documentElement).fontSize || "16");
  if (v.endsWith("em")) return n * parseFloat(getComputedStyle(el).fontSize || "16");
  return n;
}

/**
 * Carte per riga del ventaglio in base allo spazio: misura il contenitore (e le misure delle carte, che cambiano con le
 * container query) e lo rimisura quando cambia larghezza. Il massimo resta `massimo` (oltre, le righe si allungano
 * troppo). Senza misura (prima del disegno, o senza ResizeObserver) usa `massimo`.
 */
export function useCartePerRiga(rif: RefObject<HTMLElement>, massimo: number, presente = true): number {
  const [n, setN] = useState(massimo);
  useLayoutEffect(() => {
    const el = rif.current;
    // Il ventaglio non c'è (mano vuota, fra una smazzata e l'altra): si riparte dal massimo e si rimisura quando torna.
    if (!el || !presente) {
      setN(massimo);
      return;
    }
    const misura = () => {
      const stile = getComputedStyle(el);
      const larghezza = el.clientWidth - parseFloat(stile.paddingLeft || "0") - parseFloat(stile.paddingRight || "0");
      // Niente larghezza (nascosto, non ancora disegnato): la misura non vale, si tiene quella che c'è.
      if (!(larghezza > 0)) return;
      const riga = el.querySelector(".cg-riga") ?? el;
      const carta = px(riga, "--cg-v-w", 44);
      const min = px(riga, "--cg-v-min", 32);
      setN(Math.min(massimo, carteCheStanno(larghezza, carta, min)));
    };
    misura();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(misura);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rif, massimo, presente]);
  return n;
}
