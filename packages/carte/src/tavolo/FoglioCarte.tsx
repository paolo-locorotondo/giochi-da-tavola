import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { usaT } from "@gdt/i18n";
import { dizionari } from "../locales";
import "./tavolo.css";

export interface PropsFoglioCarte {
  /** Titolo del foglio (es. «Cosa è successo»). */
  titolo: string;
  /** Chiude il foglio (pulsante X, Esc, tocco sullo sfondo). */
  onChiudi: () => void;
  children: ReactNode;
}

const FOCALIZZABILI = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Foglio dal basso, sopra tutta la schermata: serve per ciò che non deve occupare spazio durante la partita (registro,
 * velocità dei bot, punteggi, elenchi). Altezza massima in `dvh`, scroll solo dentro il foglio. È un dialogo: `aria-modal`,
 * il fuoco entra nel foglio e resta lì (Tab cicla), Esc chiude e il fuoco torna a ciò che lo aveva aperto.
 * Per il dettaglio di un solo elemento sul tavolo resta `RiquadroDettaglio`.
 */
export function FoglioCarte({ titolo, onChiudi, children }: PropsFoglioCarte) {
  const t = usaT(dizionari);
  const rif = useRef<HTMLDivElement>(null);
  const chiudi = useRef(onChiudi);
  chiudi.current = onChiudi;

  useEffect(() => {
    const prima = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    rif.current?.focus();
    return () => {
      // Se chi lo aveva aperto non c'è più (es. un pulsante che sparisce) il fuoco resta dov'è.
      if (prima && prima.isConnected) prima.focus();
    };
  }, []);

  const tasto = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      chiudi.current();
      return;
    }
    if (e.key !== "Tab" || !rif.current) return;
    const dentro = [...rif.current.querySelectorAll<HTMLElement>(FOCALIZZABILI)].filter((x) => x.offsetParent !== null || x === document.activeElement);
    if (dentro.length === 0) {
      e.preventDefault();
      rif.current.focus();
      return;
    }
    const primo = dentro[0]!;
    const ultimo = dentro[dentro.length - 1]!;
    const attivo = document.activeElement;
    if (e.shiftKey && (attivo === primo || attivo === rif.current)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && attivo === ultimo) {
      e.preventDefault();
      primo.focus();
    }
  };

  return (
    <div className="cg-foglio-sfondo" onClick={(e) => e.target === e.currentTarget && onChiudi()}>
      <div ref={rif} className="cg-foglio" role="dialog" aria-modal="true" aria-label={titolo} tabIndex={-1} onKeyDown={tasto}>
        <div className="cg-foglio-testa">
          <h3 className="cg-foglio-titolo">{titolo}</h3>
          <button type="button" className="cg-dettaglio-chiudi" aria-label={t("dettaglioChiudi")} onClick={onChiudi}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <div className="cg-foglio-corpo">{children}</div>
      </div>
    </div>
  );
}
