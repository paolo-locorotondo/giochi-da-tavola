import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ripartiDaZero, verificaAggiornamenti, type EsitoControllo } from "./aggiornamento";
import { Bandiera } from "./Bandiera";
import { ICONE_REGOLE, Icona, type NomeIcona } from "./Icona";
import { audioAttivo, impostaAudio } from "@gdt/suoni";
import {
  leggiPreferenza,
  scriviPreferenza,
  usaPreferenza,
  type ImpostazioneDurata,
  type ImpostazioneScelta,
} from "@gdt/preferenze";
import { LINGUE, NOME_LINGUA, scriviLingua, usaLingua, usaT, type TestiGioco } from "@gdt/i18n";
import { dizionari } from "./testi";
import { impostaTema, temaAttuale, type Tema } from "./tema";

/** Un gioco con i suoi testi nella lingua corrente (manifest + `testi(lingua)`). */
export type GiocoConRegole = TestiGioco & { id: string; online?: boolean; soloOnline?: boolean; beta?: boolean };

function Regole({ gioco }: { gioco: GiocoConRegole }) {
  const t = usaT(dizionari);
  return (
    <>
      <ol className="regole-passi">
        {gioco.regolamento.passi.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
      {gioco.regolamento.note?.map((n) => (
        <p key={n} className="muted regole-nota">
          {n}
        </p>
      ))}
      {gioco.regolamento.sezioni?.map((sez) => (
        <section key={sez.titolo} aria-label={sez.titolo}>
          <h3 className="regole-sezione">{sez.titolo}</h3>
          <dl className="regole-personaggi regole-voci">
            {sez.voci.map((voce) => (
              <div key={voce.nome} className="regole-voce">
                {voce.icona && ICONE_REGOLE.has(voce.icona) ? <span className="regole-icona"><Icona nome={voce.icona as NomeIcona} dimensione={20} /></span> : null}
                <dt>{voce.nome}</dt>
                <dd>{voce.testo}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {gioco.regolamento.personaggi ? (
        <>
          <h3 className="regole-sezione">{t("iPersonaggi")}</h3>
          <dl className="regole-personaggi">
            {gioco.regolamento.personaggi.map((p) => (
              <div key={p.nome}>
                <dt>{p.nome}</dt>
                <dd>{p.testo}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}
    </>
  );
}

/** Interruttore animato (role="switch"): tutta la riga è il bersaglio del tocco. */
function Interruttore({
  icona,
  testo,
  acceso,
  onCambia,
}: {
  icona: NomeIcona;
  testo: string;
  acceso: boolean;
  onCambia: (acceso: boolean) => void;
}) {
  return (
    <button type="button" role="switch" aria-checked={acceso} className="impostazioni-voce" onClick={() => onCambia(!acceso)}>
      <Icona nome={icona} />
      <span className="impostazioni-voce-testo">{testo}</span>
      <span className="interruttore" aria-hidden="true">
        <span className="interruttore-pomello" />
      </span>
    </button>
  );
}

/** Scelta singola fra poche opzioni (es. durata): una fila di pulsanti radio nativi. */
function SceltaGioco({ gioco, imp }: { gioco: string; imp: ImpostazioneScelta }) {
  const valore = usaPreferenza(gioco, imp);
  const id = useId();
  return (
    <fieldset className="scelta" aria-describedby={imp.aiuto ? `${id}-aiuto` : undefined}>
      <legend className="scelta-titolo">{imp.testo}</legend>
      {imp.aiuto ? (
        <p id={`${id}-aiuto`} className="scelta-aiuto">
          {imp.aiuto}
        </p>
      ) : null}
      <div className="scelta-opzioni">
        {imp.opzioni.map((o) => (
          <label key={String(o.valore)} className="scelta-opzione">
            <input
              type="radio"
              name={id}
              checked={o.valore === valore}
              onChange={() => scriviPreferenza(gioco, imp.chiave, o.valore)}
            />
            <span>{o.testo}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Un passo del selettore su una colonna (0 ore, 1 minuti, 2 secondi): la colonna gira (59 → 0, 0 → 59), il totale resta nei limiti. */
export function passoDurata(totale: number, colonna: 0 | 1 | 2, verso: 1 | -1, min: number, max: number): number {
  const peso = [3600, 60, 1][colonna]!;
  const modulo = colonna === 0 ? Math.floor(max / 3600) + 1 : colonna === 1 && max < 3600 ? Math.floor(max / 60) + 1 : 60;
  const valore = Math.floor(totale / peso) % modulo;
  const nuovo = (valore + verso + modulo) % modulo;
  return Math.min(max, Math.max(min, totale + (nuovo - valore) * peso));
}

/** Freccia del selettore: un tocco fa un passo, tenuta premuta si ripete. */
function PassoDurata({ etichetta, verso, onPasso }: { etichetta: string; verso: 1 | -1; onPasso: () => void }) {
  const ripeti = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const attesa = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ferma = () => {
    clearTimeout(attesa.current);
    clearInterval(ripeti.current);
  };
  useEffect(() => ferma, []);
  return (
    <button
      type="button"
      className="durata-passo"
      aria-label={etichetta}
      onPointerDown={() => {
        onPasso();
        attesa.current = setTimeout(() => (ripeti.current = setInterval(onPasso, 90)), 450);
      }}
      onPointerUp={ferma}
      onPointerCancel={ferma}
      onPointerLeave={ferma}
      // Da tastiera il click non ha puntatore (detail 0): un passo per pressione.
      onClick={(e) => {
        if (e.detail === 0) onPasso();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Icona nome={verso === 1 ? "freccia-su" : "freccia-giu"} />
    </button>
  );
}

/** Durata come i timer del telefono: tre colonne (ore, minuti, secondi) con freccia su e giù. */
function DurataGioco({ gioco, imp }: { gioco: string; imp: ImpostazioneDurata }) {
  const t = usaT(dizionari);
  const totale = Number(usaPreferenza(gioco, imp));
  const id = useId();
  const muovi = (colonna: 0 | 1 | 2, verso: 1 | -1) => {
    const attuale = Number(leggiPreferenza(gioco, imp));
    scriviPreferenza(gioco, imp.chiave, passoDurata(attuale, colonna, verso, imp.min, imp.max));
  };
  const valori = [Math.floor(totale / 3600), Math.floor((totale % 3600) / 60), totale % 60];
  return (
    <fieldset className="scelta" aria-describedby={imp.aiuto ? `${id}-aiuto` : undefined}>
      <legend className="scelta-titolo">{imp.testo}</legend>
      {imp.aiuto ? (
        <p id={`${id}-aiuto`} className="scelta-aiuto">
          {imp.aiuto}
        </p>
      ) : null}
      {/* Sotto l'ora la colonna delle ore non serve: restano minuti e secondi. */}
      <div className={imp.max < 3600 ? "durata durata-due" : "durata"}>
        {([0, 1, 2] as const).filter((c) => c > 0 || imp.max >= 3600).map((c) => (
          <div key={c} className="durata-colonna">
            <PassoDurata etichetta={t("aumenta", { unita: imp.unita[c] })} verso={1} onPasso={() => muovi(c, 1)} />
            <output className="durata-valore" aria-label={imp.unita[c]}>
              {String(valori[c]).padStart(2, "0")}
            </output>
            <PassoDurata etichetta={t("diminuisci", { unita: imp.unita[c] })} verso={-1} onPasso={() => muovi(c, -1)} />
            <span className="durata-unita" aria-hidden="true">
              {imp.unita[c]}
            </span>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * «Verifica aggiornamenti»: chiede al server se c'è una versione nuova e, se c'è, la attiva e ricarica. Se l'app sembra
 * bloccata, «Ricarica da zero» svuota i file dell'app (non le impostazioni né le partite salvate).
 */
function VerificaAggiornamenti() {
  const t = usaT(dizionari);
  const [stato, setStato] = useState<EsitoControllo | "controllo" | null>(null);
  const controlla = async () => {
    setStato("controllo");
    try {
      setStato(await verificaAggiornamenti());
    } catch {
      setStato("offline");
    }
  };
  const messaggio =
    stato === "controllo"
      ? t("controlloInCorso")
      : stato === "aggiornato"
        ? t("giaAggiornato", { versione: __APP_VERSION__ })
        : stato === "aggiorno"
          ? t("aggiornoOra")
          : stato === "offline"
            ? t("controlloOffline")
            : stato === "nonDisponibile"
              ? t("controlloNonDisponibile")
              : null;
  return (
    <div className="impostazioni-aggiornamenti">
      <button type="button" className="impostazioni-voce" onClick={() => void controlla()} disabled={stato === "controllo" || stato === "aggiorno"}>
        <Icona nome="aggiorna" />
        <span className="impostazioni-voce-testo">{t("verificaAggiornamenti")}</span>
        <span className="impostazioni-versione">v{__APP_VERSION__}</span>
      </button>
      {messaggio && (
        <p className="impostazioni-esito" role="status" aria-live="polite">
          {messaggio}
        </p>
      )}
      {stato === "aggiornato" && (
        <button type="button" className="btn piccolo" onClick={() => void ripartiDaZero()}>
          {t("ricaricaDaZero")}
        </button>
      )}
    </div>
  );
}

/** Lingua dell'interfaccia: vale per tutta l'app, su questo telefono. */
function SceltaLingua() {
  const lingua = usaLingua();
  const t = usaT(dizionari);
  const id = useId();
  return (
    <fieldset className="scelta">
      <legend className="scelta-titolo">{t("lingua")}</legend>
      <div className="scelta-opzioni">
        {LINGUE.map((l) => (
          <label key={l} className="scelta-opzione">
            <input type="radio" name={id} checked={l === lingua} onChange={() => scriviLingua(l)} lang={l} />
            <span lang={l}>
              <Bandiera lingua={l} />
              {NOME_LINGUA[l]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Scheda modale standard, senza <dialog> (che su un Safari recente di iPhone non si apriva): un riquadro disegnato
 * con un portale direttamente nel <body>, fuori dalla barra fissa (`position: sticky`, che su Safari può tagliare o
 * nascondere ciò che contiene). Sfondo scuro, fuoco dentro la scheda finché è aperta, la pagina sotto non scorre.
 * Esc, la X o un tocco sullo sfondo la chiudono; alla chiusura il fuoco torna dove era.
 */
function Scheda({
  aperta,
  onChiudi,
  titolo,
  indietro,
  children,
}: {
  aperta: boolean;
  onChiudi: () => void;
  titolo: string;
  indietro?: () => void;
  children: ReactNode;
}) {
  const t = usaT(dizionari);
  const scheda = useRef<HTMLDivElement>(null);
  const idTitolo = useId();
  const chiudi = useRef(onChiudi);
  chiudi.current = onChiudi;

  useEffect(() => {
    if (!aperta) return;
    const prima = document.activeElement as HTMLElement | null;
    // la pagina sotto non scorre mentre la scheda è aperta
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // fuoco sul primo pulsante della scheda
    scheda.current?.querySelector<HTMLElement>("button, [href], input, select, textarea")?.focus({ preventScroll: true });
    const tasti = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        chiudi.current();
        return;
      }
      if (e.key !== "Tab" || !scheda.current) return;
      // il Tab resta dentro la scheda
      const elementi = [...scheda.current.querySelectorAll<HTMLElement>("button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary")].filter((el) => el.offsetParent !== null);
      if (elementi.length === 0) return;
      const primo = elementi[0]!;
      const ultimo = elementi[elementi.length - 1]!;
      if (e.shiftKey && document.activeElement === primo) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primo.focus();
      }
    };
    document.addEventListener("keydown", tasti);
    return () => {
      document.removeEventListener("keydown", tasti);
      document.body.style.overflow = overflow;
      prima?.focus?.({ preventScroll: true });
    };
  }, [aperta]);

  if (!aperta) return null;
  return createPortal(
    <div className="scheda-sfondo" onClick={(e) => e.target === e.currentTarget && onChiudi()}>
      <div ref={scheda} className="impostazioni" role="dialog" aria-modal="true" aria-labelledby={idTitolo}>
        <div className="impostazioni-testata">
          {indietro ? (
            <button type="button" className="tema-btn" aria-label={t("tornaAlleImpostazioni")} onClick={indietro}>
              <Icona nome="indietro" />
            </button>
          ) : null}
          <h2 id={idTitolo}>{titolo}</h2>
          <button type="button" className="tema-btn" aria-label={t("chiudi")} onClick={onChiudi}>
            <Icona nome="chiudi" />
          </button>
        </div>
        {/* Titolo e X restano fermi: scorre solo il contenuto (elenco puntato e note). */}
        <div className="impostazioni-corpo">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Libro accanto a un gioco nell'elenco: apre direttamente il regolamento di quel gioco. */
export function PulsanteRegolamento({ gioco }: { gioco: GiocoConRegole }) {
  const [aperta, setAperta] = useState(false);
  const t = usaT(dizionari);
  return (
    <>
      <button type="button" className="tema-btn" aria-label={t("regolamentoDi", { gioco: gioco.nome })} onClick={() => setAperta(true)}>
        <Icona nome="regolamento" />
      </button>
      <Scheda aperta={aperta} onChiudi={() => setAperta(false)} titolo={t("regolamentoTitolo", { gioco: gioco.nome })}>
        <Regole gioco={gioco} />
      </Scheda>
    </>
  );
}

/**
 * Ingranaggio che apre le impostazioni. Nell'elenco dei giochi: solo quelle dell'app (tema, audio).
 * Dentro un gioco (`gioco`): anche le impostazioni di quel gioco e il suo regolamento.
 */
export function Impostazioni({ gioco }: { gioco?: GiocoConRegole }) {
  const [aperta, setAperta] = useState(false);
  const t = usaT(dizionari);
  const [tema, setTema] = useState<Tema>(temaAttuale);
  const [vista, setVista] = useState<"voci" | "regole">("voci");
  const [audio, setAudio] = useState(audioAttivo);
  const scuro = tema === "dark";

  const apri = () => {
    setTema(temaAttuale());
    setAudio(audioAttivo());
    setVista("voci");
    setAperta(true);
  };

  return (
    <>
      <button type="button" className="tema-btn" aria-label={t("impostazioni")} onClick={apri}>
        <Icona nome="impostazioni" />
      </button>
      <Scheda
        aperta={aperta}
        onChiudi={() => setAperta(false)}
        titolo={vista === "regole" ? t("regolamentoDiGioco") : t("impostazioni")}
        indietro={vista === "regole" ? () => setVista("voci") : undefined}
      >
        {vista === "voci" || !gioco ? (
          <>
            {gioco ? <h3 className="impostazioni-sezione">{t("sezioneApp")}</h3> : null}
            <ul className="impostazioni-voci">
              <li>
                <Interruttore
                  icona={scuro ? "luna" : "sole"}
                  testo={t(scuro ? "temaScuro" : "temaChiaro")}
                  acceso={scuro}
                  onCambia={(v) => {
                    const nuovo: Tema = v ? "dark" : "light";
                    impostaTema(nuovo);
                    setTema(nuovo);
                  }}
                />
              </li>
              <li>
                <Interruttore
                  icona={audio ? "volume-si" : "volume-no"}
                  testo={t("audio")}
                  acceso={audio}
                  onCambia={(v) => {
                    impostaAudio(v);
                    setAudio(v);
                  }}
                />
              </li>
              <li>
                <SceltaLingua />
              </li>
              <li>
                <VerificaAggiornamenti />
              </li>
            </ul>
            {gioco ? (
              <>
                <h3 className="impostazioni-sezione">{gioco.nome}</h3>
                <ul className="impostazioni-voci">
                  {gioco.impostazioni?.map((imp) => (
                    <li key={imp.chiave}>
                      {imp.tipo === "durata" ? (
                        <DurataGioco gioco={gioco.id} imp={imp} />
                      ) : (
                        <SceltaGioco gioco={gioco.id} imp={imp} />
                      )}
                    </li>
                  ))}
                  <li>
                    <button type="button" className="impostazioni-voce" onClick={() => setVista("regole")}>
                      <Icona nome="regolamento" />
                      <span className="impostazioni-voce-testo">{t("regolamentoDiGioco")}</span>
                    </button>
                  </li>
                </ul>
              </>
            ) : null}
          </>
        ) : (
          <Regole gioco={gioco} />
        )}
      </Scheda>
    </>
  );
}
