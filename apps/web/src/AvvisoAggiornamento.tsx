import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { usaT } from "@gdt/i18n";
import { dizionari } from "./testi";
import { attivaVersioneNuova } from "./aggiornamento";

/** Ogni quanto l'app installata controlla se c'è una versione nuova (oltre che a ogni apertura). */
const CONTROLLO_MS = 60 * 60 * 1000;

/**
 * Avviso «È disponibile una nuova versione». Il service worker nuovo si scarica in background e resta in attesa
 * (`registerType: "prompt"`): solo toccando «Aggiorna» si attiva e la pagina si ricarica, quindi non si perde mai
 * una partita a metà senza volerlo. Con l'app installata non c'è il gesto di aggiornare la pagina: questo è
 * l'unico segnale. «Più tardi» lo nasconde fino alla prossima apertura.
 */
export function AvvisoAggiornamento() {
  const t = usaT(dizionari);
  /** «Aggiorna» toccato: la pagina sta per ricaricarsi (il pulsante si spegne per non toccarlo due volte). */
  const [inCorso, setInCorso] = useState(false);
  const {
    needRefresh: [nuova, setNuova],
  } = useRegisterSW({
    onRegisteredSW(_url, registrazione) {
      if (!registrazione) return;
      // Controlla di nuovo ogni ora, e quando l'app torna in primo piano dopo molto tempo.
      const controlla = () => void registrazione.update().catch(() => {});
      setInterval(controlla, CONTROLLO_MS);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") controlla();
      });
    },
  });

  // Il pulsante è il primo elemento raggiungibile col fuoco quando compare l'avviso (lettori di schermo: role=status).
  useEffect(() => {
    if (nuova) document.getElementById("avviso-aggiorna")?.focus({ preventScroll: true });
  }, [nuova]);

  if (!nuova) return null;
  return (
    <div className="avviso-aggiornamento" role="status" aria-live="polite" data-suono="no">
      <p>{t("aggiornamentoDisponibile", { versione: __APP_VERSION__ })}</p>
      <div className="avviso-aggiornamento-azioni">
        <button id="avviso-aggiorna" type="button" className="btn primario" disabled={inCorso} onClick={() => { setInCorso(true); void attivaVersioneNuova(); }}>
          <RefreshCw size={18} aria-hidden="true" /> {t("aggiorna")}
        </button>
        <button type="button" className="btn" onClick={() => setNuova(false)}>
          <X size={18} aria-hidden="true" /> {t("piuTardi")}
        </button>
      </div>
    </div>
  );
}
