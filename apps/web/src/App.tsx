import { useEffect, useState, type MouseEvent, type ReactElement } from "react";
import { applicaOrdine, leggiOrdine, scriviOrdine, seguiSchermoIntero, spostaVoce, type ModoSchermoIntero } from "@gdt/preferenze";
import { BurracoApp, manifest as burraco } from "@gdt/burraco";
import { DadiApp, manifest as dadi } from "@gdt/dadi";
import { DuelloLampoApp, manifest as duelloLampo } from "@gdt/duello-lampo";
import { ImpostoreApp, manifest as impostore } from "@gdt/impostore";
import { LupusApp, manifest as lupus } from "@gdt/lupus";
import { TabuApp, manifest as tabu } from "@gdt/tabu";
import { TrisApp, manifest as tris } from "@gdt/tic-tac-toe";
import { UltimaApp, manifest as ultima } from "@gdt/ultima";
import { ScopaApp, manifest as scopa } from "@gdt/scopa";

import { applicaLingua, usaLingua, usaT, type Lingua, type TestiGioco } from "@gdt/i18n";

import { Icona, type NomeIcona } from "./Icona";
import { dizionari } from "./testi";
import { Impostazioni, PulsanteRegolamento, type GiocoConRegole } from "./Impostazioni";
import { AvvisoAggiornamento } from "./AvvisoAggiornamento";

/** Ogni gioco dà l'identità (`id`) e una funzione che ne restituisce i testi nella lingua scelta. */
interface ManifestGioco {
  id: string;
  /** true = c'è anche la modalità online; tutti i giochi funzionano offline. */
  online?: boolean;
  /** true = si gioca solo online (niente badge «offline»). */
  soloOnline?: boolean;
  /** true = versione in prova: bordo rosso nell'elenco e avviso all'apertura. */
  beta?: boolean;
  testi: (lingua: Lingua) => TestiGioco;
}

interface VoceGioco extends ManifestGioco {
  Componente: () => ReactElement;
}

const giochi: VoceGioco[] = [
  { ...impostore, Componente: ImpostoreApp },
  { ...lupus, Componente: LupusApp },
  { ...tabu, Componente: TabuApp },
  { ...dadi, Componente: DadiApp },
  { ...tris, Componente: TrisApp },
  { ...ultima, Componente: UltimaApp },
  { ...scopa, Componente: ScopaApp },
  { ...burraco, Componente: BurracoApp },
  { ...duelloLampo, Componente: DuelloLampoApp },
];

/** Il gioco indicato dall'indirizzo: `/impostore`, `/impostore/ABC123`, ... */
function giocoDaPercorso(percorso: string): VoceGioco | undefined {
  const id = percorso.split("/")[1];
  return giochi.find((g) => g.id === id);
}

/** Il gioco con i testi nella lingua corrente, come lo vogliono le schede (regolamento, impostazioni). */
function conTesti(g: VoceGioco, lingua: Lingua): GiocoConRegole {
  return { id: g.id, online: g.online === true, soloOnline: g.soloOnline === true, beta: g.beta === true || betaForzata(g.id), ...g.testi(lingua) };
}

/**
 * Solo in sviluppo (e nei test e2e): `localStorage["gdt-beta-prova"]` = lista di id che si comportano da giochi in beta,
 * così il meccanismo (bordo rosso, avviso) si prova anche quando nessun gioco lo è davvero.
 */
function betaForzata(id: string): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    return (JSON.parse(localStorage.getItem("gdt-beta-prova") ?? "[]") as string[]).includes(id);
  } catch {
    return false;
  }
}

function usaPercorso(): [string, (a: string) => void] {
  const [percorso, setPercorso] = useState(window.location.pathname);
  useEffect(() => {
    const aggiorna = () => setPercorso(window.location.pathname);
    window.addEventListener("popstate", aggiorna);
    return () => window.removeEventListener("popstate", aggiorna);
  }, []);
  const vai = (a: string) => {
    window.history.pushState(null, "", a);
    setPercorso(a);
  };
  return [percorso, vai];
}

const ICONE_GIOCHI: Record<string, NomeIcona> = {
  impostore: "occhio-barrato",
  lupus: "luna",
  tabu: "divieto",
  dadi: "dadi",
  tris: "griglia",
  ultima: "carte",
  scopa: "carte-s",
  burraco: "carte-b",
  "duello-lampo": "fulmine",
};

/** Giochi di cui l'avviso beta è già stato letto in questa sessione del browser. */
const CHIAVE_BETA = "gdt-beta-letto";
function betaLetto(id: string): boolean {
  try {
    return (JSON.parse(sessionStorage.getItem(CHIAVE_BETA) ?? "[]") as string[]).includes(id);
  } catch {
    return false;
  }
}
function segnaBetaLetto(id: string) {
  try {
    const letti = JSON.parse(sessionStorage.getItem(CHIAVE_BETA) ?? "[]") as string[];
    sessionStorage.setItem(CHIAVE_BETA, JSON.stringify([...new Set([...letti, id])]));
  } catch {
    /* senza sessionStorage l'avviso si rivede a ogni apertura: va bene */
  }
}

/** Avviso all'apertura di un gioco in beta: si chiude con «Ho capito» (o Esc) e per quella sessione non torna. */
function AvvisoBeta({ id, nome }: { id: string; nome: string }) {
  const t = usaT(dizionari);
  const [aperto, setAperto] = useState(() => !betaLetto(id));
  if (!aperto) return null;
  const chiudi = () => {
    segnaBetaLetto(id);
    setAperto(false);
  };
  return (
    <div className="beta-sfondo" onKeyDown={(e) => e.key === "Escape" && chiudi()}>
      <div className="beta-avviso" role="alertdialog" aria-modal="true" aria-labelledby="beta-titolo" aria-describedby="beta-testo">
        <h2 id="beta-titolo">
          <Icona nome="bug" dimensione={24} /> {t("betaTitolo")} · {nome}
        </h2>
        <p id="beta-testo">{t("betaAvviso")}</p>
        <button type="button" className="btn primario" autoFocus onClick={chiudi}>
          {t("betaCapito")}
        </button>
      </div>
    </div>
  );
}

/** Nome dell'ordine dei giochi della home nelle preferenze del telefono. */
const ORDINE_HOME = "home";

function Versione() {
  const t = usaT(dizionari);
  return <p className="versione">{t("versione", { versione: __APP_VERSION__ })}</p>;
}

/** Senza maiuscole e senza accenti, per confrontare nomi e testo cercato. */
const normalizza = (s: string) =>
  s
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export function App() {
  const [percorso, vai] = usaPercorso();
  const lingua = usaLingua();
  const t = usaT(dizionari);
  const voce = giocoDaPercorso(percorso);
  const gioco = voce ? conTesti(voce, lingua) : undefined;
  const [ricercaAperta, setRicercaAperta] = useState(false);
  const [filtro, setFiltro] = useState("");
  /** L'ordine salvato su questo telefono; `null` = alfabetico. */
  const [ordineSalvato, setOrdineSalvato] = useState<string[] | null>(() => leggiOrdine(ORDINE_HOME));
  /** Durante l'ordinamento: l'ordine in prova (si salva solo con «Salva l'ordinamento»). */
  const [inOrdinamento, setInOrdinamento] = useState<string[] | null>(null);
  /** Il gioco appena spostato e la freccia usata: il fuoco resta lì per spostarlo ancora. */
  const [spostato, setSpostato] = useState<{ id: string; verso: -1 | 1 } | null>(null);
  /**
   * Un gioco a schermo intero: `true` (partita a metà e metà) nasconde la barra dell'app; `"compatta"` (giochi di carte)
   * la tiene ma più bassa e nasconde il piè di pagina, così la partita sta nello schermo senza scorrere.
   */
  const [schermoIntero, setSchermoIntero] = useState<ModoSchermoIntero>(false);
  useEffect(() => seguiSchermoIntero(setSchermoIntero), []);
  // Uscendo da un gioco la barra torna comunque (anche se il gioco non ha fatto in tempo a dirlo).
  useEffect(() => {
    if (!voce) setSchermoIntero(false);
  }, [voce]);

  // Di base in ordine alfabetico nella lingua corrente; con un ordine salvato, quello (i giochi nuovi in fondo).
  const alfabetico = giochi.map((v) => conTesti(v, lingua)).sort((a, b) => a.nome.localeCompare(b.nome, lingua));
  const ordinati = applicaOrdine(alfabetico, (g) => g.id, inOrdinamento ?? ordineSalvato);
  // Durante l'ordinamento la ricerca non filtra: si ordinano tutti i giochi.
  const elenco = inOrdinamento
    ? ordinati
    : ordinati.filter((g) => !filtro.trim() || normalizza(`${g.nome} ${g.descrizione}`).includes(normalizza(filtro.trim())));

  const iniziaOrdinamento = () => {
    setRicercaAperta(false);
    setFiltro("");
    setSpostato(null);
    setInOrdinamento(ordinati.map((g) => g.id));
  };
  const sposta = (id: string, verso: -1 | 1) => {
    if (!inOrdinamento) return;
    setInOrdinamento(spostaVoce(inOrdinamento, id, verso));
    setSpostato({ id, verso });
  };
  const salvaOrdinamento = () => {
    if (!inOrdinamento) return;
    scriviOrdine(ORDINE_HOME, inOrdinamento);
    setOrdineSalvato(inOrdinamento);
    setInOrdinamento(null);
  };
  const tornaAlfabetico = () => {
    scriviOrdine(ORDINE_HOME, null);
    setOrdineSalvato(null);
    setInOrdinamento(null);
  };

  // `lang` della pagina e titolo della scheda del browser seguono la lingua scelta.
  useEffect(() => {
    applicaLingua(lingua);
    document.title = t("titolo");
  }, [lingua, t]);

  const naviga = (a: string) => (e: MouseEvent) => {
    e.preventDefault();
    vai(a);
  };

  // Dentro un gioco con un livello interno (es. la modalità di Impostore) la freccia fa un passo indietro,
  // come il tasto del telefono; altrimenti riporta all'elenco dei giochi.
  const indietro = (e: MouseEvent) => {
    e.preventDefault();
    if ((window.history.state as { gdtModo?: string } | null)?.gdtModo) window.history.back();
    else vai("/");
  };

  if (voce && gioco) {
    const { Componente } = voce;
    return (
      <main className={`app${schermoIntero === true ? " app--schermo-intero" : ""}${schermoIntero === "compatta" ? " app--compatta" : ""}`}>
        <header className="barra-gioco barra-fissa">
          <a className="tema-btn" href="/" onClick={indietro} aria-label={t("indietro")}>
            <Icona nome="indietro" />
          </a>
          <span className="barra-titolo">{gioco.nome}</span>
          <Impostazioni gioco={gioco} />
        </header>
        <Componente />
        {gioco.beta && <AvvisoBeta key={gioco.id} id={gioco.id} nome={gioco.nome} />}
        <Versione />
        <AvvisoAggiornamento />
      </main>
    );
  }

  return (
    <main className={`app${inOrdinamento ? " app--ordinamento" : ""}`}>
      <header className="app-testata barra-fissa">
        <h1>{t("titolo")}</h1>
        <div className="testata-azioni">
          <button
            type="button"
            className="tema-btn"
            aria-label={t("ordina")}
            aria-pressed={inOrdinamento !== null}
            onClick={() => (inOrdinamento ? setInOrdinamento(null) : iniziaOrdinamento())}
          >
            <Icona nome="ordina" />
          </button>
          <button
            type="button"
            className="tema-btn"
            aria-label={t("cerca")}
            aria-expanded={ricercaAperta}
            aria-controls="ricerca-giochi"
            disabled={inOrdinamento !== null}
            onClick={() => {
              setRicercaAperta(!ricercaAperta);
              if (ricercaAperta) setFiltro("");
            }}
          >
            <Icona nome={ricercaAperta ? "chiudi" : "cerca"} />
          </button>
          <Impostazioni />
        </div>
      </header>
      {inOrdinamento && (
        <p className="muted ordina-aiuto" role="status">
          {t("ordinaAiuto")}
        </p>
      )}
      {ricercaAperta && !inOrdinamento && (
        <div className="campo ricerca" id="ricerca-giochi">
          <input
            type="search"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            aria-label={t("cerca")}
            placeholder={t("cerca")}
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          />
        </div>
      )}
      <ul className="lista-giochi">
        {elenco.map((g, posizione) => (
          <li key={g.id} className={`riga-gioco${inOrdinamento ? " riga-gioco--ordina" : ""}`}>
            {inOrdinamento && (
              <div className="ordina-riga" role="group" aria-label={t("posizioneDi", { gioco: g.nome })}>
                <span className="ordina-pos" aria-hidden="true">
                  {posizione + 1}
                </span>
                <button
                  type="button"
                  className="tema-btn ordina-freccia"
                  aria-label={t("spostaSu", { gioco: g.nome })}
                  disabled={posizione === 0}
                  ref={(el) => {
                    // Il fuoco resta sulla freccia usata; se il gioco è arrivato in cima va sull'altra.
                    if (el && spostato?.id === g.id && (spostato.verso === -1 ? posizione > 0 : posizione === elenco.length - 1))
                      el.focus();
                  }}
                  onClick={() => sposta(g.id, -1)}
                >
                  <Icona nome="freccia-su" />
                </button>
                <button
                  type="button"
                  className="tema-btn ordina-freccia"
                  aria-label={t("spostaGiu", { gioco: g.nome })}
                  disabled={posizione === elenco.length - 1}
                  ref={(el) => {
                    if (el && spostato?.id === g.id && (spostato.verso === 1 ? posizione < elenco.length - 1 : posizione === 0))
                      el.focus();
                  }}
                  onClick={() => sposta(g.id, 1)}
                >
                  <Icona nome="freccia-giu" />
                </button>
              </div>
            )}
            <a
              className={`gioco${g.beta ? " gioco--beta" : ""}`}
              href={`/${g.id}`}
              // Durante l'ordinamento le righe non si aprono: si spostano.
              onClick={inOrdinamento ? (e) => e.preventDefault() : naviga(`/${g.id}`)}
              aria-disabled={inOrdinamento ? true : undefined}
              tabIndex={inOrdinamento ? -1 : undefined}
            >
              <span className="gioco-icona">
                <Icona nome={ICONE_GIOCHI[g.id] ?? "divieto"} dimensione={28} />
              </span>
              <span className="gioco-testo">
                <span className="gioco-titolo">
                  <span className="gioco-nome">{g.nome}</span>
                  <span className="gioco-modi">
                    {g.beta && (
                      <span className="modo-badge modo-badge--beta" role="img" aria-label={t("inBeta")}>
                        <Icona nome="bug" dimensione={20} />
                      </span>
                    )}
                    {!g.soloOnline && (
                      <span className="modo-badge modo-badge--offline" role="img" aria-label={t("giocaOffline")}>
                        <Icona nome="wifi-barrato" dimensione={20} />
                      </span>
                    )}
                    {g.online && (
                      <span className="modo-badge modo-badge--online" role="img" aria-label={t("giocaOnline")}>
                        <Icona nome="wifi" dimensione={20} />
                      </span>
                    )}
                  </span>
                </span>
                <span className="muted">{g.descrizione}</span>
              </span>
            </a>
            {!inOrdinamento && <PulsanteRegolamento gioco={g} />}
          </li>
        ))}
      </ul>
      {inOrdinamento && (
        <div className="ordina-azioni">
          <button type="button" className="primario" onClick={salvaOrdinamento}>
            {t("salvaOrdine")}
          </button>
          <button type="button" onClick={() => setInOrdinamento(null)}>
            {t("annullaOrdine")}
          </button>
          <button type="button" className="ordina-alfabetico" disabled={ordineSalvato === null} onClick={tornaAlfabetico}>
            {t("ordineAlfabetico")}
          </button>
        </div>
      )}
      {elenco.length === 0 && <p className="muted" role="status">{t("nessunGioco")}</p>}
      <Versione />
      <AvvisoAggiornamento />
    </main>
  );
}
