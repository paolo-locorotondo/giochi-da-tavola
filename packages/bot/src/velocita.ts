/** Pausa tra una mossa dei bot e l'altra, in millisecondi. */
export const VELOCITA = { lenta: 2200, normale: 1300, veloce: 600 } as const;
export type Velocita = keyof typeof VELOCITA;
export const VELOCITA_PREDEFINITA: Velocita = "normale";
/** Le velocità in ordine, dalla più lenta. */
export const VELOCITA_ELENCO = Object.keys(VELOCITA) as Velocita[];

export const eVelocita = (x: unknown): x is Velocita => typeof x === "string" && Object.prototype.hasOwnProperty.call(VELOCITA, x);
