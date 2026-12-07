import { useEffect, useId, useRef, useState } from "react";
import { Undo2, X } from "lucide-react";
import { CampoTesto } from "@gdt/collegamento";
import { MAX_CARATTERI_NOME } from "@gdt/engine";
import { leggiUscite, ricordaUscite } from "@gdt/preferenze";
import { suona } from "@gdt/suoni";
import { suonoIndovinata, suonoPassa, suonoVietata } from "../suoni";
import { usaLingua, usaT, type Traduttore } from "@gdt/i18n";
import { carteDi, type Carta } from "../carte";
import { dizionari } from "../locales";
import type { it as dizionarioIt } from "../locales/it";
import {
  annullaUltima,
  avanzaCarta,
  scegliCarta,
  scelteAnnullabili,
  tornaACarta,
  cartaCorrente,
  chiudiTurno,
  eFinita,
  fineTurnoDa,
  nuovaPartita,
  punteggioTurno,
  scadeTurno,
  secondiRimasti,
  spostaCarta,
  squadraDiTurno,
  vincitrice,
  type EsitoCarta,
  type Fase,
  type Partita,
  type Turno,
} from "../logica";
import { nomiSquadre } from "../validazione";
import "./tabu.css";

const TURNO_VUOTO: Turno = { corrette: [], saltate: [], errori: [] };
const CHIAVE = "gdt-tabu-partita";

interface Salvata {
  partita: Partita | null;
  fase: Fase;
  turno: Turno;
  /** Istante assoluto (Date.now() + durata) in cui finisce il turno in corso; null fuori dalla fase "gioco". */
  fineTurno: number | null;
}

function carica(): Salvata {
  try {
    const raw = localStorage.getItem(CHIAVE);
    if (raw) {
      const s = JSON.parse(raw) as Salvata;
      if (s.partita && Array.isArray(s.partita.mazzo) && s.turno) {
        // Un turno a metà continua con il tempo rimasto: il refresh non ridà tempo. Se l'istante di fine è già
        // passato, `Gioco` chiude subito il turno come se il timer fosse arrivato a zero. Un salvataggio vecchio
        // senza istante di fine non si può riprendere con il tempo giusto: il turno riparte da «pronti».
        if (s.fase === "gioco" && typeof s.fineTurno !== "number") return { ...s, fase: "pronti", turno: TURNO_VUOTO, fineTurno: null };
        return { ...s, fineTurno: s.fase === "gioco" ? s.fineTurno : null };
      }
    }
  } catch {
    /* storage non disponibile: si riparte da zero */
  }
  return { partita: null, fase: "pronti", turno: TURNO_VUOTO, fineTurno: null };
}

type T = Traduttore<typeof dizionarioIt>;

export function TabuApp() {
  const t = usaT(dizionari);
  const lingua = usaLingua();
  const [iniziale] = useState(carica);
  const [partita, setPartita] = useState<Partita | null>(iniziale.partita);
  const [fase, setFase] = useState<Fase>(iniziale.fase);
  const [turno, setTurno] = useState<Turno>(iniziale.turno);
  const [fineTurno, setFineTurno] = useState<number | null>(iniziale.fineTurno);

  // La partita sopravvive al refresh della pagina.
  useEffect(() => {
    try {
      if (partita) localStorage.setItem(CHIAVE, JSON.stringify({ partita, fase, turno, fineTurno } satisfies Salvata));
      else localStorage.removeItem(CHIAVE);
    } catch {
      /* ignora */
    }
  }, [partita, fase, turno, fineTurno]);

  // Le carte uscite si ricordano nel telefono, per lingua: nelle partite dopo non tornano finché non sono uscite tutte.
  useEffect(() => {
    if (!partita) return;
    const viste = partita.mazzo.slice(0, partita.prossima + (fase === "gioco" ? 1 : 0)).map((c) => c.parola);
    ricordaUscite("tabu", lingua, viste, partita.mazzo.length);
  }, [partita, fase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!partita) {
    return (
      <Configurazione
        onAvvia={(nomi, turni, secondi) => {
          const seme = Math.floor(Math.random() * 2 ** 32);
          setPartita(nuovaPartita(nomi, turni, secondi, carteDi(lingua), seme, leggiUscite("tabu", lingua)));
          setFase("pronti");
        }}
      />
    );
  }

  const squadra = partita.squadre[squadraDiTurno(partita)];

  if (eFinita(partita)) {
    const v = vincitrice(partita);
    return (
      <section className="schermata">
        <h2>{v === null ? t("pareggio") : t("vince", { squadra: partita.squadre[v].nome })}</h2>
        <p>{risultato(t, partita)}</p>
        <h3>{t("carteDellaPartita")}</h3>
        {partita.storico.map((x, i) => (
          <div key={i} className="turno-storico">
            <p className="muted">
              {t("turnoStorico", {
                squadra: partita.squadre[x.squadra].nome,
                n: Math.floor(i / 2) + 1,
                punti: `${punteggioTurno(x.turno) >= 0 ? "+" : ""}${punteggioTurno(x.turno)}`,
              })}
            </p>
            <RiepilogoCarte turno={x.turno} mazzo={partita.mazzo} />
          </div>
        ))}
        <button className="btn primario" onClick={() => setPartita(null)}>
          {t("nuovaPartita")}
        </button>
      </section>
    );
  }

  if (fase === "pronti") {
    return (
      <section className="schermata">
        <p className="muted">{risultato(t, partita)}</p>
        <p>{t("toccaA")}</p>
        <h2>{squadra.nome}</h2>
        <p className="muted">{t("istruzioni")}</p>
        <button
          className="btn primario"
          onClick={() => {
            setTurno(TURNO_VUOTO);
            setFineTurno(fineTurnoDa(Date.now(), partita.secondiTurno));
            setFase("gioco");
          }}
        >
          {t("via")}
        </button>
        <ChiudiPartita onChiudi={() => setPartita(null)} />
      </section>
    );
  }

  if (fase === "gioco") {
    return (
      <Gioco
        partita={partita}
        turno={turno}
        fineTurno={fineTurno ?? fineTurnoDa(Date.now(), partita.secondiTurno)}
        onCambia={(t) => {
          setTurno(t);
          setPartita(avanzaCarta(partita));
        }}
        onIndietro={() => {
          const annullata = annullaUltima(turno);
          if (!annullata) return;
          setTurno(annullata.turno);
          setPartita(tornaACarta(partita));
        }}
        onTempoFinito={() => {
          // La carta aperta conta come passata: il turno dopo parte dalla successiva.
          const { partita: dopo, turno: chiuso } = scadeTurno(partita, turno);
          setTurno(chiuso);
          setPartita(dopo);
          setFase("riepilogo");
        }}
      />
    );
  }

  const p = punteggioTurno(turno);
  return (
    <section className="schermata">
      <h2>{t("tempoScaduto")}</h2>
      <p>{t("riepilogoTurno", { squadra: squadra.nome, corrette: turno.corrette.length, errori: turno.errori.length })}</p>
      <p className="grande">
        {p >= 0 ? "+" : ""}
        {p}
      </p>
      <p className="muted">{t("correggiAiuto")}</p>
      <RiepilogoCarte turno={turno} mazzo={partita.mazzo} onSposta={(parola, da, a) => setTurno(spostaCarta(turno, parola, da, a))} />
      <button
        className="btn primario"
        onClick={() => {
          setPartita(chiudiTurno(partita, turno));
          setFase("pronti");
        }}
      >
        {t("avanti")}
      </button>
    </section>
  );
}

/** Testo del punteggio: «Rossi 3 – 2 Blu». */
function risultato(t: T, p: Partita): string {
  return t("risultato", { a: p.squadre[0].nome, puntiA: p.squadre[0].punti, puntiB: p.squadre[1].punti, b: p.squadre[1].nome });
}

/** Correzione a fine turno: dove può andare una carta, e cosa fare quando la si sposta. */
interface SpostaCarta {
  destinazioni: { esito: EsitoCarta; nome: string }[];
  su: (parola: string, esito: EsitoCarta) => void;
}

/**
 * Parola in grassetto con le vietate tra parentesi: «burro (latte, pane, …)». Le carte sono quelle del mazzo della partita.
 * A fine turno la parola è un pulsante: toccandola si apre un modale per spostarla in un'altra lista.
 */
function VoceCarta({ parola, mazzo, sposta }: { parola: string; mazzo: readonly Carta[]; sposta?: SpostaCarta }) {
  const t = usaT(dizionari);
  const [aperta, setAperta] = useState(false);
  const vietate = mazzo.find((c) => c.parola === parola)?.vietate ?? [];
  return (
    <li>
      {sposta ? (
        <button type="button" className="parola-tocca" aria-haspopup="dialog" aria-label={t("correggiCarta", { parola })} onClick={() => setAperta(true)}>
          <strong>{parola}</strong>
        </button>
      ) : (
        <strong>{parola}</strong>
      )}
      {vietate.length > 0 && <span className="muted"> ({vietate.join(", ")})</span>}
      {sposta && aperta && (
        <ModaleSposta
          parola={parola}
          vietate={vietate}
          destinazioni={sposta.destinazioni}
          onScegli={(esito) => {
            setAperta(false);
            sposta.su(parola, esito);
          }}
          onChiudi={() => setAperta(false)}
        />
      )}
    </li>
  );
}

/**
 * Modale per correggere una carta: la parola, le sue vietate e un pulsante per ogni lista in cui può andare.
 * Portale nel <body> con lo stesso sfondo delle schede dell'app; Esc, la X o un tocco sullo sfondo chiudono,
 * il fuoco entra nel modale e torna alla parola quando si chiude.
 */
function ModaleSposta({
  parola,
  vietate,
  destinazioni,
  onScegli,
  onChiudi,
}: {
  parola: string;
  vietate: readonly string[];
  destinazioni: SpostaCarta["destinazioni"];
  onScegli: (esito: EsitoCarta) => void;
  onChiudi: () => void;
}) {
  const t = usaT(dizionari);
  const idTitolo = useId();
  const rif = useRef<HTMLDivElement>(null);
  const chiudi = useRef(onChiudi);
  chiudi.current = onChiudi;

  useEffect(() => {
    const prima = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    rif.current?.focus();
    const tasti = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        chiudi.current();
      } else if (e.key === "Tab" && rif.current) {
        const dentro = [...rif.current.querySelectorAll<HTMLElement>("button:not(:disabled)")];
        if (dentro.length === 0) return;
        const primo = dentro[0]!;
        const ultimo = dentro[dentro.length - 1]!;
        if (e.shiftKey && (document.activeElement === primo || document.activeElement === rif.current)) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primo.focus();
        }
      }
    };
    window.addEventListener("keydown", tasti);
    return () => {
      window.removeEventListener("keydown", tasti);
      if (prima && prima.isConnected) prima.focus();
    };
  }, []);

  return (
    <div className="scheda-sfondo" onClick={(e) => e.target === e.currentTarget && onChiudi()}>
      <div ref={rif} className="modale-sposta" role="dialog" aria-modal="true" aria-labelledby={idTitolo} tabIndex={-1}>
        <div className="modale-sposta-testa">
          <h3 id={idTitolo}>{parola}</h3>
          <button type="button" className="tema-btn" aria-label={t("chiudiModale")} onClick={onChiudi}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="modale-sposta-corpo">
        {vietate.length > 0 && <p className="muted">{vietate.join(", ")}</p>}
        <p>{t("spostaDove")}</p>
        <div className="modale-sposta-azioni">
          {destinazioni.map((d) => (
            <button key={d.esito} type="button" className="btn" onClick={() => onScegli(d.esito)}>
              {t("spostaIn", { lista: d.nome })}
            </button>
          ))}
        </div>
        </div>
      </div>
    </div>
  );
}

function ElencoCarte({ titolo, parole, mazzo, aperto, sposta }: { titolo: string; parole: string[]; mazzo: readonly Carta[]; aperto?: boolean; sposta?: SpostaCarta }) {
  const t = usaT(dizionari);
  return (
    <details className="accordion" open={aperto}>
      <summary>
        {titolo} ({parole.length})
      </summary>
      <div className="accordion-corpo">
        {parole.length === 0 ? (
          <p className="muted">{t("nessuna")}</p>
        ) : (
          <ul className="parole">
            {parole.map((p, i) => (
              <VoceCarta key={i} parola={p} mazzo={mazzo} sposta={sposta} />
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

/**
 * Le carte del turno in tre liste. Con `onSposta` (solo a fine turno, per correggere un errore di chi controllava)
 * ogni carta si può spostare nelle altre due liste.
 */
function RiepilogoCarte({ turno, mazzo, onSposta }: { turno: Turno; mazzo: readonly Carta[]; onSposta?: (parola: string, da: EsitoCarta, a: EsitoCarta) => void }) {
  // A fine turno (con la correzione) le liste sono aperte: le parole si toccano subito, senza aprire ogni elenco.
  const t = usaT(dizionari);
  const nomi: Record<EsitoCarta, string> = { corretta: t("indovinate"), errore: t("vietataDetta"), saltata: t("passate") };
  const sposta = (da: EsitoCarta): SpostaCarta | undefined =>
    onSposta
      ? {
          destinazioni: (["corretta", "errore", "saltata"] as const).filter((e) => e !== da).map((e) => ({ esito: e, nome: nomi[e] })),
          su: (parola, a) => onSposta(parola, da, a),
        }
      : undefined;
  return (
    <div className="riepilogo-carte">
      <ElencoCarte titolo={t("indovinate")} parole={turno.corrette} mazzo={mazzo} sposta={sposta("corretta")} aperto={!!onSposta} />
      <ElencoCarte titolo={t("vietataDetta")} parole={turno.errori} mazzo={mazzo} sposta={sposta("errore")} aperto={!!onSposta} />
      <ElencoCarte titolo={t("passate")} parole={turno.saltate} mazzo={mazzo} sposta={sposta("saltata")} aperto={!!onSposta} />
    </div>
  );
}

function Gioco({
  partita,
  turno,
  fineTurno,
  onCambia,
  onIndietro,
  onTempoFinito,
}: {
  partita: Partita;
  turno: Turno;
  fineTurno: number;
  onCambia: (t: Turno) => void;
  /** Annulla l'ultima scelta e torna a quella carta (il tempo continua a scorrere). */
  onIndietro: () => void;
  onTempoFinito: () => void;
}) {
  const t = usaT(dizionari);
  const [rimasti, setRimasti] = useState(() => secondiRimasti(fineTurno, Date.now()));
  const fine = useRef(onTempoFinito);
  fine.current = onTempoFinito;

  // La scadenza è un istante assoluto (salvato con la partita): resta giusta anche se il telefono rallenta il
  // timer e dopo un refresh. Se all'apertura è già passata, il turno finisce subito.
  useEffect(() => {
    const controlla = () => {
      const s = secondiRimasti(fineTurno, Date.now());
      setRimasti(s);
      if (s === 0) {
        clearInterval(id);
        navigator.vibrate?.(400);
        suona("fineTurno");
        fine.current();
      }
    };
    const id = setInterval(controlla, 250);
    controlla();
    return () => clearInterval(id);
  }, [fineTurno]);

  const c = cartaCorrente(partita);
  return (
    <section className="schermata">
      <p className="grande">{t("secondi", { n: rimasti })}</p>
      <div className="carta">
        <p className="grande">{c.parola}</p>
        <p className="muted">{t("nonDire")}</p>
        {c.vietate.map((v) => (
          <p key={v} className="vietata">
            {v}
          </p>
        ))}
      </div>
      <div className="comandi">
        <button
          className="btn primario"
          data-suono="no"
          onClick={() => {
            suonoIndovinata();
            onCambia(scegliCarta(turno, c.parola, "corretta"));
          }}
        >
          {t("btnIndovinata")}
        </button>
        <button
          className="btn pericolo"
          data-suono="no"
          onClick={() => {
            suonoVietata();
            onCambia(scegliCarta(turno, c.parola, "errore"));
          }}
        >
          {t("btnVietata")}
        </button>
        <button
          className="btn passa"
          data-suono="no"
          onClick={() => {
            suonoPassa();
            onCambia(scegliCarta(turno, c.parola, "saltata"));
          }}
        >
          {t("btnPassa")}
        </button>
      </div>
      <button
        type="button"
        className="btn indietro-carta"
        disabled={scelteAnnullabili(turno) === 0}
        onClick={() => onIndietro()}
        aria-describedby="tabu-indietro-aiuto"
      >
        <Undo2 size={18} aria-hidden="true" /> {t("tornaIndietro")}
      </button>
      <p className="muted" id="tabu-indietro-aiuto">
        {scelteAnnullabili(turno) === 0 ? t("tornaIndietroNiente") : t("tornaIndietroAiuto", { carte: scelteAnnullabili(turno) })}
      </p>
      <p className="muted">{t("puntiDelTurno", { punti: punteggioTurno(turno) })}</p>
      <RiepilogoCarte turno={turno} mazzo={partita.mazzo} />
    </section>
  );
}

/** Numero con − e + (limiti min/max): più rapido di un menu su telefono. */
function Selettore({
  etichetta,
  valore,
  min,
  max,
  passo,
  onCambia,
}: {
  etichetta: string;
  valore: number;
  min: number;
  max: number;
  passo: number;
  onCambia: (v: number) => void;
}) {
  const t = usaT(dizionari);
  const imposta = (v: number) => onCambia(Math.min(max, Math.max(min, v)));
  return (
    <div className="campo" role="group" aria-label={etichetta}>
      {etichetta}
      <div className="selettore">
        <button type="button" className="tema-btn" aria-label={t("meno", { cosa: etichetta.toLowerCase() })} disabled={valore <= min} onClick={() => imposta(valore - passo)}>
          −
        </button>
        <output className="selettore-valore" aria-live="polite">
          {valore}
        </output>
        <button type="button" className="tema-btn" aria-label={t("piu", { cosa: etichetta.toLowerCase() })} disabled={valore >= max} onClick={() => imposta(valore + passo)}>
          +
        </button>
      </div>
      <span className="muted selettore-limiti">
        {t("daA", { min, max })}
      </span>
    </div>
  );
}

function Configurazione({
  onAvvia,
}: {
  onAvvia: (nomi: [string, string], turni: number, secondi: number) => void;
}) {
  const t = usaT(dizionari);
  const predefiniti: [string, string] = [t("squadraN", { n: 1 }), t("squadraN", { n: 2 })];
  const [a, setA] = useState(predefiniti[0]);
  const [b, setB] = useState(predefiniti[1]);
  const [turni, setTurni] = useState(5);
  const [secondi, setSecondi] = useState(60);

  return (
    <form
      className="schermata allineata"
      onSubmit={(e) => {
        e.preventDefault();
        onAvvia(nomiSquadre(a, b, predefiniti), turni, secondi);
      }}
    >
      <CampoTesto label={t("primaSquadra")} maxLength={MAX_CARATTERI_NOME} value={a} onChange={setA} />
      <CampoTesto label={t("secondaSquadra")} maxLength={MAX_CARATTERI_NOME} value={b} onChange={setB} />
      <Selettore etichetta={t("turniPerSquadra")} valore={turni} min={1} max={10} passo={1} onCambia={setTurni} />
      <Selettore etichetta={t("secondiPerTurno")} valore={secondi} min={10} max={180} passo={5} onCambia={setSecondi} />
      <button className="btn primario" type="submit">
        {t("inizia")}
      </button>
    </form>
  );
}

function ChiudiPartita({ onChiudi }: { onChiudi: () => void }) {
  const t = usaT(dizionari);
  const [conferma, setConferma] = useState(false);
  if (!conferma) {
    return (
      <div className="chiudi-partita">
        <button className="btn pericolo-contorno" onClick={() => setConferma(true)}>
          {t("chiudiPartita")}
        </button>
      </div>
    );
  }
  return (
    <div className="rivedi">
      <p>{t("chiudereConferma")}</p>
      <button className="btn pericolo" onClick={onChiudi}>
        {t("siChiudi")}
      </button>
      <button className="btn" onClick={() => setConferma(false)}>
        {t("noContinua")}
      </button>
    </div>
  );
}
