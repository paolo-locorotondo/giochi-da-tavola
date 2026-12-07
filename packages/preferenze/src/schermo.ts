/**
 * Un gioco che occupa tutto lo schermo lo dichiara con `segnalaSchermoIntero(modo)` all'inizio e `false` alla fine.
 * Gli altri giochi non devono fare nulla: la barra dell'app resta.
 *
 * - `true`: l'app nasconde la sua barra in alto, così non copre il gioco (es. una partita divisa a metà).
 * - `"compatta"`: la barra resta ma più bassa, il piè di pagina sparisce e la pagina è alta quanto lo schermo e non
 *   scorre (giochi di carte, `SchermataCarte` di `@gdt/carte/tavolo`).
 */
export const EVENTO_SCHERMO_INTERO = "gdt-schermo-intero";

export type ModoSchermoIntero = boolean | "compatta";

export function segnalaSchermoIntero(modo: ModoSchermoIntero): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ModoSchermoIntero>(EVENTO_SCHERMO_INTERO, { detail: modo }));
}

/** Per l'app: chiama `f` a ogni cambio. Restituisce la funzione per smettere di ascoltare. */
export function seguiSchermoIntero(f: (modo: ModoSchermoIntero) => void): () => void {
  const ascolta = (e: Event) => {
    const d = (e as CustomEvent<ModoSchermoIntero>).detail;
    f(d === "compatta" ? "compatta" : Boolean(d));
  };
  window.addEventListener(EVENTO_SCHERMO_INTERO, ascolta);
  return () => window.removeEventListener(EVENTO_SCHERMO_INTERO, ascolta);
}
