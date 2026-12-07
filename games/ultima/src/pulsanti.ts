/**
 * La guida ai pulsanti della partita (regolamento). Sul telefono alcuni pulsanti mostrano solo l'icona:
 * ogni voce dice l'icona, il nome del pulsante e cosa fa. L'ordine delle icone è quello delle righe di `pulsanti`
 * nei locales: aggiungendo una riga va aggiunta anche qui la sua icona (lo controlla un test).
 */
export const ICONE_PULSANTI = ["passa", "ultima", "beccato", "piuCarte", "taglia", "registro", "menu"] as const;
export type IconaPulsante = (typeof ICONE_PULSANTI)[number];

export interface VocePulsante {
  /** Il nome visibile: «Freccia in avanti (Passa)». */
  nome: string;
  /** Cosa fa il pulsante. */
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
