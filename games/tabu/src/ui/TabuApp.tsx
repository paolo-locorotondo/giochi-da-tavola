import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { CircleAlert, Undo2, X } from "lucide-react";
import { CampoTesto, ContoRighe } from "@gdt/collegamento";
import { MAX_CARATTERI_NOME, contaRighe, limitaRighe, superaRighe } from "@gdt/engine";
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
  descrittoreDiTurno,
  eFinita,
  fineTurnoDa,
  giroCorrente,
  maniTotali,
  nuovaPartita,
  punteggioTurno,
  scadeTurno,
  secondiRimasti,
  spostaCarta,
  vincitrice,
  type Descrittore,
  type EsitoCarta,
  type Fase,
  type Membri,
  type Partita,
  type Turno,
} from "../logica";
import { MAX_MEMBRI, nomiSquadre, validaMembri, type ErroreMembri } from "../validazione";
import { NESSUNA_PARTITA, TURNO_VUOTO, VERSIONE_SALVATAGGIO, leggiSalvataggio, type Salvata } from "../salvataggio";
import "./tabu.css";

const CHIAVE = "gdt-tabu-partita";

/**
 * Se l'istante di fine del turno è già passato, `Gioco` chiude subito il turno come se il timer fosse arrivato a zero.
 * I formati vecchi si migrano in `leggiSalvataggio`.
 */
function carica(): Salvata {
  try {
    return leggiSalvataggio(localStorage.getItem(CHIAVE));
  } catch {
    /* storage non disponibile: si riparte da zero */
    return NESSUNA_PARTITA;
  }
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
      if (partita) localStorage.setItem(CHIAVE, JSON.stringify({ versione: VERSIONE_SALVATAGGIO, partita, fase, turno, fineTurno } satisfies Salvata));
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
        onAvvia={(nomi, membri, giri, secondi) => {
          const seme = Math.floor(Math.random() * 2 ** 32);
          setPartita(nuovaPartita(nomi, giri, secondi, carteDi(lingua), seme, leggiUscite("tabu", lingua), membri));
          setFase("pronti");
        }}
      />
    );
  }

  const chi = chiDescrive(t, partita, descrittoreDiTurno(partita));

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
              {t("manoStorico", {
                chi: chiDescrive(t, partita, { squadra: x.squadra, nome: x.descrittore }),
                n: i + 1,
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
        <p className="muted">
          {t("manoDi", { n: partita.turno + 1, totale: maniTotali(partita.membri, partita.giri), giro: giroCorrente(partita), giri: partita.giri })}
        </p>
        <p>{t("toccaA")}</p>
        <h2>{chi}</h2>
        {partita.turno + 1 < maniTotali(partita.membri, partita.giri) ? (
          <p className="muted">{t("dopo", { chi: chiDescrive(t, partita, descrittoreDiTurno(partita, 1)) })}</p>
        ) : (
          <p className="muted">{t("ultimaMano")}</p>
        )}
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
      <p>{t("riepilogoTurno", { squadra: chi, corrette: turno.corrette.length, errori: turno.errori.length })}</p>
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

/** Chi descrive: «Marco (Blu)» con i membri, solo «Blu» senza. */
function chiDescrive(t: T, p: Partita, d: Pick<Descrittore, "squadra" | "nome">): string {
  const squadra = p.squadre[d.squadra].nome;
  return d.nome === null ? squadra : t("membroSquadra", { nome: d.nome, squadra });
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
  aiuto,
  onCambia,
}: {
  etichetta: string;
  valore: number;
  min: number;
  max: number;
  passo: number;
  /** Riga sotto i limiti (es. il totale delle mani), annunciata quando cambia. */
  aiuto?: string;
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
      {aiuto && (
        <span className="suggerimento selettore-aiuto" aria-live="polite">
          {aiuto}
        </span>
      )}
    </div>
  );
}

/** Testo dell'errore sui membri, nella lingua scelta. */
function testoErrore(t: T, e: ErroreMembri, nomi: readonly [string, string]): string {
  switch (e.codice) {
    case "unaSolaSquadra":
      return t("erroreUnaSolaSquadra", { squadra: nomi[e.squadra], altra: nomi[e.squadra === 0 ? 1 : 0] });
    case "troppiMembri":
      return t("massimoMembri", { max: MAX_MEMBRI });
    case "doppione":
      return t("erroreDoppione", { nome: e.nome });
  }
}

/** Area «Membri (uno per riga)» di una squadra, con il contatore e l'eventuale errore sotto. */
function CampoMembri({
  id,
  squadra,
  valore,
  errore,
  onCambia,
}: {
  id: string;
  squadra: string;
  valore: string;
  errore: string | null;
  onCambia: (v: string) => void;
}) {
  const t = usaT(dizionari);
  const n = contaRighe(valore);
  const pieno = n >= MAX_MEMBRI;
  return (
    <div className="campo membri">
      <label htmlFor={id}>{t("membriLabel", { squadra })}</label>
      <textarea
        id={id}
        rows={4}
        value={valore}
        onChange={(e) => {
          const v = e.target.value;
          onCambia(superaRighe(v, MAX_MEMBRI) ? valore : limitaRighe(v, MAX_CARATTERI_NOME));
        }}
        placeholder={t("segnapostoMembri")}
        spellCheck={false}
        autoComplete="off"
        aria-invalid={errore !== null || pieno || undefined}
        aria-describedby={`${id}-conto${errore ? ` ${id}-errore` : ""}`}
        className={errore || pieno ? "campo-pieno" : undefined}
      />
      <ContoRighe id={`${id}-conto`} n={n} massimo={MAX_MEMBRI} pieno={pieno} testo={t("massimoMembri", { max: MAX_MEMBRI })} />
      {errore && (
        <p className="tabu-errore" id={`${id}-errore`} role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          {errore}
        </p>
      )}
    </div>
  );
}

/** I membri delle due squadre dell'ultima partita, salvati sul telefono: il form si riempie da solo alla partita successiva. */
const CHIAVE_MEMBRI = "gdt-tabu-membri";
function leggiMembri(): [string, string] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CHIAVE_MEMBRI) ?? "null");
    if (Array.isArray(v) && typeof v[0] === "string" && typeof v[1] === "string") return [v[0], v[1]];
  } catch {
    /* niente memoria: il form parte vuoto */
  }
  return ["", ""];
}
function ricordaMembri(a: string, b: string) {
  try {
    localStorage.setItem(CHIAVE_MEMBRI, JSON.stringify([a, b]));
  } catch {
    /* niente memoria */
  }
}

function Configurazione({
  onAvvia,
}: {
  onAvvia: (nomi: [string, string], membri: Membri, giri: number, secondi: number) => void;
}) {
  const t = usaT(dizionari);
  const predefiniti: [string, string] = [t("squadraN", { n: 1 }), t("squadraN", { n: 2 })];
  const [a, setA] = useState(predefiniti[0]);
  const [b, setB] = useState(predefiniti[1]);
  const [ricordati] = useState(leggiMembri);
  const [membriA, setMembriA] = useState(ricordati[0]);
  const [membriB, setMembriB] = useState(ricordati[1]);
  const [giri, setGiri] = useState(5);
  const [secondi, setSecondi] = useState(60);
  // L'errore compare dopo «Inizia»; da lì si aggiorna mentre si correggono i campi.
  const [provato, setProvato] = useState(false);
  const idMembri = useId();
  const idCampo = (s: 0 | 1) => `${idMembri}-membri-${s}`;

  const nomi = nomiSquadre(a, b, predefiniti);
  const esito = validaMembri(membriA, membriB);
  const errore = provato && !esito.ok ? esito.errore : null;
  const erroreDi = (s: 0 | 1) => (errore && errore.squadra === s ? testoErrore(t, errore, nomi) : null);

  const conA = contaRighe(membriA);
  const conB = contaRighe(membriB);
  const conMembri = conA > 0 && conB > 0;
  const totale = t(conMembri ? "totaleManiGiocatori" : "totaleManiSquadre", {
    giocatori: conMembri ? conA + conB : 2,
    n: giri,
    mani: (conMembri ? conA + conB : 2) * giri,
  });

  function invia(e: FormEvent) {
    e.preventDefault();
    if (!esito.ok) {
      setProvato(true);
      document.getElementById(idCampo(esito.errore.squadra))?.focus();
      return;
    }
    ricordaMembri(membriA, membriB);
    onAvvia(nomi, esito.membri, giri, secondi);
  }

  return (
    <form className="schermata allineata" onSubmit={invia} noValidate>
      <CampoTesto label={t("primaSquadra")} maxLength={MAX_CARATTERI_NOME} value={a} onChange={setA} />
      <CampoMembri id={idCampo(0)} squadra={nomi[0]} valore={membriA} errore={erroreDi(0)} onCambia={setMembriA} />
      <CampoTesto label={t("secondaSquadra")} maxLength={MAX_CARATTERI_NOME} value={b} onChange={setB} />
      <CampoMembri id={idCampo(1)} squadra={nomi[1]} valore={membriB} errore={erroreDi(1)} onCambia={setMembriB} />
      <p className="suggerimento">{t("membriAiuto")}</p>
      <Selettore etichetta={t("giriCompleti")} valore={giri} min={1} max={10} passo={1} aiuto={totale} onCambia={setGiri} />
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
