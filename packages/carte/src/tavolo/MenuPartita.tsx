import { useCallback, useState, type ReactNode } from "react";
import { Ellipsis } from "lucide-react";
import { usaT } from "@gdt/i18n";
import { dizionari } from "../locales";
import { FoglioCarte } from "./FoglioCarte";
import "./tavolo.css";

export interface PropsMenuPartita {
  /** Nome accessibile del pulsante (base: «Menu della partita»). */
  etichetta?: string;
  /** Titolo del foglio che si apre (base: «Partita»). */
  titolo?: string;
  /** Icona del pulsante (base: «⋯»). */
  icona?: ReactNode;
  /** C'è una novità da vedere: il pulsante mostra un puntino, e l'annuncio lo dice ai lettori di schermo. */
  novita?: boolean;
  /** Chiamata quando il foglio si apre (es. per azzerare il puntino di novità). */
  onApri?: () => void;
  /** Il contenuto del foglio: lo scrive il gioco (velocità dei bot, regole, «Esci»…). Può essere una funzione per chiudere il foglio. */
  children: ReactNode | ((chiudi: () => void) => ReactNode);
}

/**
 * Pulsante in testata che apre un `FoglioCarte`. Uno per il menu («⋯»: velocità dei bot, regole, esci) e, volendo, uno per
 * il registro con il puntino di novità. Bersaglio da 44 px.
 */
export function MenuPartita({ etichetta, titolo, icona, novita = false, onApri, children }: PropsMenuPartita) {
  const t = usaT(dizionari);
  const [aperto, setAperto] = useState(false);
  const chiudi = useCallback(() => setAperto(false), []);
  const base = etichetta ?? t("menuEtichetta");
  const nome = novita ? `${base}, ${t("menuNovita")}` : base;
  return (
    <>
      <button type="button" className="cg-menu-btn" aria-haspopup="dialog" aria-expanded={aperto} aria-label={nome} onClick={() => {
          setAperto(true);
          onApri?.();
        }}>
        {icona ?? <Ellipsis size={22} strokeWidth={2} aria-hidden="true" />}
        {novita && <span className="cg-menu-puntino" aria-hidden="true" />}
      </button>
      {aperto && <FoglioCarte titolo={titolo ?? t("menuTitolo")} onChiudi={chiudi}>{typeof children === "function" ? children(chiudi) : children}</FoglioCarte>}
    </>
  );
}
