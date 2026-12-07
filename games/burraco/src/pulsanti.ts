/**
 * La guida ai pulsanti della partita (regolamento). Sul telefono alcuni pulsanti mostrano solo l'icona: ogni voce dice
 * l'icona, il nome del pulsante e cosa fa. L'ordine delle icone è quello delle righe di `pulsanti` nei locales
 * (lo controlla un test).
 */
export const ICONE_PULSANTI = ["cala", "scarta", "chiudi", "ordina", "registro", "menu"] as const;
export type IconaPulsante = (typeof ICONE_PULSANTI)[number];

export interface VocePulsante {
  nome: string;
  testo: string;
  icona: IconaPulsante;
}

/** Le righe dei locales sono «Nome: cosa fa»; l'icona viene dalla posizione. Pura. */
export function vociPulsanti(righe: readonly string[]): VocePulsante[] {
  return righe.map((riga, i) => {
    const [nome, ...resto] = riga.split(": ");
    return { nome: nome!, testo: resto.join(": "), icona: ICONE_PULSANTI[i] ?? "menu" };
  });
}
