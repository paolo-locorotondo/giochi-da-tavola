import { useEffect, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";
import { usaT } from "@gdt/i18n";
import { dizionari } from "../locales";
import { LupusLocale } from "./LupusLocale";
import { LupusOnline } from "./online/LupusOnline";

type Modo = "scelta" | "locale" | "online";

/** Indirizzo `/lupus/CODICE`: il codice porta direttamente nella partita online. */
function codiceDaIndirizzo(): string | null {
  const parti = window.location.pathname.split("/");
  return parti[2] ? parti[2].toUpperCase() : null;
}

/** La modalità scelta sta nella cronologia: il tasto indietro torna a «Come giocate?». */
function modoDaCronologia(): Modo | null {
  return (window.history.state as { gdtModo?: Modo } | null)?.gdtModo ?? null;
}

/**
 * Lupus in fabula: un telefono che fa da narratore e passa di mano (`LupusLocale`, anche offline) oppure
 * ognuno col suo telefono (`LupusOnline`, il server fa da narratore).
 */
export function LupusApp() {
  const t = usaT(dizionari);
  const [codice] = useState(codiceDaIndirizzo);
  const [modo, setModo] = useState<Modo>(() => modoDaCronologia() ?? (codice ? "online" : "scelta"));

  useEffect(() => {
    const aggiorna = () => setModo(modoDaCronologia() ?? (codiceDaIndirizzo() ? "online" : "scelta"));
    window.addEventListener("popstate", aggiorna);
    return () => window.removeEventListener("popstate", aggiorna);
  }, []);

  const scegli = (m: "locale" | "online") => {
    window.history.pushState({ gdtModo: m }, "", window.location.pathname);
    setModo(m);
  };

  const passaALocale = () => {
    window.history.replaceState({ gdtModo: "locale" }, "", "/lupus");
    setModo("locale");
  };

  if (modo === "locale") return <LupusLocale />;
  if (modo === "online") return <LupusOnline codiceIniziale={codice} onLocale={passaALocale} />;

  return (
    <section className="schermata scelta-modo">
      <h2>{t("comeGiocate")}</h2>
      <button type="button" className="modo" onClick={() => scegli("locale")}>
        <span className="modo-icona modo-icona--locale">
          <WifiOff size={28} aria-hidden="true" />
        </span>
        <span className="modo-testo">
          <span className="modo-nome">{t("unTelefono")}</span>
          <span className="modo-desc">{t("unTelefonoDesc")}</span>
        </span>
      </button>
      <button type="button" className="modo" onClick={() => scegli("online")}>
        <span className="modo-icona modo-icona--online">
          <Wifi size={28} aria-hidden="true" />
        </span>
        <span className="modo-testo">
          <span className="modo-nome">{t("ognunoIlSuo")}</span>
          <span className="modo-desc">{t("ognunoIlSuoDesc")}</span>
        </span>
      </button>
    </section>
  );
}
