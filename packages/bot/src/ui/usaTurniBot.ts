import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { RichiestaOnline } from "@gdt/engine";
import type { Velocita } from "../velocita";

/** Le funzioni del gioco locale che servono qui (quelle di `creaGiocoLocale`, eventualmente ridefinite dal gioco). */
export interface MotoreBot<P> {
  botDiTurno(p: P): number | null;
  pausaBot(p: P, velocita: Velocita): number;
  muoviBot(p: P): P;
  agisci(p: P, richiesta: RichiestaOnline, seme: () => number): P;
}

/** Un numero casuale a 32 bit, per il seme di ogni mano. */
export const caso = (): number => Math.floor(Math.random() * 2 ** 32);

/** Quanto resta visibile un errore di una mia mossa. */
export const DURATA_ERRORE_MS = 4000;

const messaggio = (e: unknown) => (e instanceof Error ? e.message : "sconosciuto");

/**
 * La partita in corso contro i bot: quando tocca a un bot, dopo la pausa della velocità fa la sua mossa (e poi,
 * se serve, il successivo). Se la mossa di un bot non riesce lo stato non cambia: l'errore si mostra in
 * `erroreBot` e il bot riprova dopo la stessa pausa (senza, resterebbe fermo per sempre).
 *
 * `azione` esegue una mia richiesta; se non è permessa il codice d'errore resta in `errore` per qualche secondo.
 * `corrente` è sempre l'ultima partita: le mosse dei bot e le mie non si sovrappongono (serve anche agli
 * effetti propri del gioco, come il taglio dei bot di Ultima!).
 */
export function usaTurniBot<P extends { stato: unknown }>(
  partita: P,
  onPartita: (p: P) => void,
  velocita: Velocita,
  motore: MotoreBot<P>,
): { corrente: MutableRefObject<P>; errore: string | null; erroreBot: string | null; azione: (a: Record<string, unknown>) => void } {
  const [errore, setErrore] = useState<string | null>(null);
  const [erroreBot, setErroreBot] = useState<string | null>(null);
  /** Cresce a ogni tentativo fallito di un bot: fa ripartire l'effetto anche se lo stato non è cambiato. */
  const [tentativo, setTentativo] = useState(0);
  const corrente = useRef(partita);
  corrente.current = partita;

  useEffect(() => {
    if (motore.botDiTurno(partita) === null) return;
    const id = setTimeout(() => {
      try {
        onPartita(motore.muoviBot(corrente.current));
        setErroreBot(null);
      } catch (e) {
        console.error("Mossa del bot non riuscita:", e);
        setErroreBot(messaggio(e));
        setTentativo((n) => n + 1);
      }
    }, motore.pausaBot(partita, velocita));
    return () => clearTimeout(id);
    // Si riparte a ogni cambio di stato (nuova mossa), di velocità o dopo un tentativo fallito.
  }, [partita.stato, velocita, tentativo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Gli errori transitori spariscono dopo qualche secondo.
  useEffect(() => {
    if (!errore) return;
    const id = setTimeout(() => setErrore(null), DURATA_ERRORE_MS);
    return () => clearTimeout(id);
  }, [errore]);

  const azione = (a: Record<string, unknown>) => {
    try {
      onPartita(motore.agisci(corrente.current, a as RichiestaOnline, caso));
      setErrore(null);
    } catch (e) {
      setErrore(messaggio(e));
    }
  };

  return { corrente, errore, erroreBot, azione };
}
