import { useState } from "react";
import { usaT } from "@gdt/i18n";
import { dizionari } from "../locales";
import { VELOCITA_ELENCO, type Velocita } from "../velocita";
import "./bot.css";

/** La velocità dei bot durante la partita: tre pulsanti, quello scelto è premuto. */
export function SceltaVelocita({ valore, onCambia }: { valore: Velocita; onCambia: (v: Velocita) => void }) {
  const t = usaT(dizionari);
  return (
    <fieldset className="bot-velocita">
      <legend>{t("velocitaBot")}</legend>
      <div className="bot-segmento">
        {VELOCITA_ELENCO.map((x) => (
          <button key={x} type="button" className="btn" aria-pressed={x === valore} onClick={() => onCambia(x)}>
            {t(`velocita_${x}`)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** «Esci dalla partita» con la conferma (il punteggio si perde). */
export function EsciPartita({ onEsci }: { onEsci: () => void }) {
  const t = usaT(dizionari);
  const [conferma, setConferma] = useState(false);
  return (
    <section className="schermata allineata chiudi">
      {conferma ? (
        <>
          <p>{t("esciPartitaTesto")}</p>
          <button className="btn pericolo" onClick={onEsci}>
            {t("siEsci")}
          </button>
          <button className="btn" onClick={() => setConferma(false)}>
            {t("noContinua")}
          </button>
        </>
      ) : (
        <button className="btn pericolo-contorno" onClick={() => setConferma(true)}>
          {t("esciPartita")}
        </button>
      )}
    </section>
  );
}

/** Le voci della scelta della velocità nella schermata di creazione (per il componente di scelta del gioco). */
export function usaVociVelocita(): { valore: Velocita; titolo: string }[] {
  const t = usaT(dizionari);
  return VELOCITA_ELENCO.map((v) => ({ valore: v, titolo: t(`velocita_${v}`) }));
}
