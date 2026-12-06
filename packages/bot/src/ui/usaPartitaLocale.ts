import { useEffect, useState } from "react";
import { cancellaPartita, leggiPartita, scriviPartita } from "@gdt/preferenze";
import type { PartitaLocale, Salvataggio } from "../locale";
import { VELOCITA_PREDEFINITA, type Velocita } from "../velocita";

interface Opzioni<S> {
  /** Id del gioco: dà la chiave del salvataggio (`gdt.<gioco>.partitaInCorso`). */
  gioco: string;
  /** Versione dello schema della partita salvata (alzarla scarta i salvataggi vecchi). */
  versione: number;
  eSalvataggio(dati: unknown): dati is Salvataggio<S>;
  /** Cosa fare dello stato ripreso dopo un refresh (per esempio chiudere una finestra a tempo). */
  riprendi(p: PartitaLocale<S>): PartitaLocale<S>;
  /** Velocità da usare se non c'è una partita da riprendere (per esempio l'ultima scelta). */
  velocitaIniziale?: Velocita;
}

/**
 * Partita contro i bot e velocità, sopravvivono al refresh: dopo un refresh si torna alla partita in corso
 * (stato, turno, mani dei bot, velocità), senza domande. Si salva solo mentre la partita è in corso: a partita
 * finita (fase «fine») o con «Esci dalla partita» (`setPartita(null)`) il salvataggio si cancella.
 */
export function usaPartitaLocale<S extends { fase: string }>({ gioco, versione, eSalvataggio, riprendi, velocitaIniziale }: Opzioni<S>) {
  const [ripresa] = useState(() => leggiPartita(gioco, versione, eSalvataggio));
  const [partita, setPartita] = useState<PartitaLocale<S> | null>(() => (ripresa ? riprendi(ripresa.partita) : null));
  const [velocita, setVelocita] = useState<Velocita>(() => ripresa?.velocita ?? velocitaIniziale ?? VELOCITA_PREDEFINITA);

  useEffect(() => {
    if (partita && partita.stato.fase !== "fine") scriviPartita(gioco, versione, { partita, velocita } satisfies Salvataggio<S>);
    else cancellaPartita(gioco);
  }, [gioco, versione, partita, velocita]);

  return { partita, setPartita, velocita, setVelocita };
}
