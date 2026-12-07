import { useEffect, useRef, useState, type ReactNode } from "react";
import { usaT } from "@gdt/i18n";
import { segnalaSchermoIntero } from "@gdt/preferenze";
import { dizionari } from "../locales";
import "./tavolo.css";

export interface PropsSchermataCarte {
  /** Testata: nome del gioco, punteggio in una riga, `MenuPartita`. Sta sempre in cima. */
  testata?: ReactNode;
  /** Il tavolo: posti e zone. È la parte che cede altezza (si restringe, non scorre). */
  tavolo: ReactNode;
  /** Avviso dell'azione in corso (una sola riga o banda: mai più di uno alla volta). */
  avviso?: ReactNode;
  /** La mano del giocatore: non scorre mai. */
  mano?: ReactNode;
  /** Barra delle azioni, sotto la mano. */
  azioni?: ReactNode;
  /** Fogli (`FoglioCarte`) che si sovrappongono alla schermata. */
  fogli?: ReactNode;
  /** Nome accessibile della schermata (base: «Tavolo»). */
  etichetta?: string;
  /** Classe in più sulla schermata (il gioco ci aggancia i suoi stili). */
  className?: string;
}

/** Sotto questa altezza il tavolo non si legge più: la pagina torna a scorrere invece di tagliare qualcosa. */
const ALTEZZA_MINIMA_TAVOLO_REM = 7;

/**
 * Schermata di un gioco di carte a schermo intero: colonna alta quanto lo schermo visibile, con aree fisse dall'alto
 * (testata, tavolo, avviso, mano, azioni) e la pagina che non scorre. Dichiara all'app «schermo intero compatto»
 * (`segnalaSchermoIntero("compatta")`: la barra resta più bassa e il piè di pagina sparisce) e lo ritira allo smontaggio.
 *
 * Il tavolo prende lo spazio che resta. Se con il testo ingrandito non arriva all'altezza minima, la classe
 * `cg-schermata-scorri` rimette lo scorrimento della pagina: non si perde mai un'azione.
 */
export function SchermataCarte({ testata, tavolo, avviso, mano, azioni, fogli, etichetta, className }: PropsSchermataCarte) {
  const t = usaT(dizionari);
  const rifTavolo = useRef<HTMLDivElement>(null);
  const [scorri, setScorri] = useState(false);

  useEffect(() => {
    segnalaSchermoIntero("compatta");
    return () => segnalaSchermoIntero(false);
  }, []);

  useEffect(() => {
    const el = rifTavolo.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const misura = () => {
      const soglia = ALTEZZA_MINIMA_TAVOLO_REM * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
      setScorri(el.clientHeight < soglia);
    };
    misura();
    const osservatore = new ResizeObserver(misura);
    osservatore.observe(el);
    return () => osservatore.disconnect();
  }, []);

  return (
    <section className={`cg-schermata${scorri ? " cg-schermata-scorri" : ""}${className ? ` ${className}` : ""}`} aria-label={etichetta ?? t("schermataTavolo")}>
      {testata && <header className="cg-schermata-testata">{testata}</header>}
      <div ref={rifTavolo} className="cg-schermata-tavolo">
        {tavolo}
      </div>
      {avviso && <div className="cg-schermata-avviso">{avviso}</div>}
      {mano && <div className="cg-schermata-mano">{mano}</div>}
      {azioni && <div className="cg-schermata-azioni">{azioni}</div>}
      {fogli}
    </section>
  );
}
