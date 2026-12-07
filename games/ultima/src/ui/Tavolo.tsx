import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Bell, Bot, Copy, Handshake, History, Megaphone, RotateCcw, RotateCw, Scissors, SkipForward, Target } from "lucide-react";
import { dizionariCarte } from "@gdt/carte";
import { AzioniCompatte, BarraAzioni, FoglioCarte, MenuPartita, RegistroEventi, SchermataCarte, TavoloCarte, type AzioneTavolo, type PropsPostoGiocatore } from "@gdt/carte/tavolo";
import { Ventaglio } from "@gdt/carte/ventaglio";
import { usaT } from "@gdt/i18n";
import { dizionari } from "../locales";
import { COLORI, TAGLIO_MS, gruppiDellaMano, valoreGruppo, type Carta as DatiCarta, type Colore, type Evento } from "../logica";
import type { Vista } from "../online";
import { Carta, ICONA_COLORE, nomeCarta, nomeColore } from "./Carta";
import { impaginaMano } from "./impaginaMano";
import { conManoDiProva } from "./manoDiProva";
import { RiepilogoVarianti } from "./Varianti";

type T = ReturnType<typeof usaT<typeof dizionari.it>>;

/** Cosa può fare il tavolo: online passa dal server, offline dalla partita sul telefono. */
export interface Comandi {
  azione: (a: Record<string, unknown>) => void;
  /** Solo online: l'organizzatore sollecita chi è di turno. */
  sollecita?: () => void;
  /** Solo online: l'organizzatore vede «Simula mossa col bot». */
  conBot?: boolean;
  /** L'ultimo errore di una mossa, già tradotto: va nella banda dell'avviso sopra la mano. */
  errore?: string | null;
  /** Avviso sopra la mano (es. «Bot 1 sta pensando…»), già tradotto. */
  avviso?: string | null;
  /** Il contenuto del menu «⋯» (velocità dei bot, «Esci dalla partita»; online stanza e «Chiudi la partita»). */
  menu?: ReactNode;
}

function testoEvento(t: T, e: Evento, nome: (p: number) => string): string {
  switch (e.tipo) {
    case "nuovoRound":
      return t("ev_nuovoRound");
    case "gioca":
      return e.quante && e.quante > 1
        ? t("ev_giocaPiu", { nome: nome(e.posto), n: e.quante, carta: nomeCarta(t, e.carta, e.colore) })
        : t("ev_gioca", { nome: nome(e.posto), carta: nomeCarta(t, e.carta, e.colore) });
    case "pesca":
      return t("ev_pesca", { nome: nome(e.posto) });
    case "passa":
      return t("ev_passa", { nome: nome(e.posto) });
    case "salta":
      return t("ev_salta", { nome: nome(e.posto) });
    case "inverti":
      return t("ev_inverti");
    case "taglio":
      return t("ev_taglio", { nome: nome(e.posto), carta: nomeCarta(t, e.carta) });
    case "scambio":
      return t("ev_scambio", { nome: nome(e.posto), con: nome(e.con) });
    case "rotazione":
      return t("ev_rotazione");
    case "piu2":
      return e.quante ? t("ev_piu2Piu", { nome: nome(e.posto), n: e.quante }) : t("ev_piu2", { nome: nome(e.posto) });
    case "piu4":
      return t("ev_piu4", { nome: nome(e.posto) });
    case "cumulo":
      return t("ev_cumulo", { nome: nome(e.posto), n: e.quante });
    case "pescaCumulo":
      return t("ev_pescaCumulo", { nome: nome(e.posto), n: e.quante });
    case "sfida":
      return e.legale
        ? t("ev_sfidaPersa", { nome: nome(e.posto) })
        : t("ev_sfidaVinta", { nome: nome(e.posto), contro: nome(e.contro) });
    case "accetta":
      return t("ev_accetta", { nome: nome(e.posto) });
    case "coloreScelto":
      return t("ev_coloreScelto", { nome: nome(e.posto), colore: nomeColore(t, e.colore) });
    case "ultima":
      return t("ev_ultima", { nome: nome(e.posto) });
    case "beccato":
      return t("ev_beccato", { nome: nome(e.posto), chi: nome(e.chi) });
    case "bot":
      return t("ev_bot", { nome: nome(e.posto) });
    case "mazzoRimescolato":
      return t("ev_mazzoRimescolato");
    case "fineRound":
      return t("ev_fineRound", { nome: nome(e.posto), punti: e.punti });
  }
}

/** Mosse che chiudono l'effetto di uno scambio di mani (dopo, le righe non sono più evidenziate). */
const MOSSE = new Set(["gioca", "pesca", "passa", "accetta", "sfida", "pescaCumulo", "taglio", "nuovoRound"]);

/** Se l'ultima mossa è stata uno Scambio o una Rotazione: quali posti evidenziare. */
function maniCambiate(v: Vista): { tipo: "scambio" | "rotazione"; posti: number[] } | null {
  for (let i = v.eventi.length - 1; i >= 0; i--) {
    const e = v.eventi[i]!;
    if (e.tipo === "scambio") return { tipo: "scambio", posti: [e.posto, e.con] };
    if (e.tipo === "rotazione") return { tipo: "rotazione", posti: v.nomi.map((n) => n.posto) };
    if (MOSSE.has(e.tipo)) return null;
  }
  return null;
}

/**
 * Secondi rimasti per tagliare, contati dal momento in cui il telefono riceve la finestra
 * (il server tiene l'ora vera, con un secondo di tolleranza). 0 = finestra scaduta o assente.
 */
function useSecondiTaglio(taglio: Vista["taglio"]): number {
  const chiave = taglio ? `${taglio.posto}:${taglio.carta.id}` : null;
  const [restano, setRestano] = useState(0);
  useEffect(() => {
    if (!chiave) {
      setRestano(0);
      return;
    }
    const fine = Date.now() + TAGLIO_MS;
    const aggiorna = () => setRestano(Math.max(0, Math.ceil((fine - Date.now()) / 1000)));
    aggiorna();
    const id = setInterval(aggiorna, 250);
    return () => clearInterval(id);
  }, [chiave]);
  return restano;
}

/**
 * Le carte appena arrivate in mano (pescate, anche più d'una con un +2 o un cumulo), per evidenziarle.
 * Una mano tutta nuova (nuovo round, Scambio, Rotazione) non evidenzia niente. Se la carta è fuori
 * schermo la porta in vista.
 */
function useCarteNuove(mano: readonly DatiCarta[], radice: RefObject<HTMLElement>): Set<number> {
  const chiave = mano.map((c) => c.id).join(",");
  const precedenti = useRef<number[] | null>(null);
  const [nuove, setNuove] = useState<Set<number>>(() => new Set());
  useEffect(() => {
    const ids = mano.map((c) => c.id);
    const prima = precedenti.current;
    precedenti.current = ids;
    if (!prima) return;
    const viste = new Set(prima);
    const arrivate = ids.filter((id) => !viste.has(id));
    if (arrivate.length === 0) {
      // Ho giocato: restano evidenziate solo quelle ancora in mano.
      setNuove((n) => (n.size === 0 ? n : new Set(ids.filter((id) => n.has(id)))));
      return;
    }
    if (arrivate.length * 2 > ids.length || prima.length === 0) {
      setNuove(new Set());
      return;
    }
    setNuove(new Set(arrivate));
    // La carta nuova è sempre in vista: la mano non scorre più fuori dallo schermo (schermo intero), solo dentro di sé.
    const el = radice.current?.querySelector<HTMLElement>(`[data-carta="${arrivate[arrivate.length - 1]}"]`);
    el?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "auto" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiave]);
  return nuove;
}

export function Tavolo({ v, comandi }: { v: Vista; comandi: Comandi }) {
  const c = comandi;
  const t = usaT(dizionari);
  /** Un Jolly toccato: aspetta la scelta del colore. */
  const [jolly, setJolly] = useState<DatiCarta | null>(null);
  /** Uno Scambio con il colore già scelto: aspetta il giocatore con cui scambiare. */
  const [scambio, setScambio] = useState<{ carta: DatiCarta; colore: Colore } | null>(null);
  /** «Più carte»: null = modalità spenta; altrimenti gli id delle carte identiche scelte. */
  const [gruppo, setGruppo] = useState<{ ids: number[] } | null>(null);
  const schermoBasso = usaSchermoBasso();
  const nome = (p: number | null) => v.nomi.find((n) => n.posto === p)?.nome ?? "";
  const manoRef = useRef<HTMLDivElement>(null);
  const manoVista = conManoDiProva(v.mano);
  const nuove = useCarteNuove(manoVista, manoRef);
  const turno = v.turno;
  const giocabili = new Set(v.giocabili);
  const inRound = v.fase === "partita" && v.fineRound === null;
  const sfidaIo = inRound && v.mioTurno && v.sfida !== null;

  // Se il turno passa, la scelta del colore in sospeso non vale più.
  useEffect(() => {
    if (!v.mioTurno) {
      setJolly(null);
      setScambio(null);
      setGruppo(null);
    }
  }, [v.mioTurno]);

  const gruppiMano = v.config.varianti.piuUguali && v.mioTurno && !v.haPescato && !sfidaIo ? gruppiDellaMano(v.mano, v.giocabili) : [];
  const idsInGruppi = new Set(gruppiMano.flat().map((c) => c.id));
  const scelte = gruppo ? gruppo.ids.map((id) => v.mano.find((c) => c.id === id)).filter((c): c is DatiCarta => c !== undefined) : [];
  const valoreScelto = scelte[0] ? valoreGruppo(scelte[0]) : null;
  // Le carte del gruppo sono identiche: o sono tutte giocabili o nessuna. La prima va in cima.
  const cima = scelte.find((c) => giocabili.has(c.id)) ?? null;
  const toccaInGruppo = (carta: DatiCarta) => {
    if (!gruppo) return;
    const dentro = gruppo.ids.includes(carta.id);
    if (!dentro && (!idsInGruppi.has(carta.id) || (valoreScelto !== null && valoreGruppo(carta) !== valoreScelto))) return;
    setGruppo({ ids: dentro ? gruppo.ids.filter((x) => x !== carta.id) : [...gruppo.ids, carta.id] });
  };
  const calaGruppo = () => {
    if (!cima || scelte.length < 2) return;
    c.azione({ tipo: "gioca", carta: cima.id, insieme: scelte.filter((x) => x.id !== cima.id).map((x) => x.id) });
    setGruppo(null);
  };

  const tocca = (carta: DatiCarta) => {
    if (gruppo) return toccaInGruppo(carta);
    if (!v.mioTurno || !giocabili.has(carta.id)) return;
    if (carta.tipo === "jolly" || carta.tipo === "piu4" || carta.tipo === "scambio" || carta.tipo === "rotazione") setJolly(carta);
    else c.azione({ tipo: "gioca", carta: carta.id });
  };
  const giocaJolly = (colore: Colore) => {
    if (jolly?.tipo === "scambio") setScambio({ carta: jolly, colore });
    else if (jolly) c.azione({ tipo: "gioca", carta: jolly.id, colore });
    setJolly(null);
  };

  const stato = (() => {
    if (v.fase === "fine") return v.vincitore === v.io ? t("haiVintoPartita") : t("haVintoPartita", { nome: nome(v.vincitore) });
    if (v.fase === "fineRound" && v.fineRound) return v.fineRound.vincitore === v.io ? t("haiVintoRound") : t("haVintoRound", { nome: nome(v.fineRound.vincitore) });
    return v.mioTurno ? t("toccaATe") : t("toccaANome", { nome: nome(turno) });
  })();

  const turnoGiocatore = v.nomi.find((n) => n.posto === turno);
  /** Cosa fare adesso, nel titolo della mano (al posto di «Tocca a te» in alto). Le richieste speciali hanno il loro riquadro. */
  const compito =
    !inRound || !v.mioTurno
      ? undefined
      : v.haPescato
        ? { breve: t("compitoDopoPescaBreve"), lungo: t("compitoDopoPesca") }
        : { breve: t("compitoGiocaBreve"), lungo: t("compitoGioca") };
  const aperte = v.ultime.filter((u) => !u.dichiarata && u.posto !== v.io);
  const ultimaAperta = aperte[0] ?? null;
  const mia = v.ultime.find((u) => u.posto === v.io);
  const possoDirUltima = inRound && v.io !== null && mia !== undefined && !mia.dichiarata;
  const cumuloIo = inRound && v.mioTurno && v.cumulo !== null && v.cumulo.posto === v.io ? v.cumulo : null;
  const conPiu2 = cumuloIo !== null && v.giocabili.length > 0;
  const posso = inRound && v.io !== null;
  // Mazzo e scarti da rimescolare finiti: non si pesca, si gioca una carta o si passa.
  const mazzoVuoto = !v.puoPescare;
  const cambiate = inRound ? maniCambiate(v) : null;
  const secondiTaglio = useSecondiTaglio(inRound ? v.taglio : null);
  const tagliabili = secondiTaglio > 0 ? v.mano.filter((x) => v.puoTagliare.includes(x.id)) : [];
  const tc = usaT(dizionariCarte);
  const n = v.nomi.length;
  const rif = v.io ?? -1;
  // Gli altri in senso orario, a partire da chi siede dopo di me (chi guarda senza giocare li vede tutti).
  const posti: PropsPostoGiocatore[] = [...v.nomi]
    .filter((x) => x.posto !== v.io)
    .sort((a, b) => ((a.posto - rif + n) % n || n) - ((b.posto - rif + n) % n || n))
    .map((x) => ({
      nome: x.nome,
      carte: x.carte,
      diTurno: inRound && turno === x.posto,
      collegato: x.collegato,
      punti: v.config.modo === "punti" ? t("puntiTot", { n: x.punti }) : undefined,
    }));
  const azioni: AzioneTavolo[] = [];
  /** Passa, «Ultima!» e «Beccato»: stanno nella riga della mano (sul telefono solo icone) così si vedono sempre. */
  const azioniMano: AzioneTavolo[] = [];
  if (posso) {
    if (v.mioTurno && (v.haPescato || mazzoVuoto) && !sfidaIo && !cumuloIo && !v.sceltaColore)
      azioniMano.push({ id: "passa", etichetta: t("passa"), icona: <SkipForward size={18} />, soloIconaStretto: true, variante: "primaria", onTocca: () => c.azione({ tipo: "passa" }) });
    if (possoDirUltima)
      azioniMano.push({ id: "ultima", etichetta: t("ultima"), icona: <Megaphone size={18} />, soloIconaStretto: true, variante: "primaria", onTocca: () => c.azione({ tipo: "ultima" }) });
    for (const u of aperte)
      azioniMano.push({
        id: `beccato-${u.posto}`,
        etichetta: t("beccato", { nome: nome(u.posto) }),
        icona: <Target size={18} />,
        soloIconaStretto: true,
        variante: "pericolo",
        descrittaDa: "ul-beccato-aiuto",
        onTocca: () => c.azione({ tipo: "beccato", posto: u.posto }),
      });
  }
  // «Sollecita» e «Simula mossa col bot» sono dell'organizzatore: stanno nel menu «⋯», come in Burraco e Scopa.
  if (inRound && v.host && c.conBot && turnoGiocatore) {
    if (c.sollecita) azioni.push({ id: "sollecita", etichetta: t("sollecita", { nome: turnoGiocatore.nome }), icona: <Bell size={18} />, piena: true, onTocca: c.sollecita });
    azioni.push({
      id: "bot",
      etichetta: t("botMossa", { nome: turnoGiocatore.nome }),
      icona: <Bot size={18} />,
      piena: true,
      descrittaDa: "ul-bot-aiuto",
      onTocca: () => c.azione({ tipo: "mossaBot", posto: turnoGiocatore.posto }),
    });
  }
  const nessunaGiocabile = v.mioTurno && !sfidaIo && !v.sceltaColore && giocabili.size === 0;

  // Telefono girato (basso): i posti degli avversari tutti in una riga sopra, come in Burraco, così il centro ha tutta la larghezza.
  const tavoloBasso = schermoBasso;
  const testata = (
    <div className="ul-testata">
      <div className="ul-testata-info">
        <p className="ul-sotto">
          {t("round", { n: v.round })} · {v.config.modo === "singolo" ? t("riepilogoSingolo") : t("riepilogoPunti", { soglia: v.config.soglia })}
        </p>
        <RiepilogoVarianti varianti={v.config.varianti} />
      </div>
      <p className={`ul-stato${inRound && v.mioTurno ? " cg-solo-lettore" : ""}`} role="status" aria-live="polite">
        {stato}
      </p>
      <span className="ul-testata-menu">
        <MenuPartita titolo={t("eventiTitolo")} etichetta={t("eventiTitolo")} icona={<History size={22} strokeWidth={2} aria-hidden="true" />}>
          <RegistroEventi senzaAccordion voci={v.eventi.map((e) => testoEvento(t, e, nome))} massimo={v.eventi.length} />
        </MenuPartita>
        {(c.menu || azioni.length > 0) && (
          <MenuPartita titolo={t("menuTitolo")} etichetta={t("menuPartita")}>
            {azioni.length > 0 && (
              <div className="ul-menu-organizzatore">
                <BarraAzioni azioni={azioni} />
                {azioni.some((x) => x.id === "bot") && (
                  <p className="muted" id="ul-bot-aiuto">
                    {t("botAiuto")}
                  </p>
                )}
              </div>
            )}
            {c.menu}
          </MenuPartita>
        )}
      </span>
    </div>
  );

  // Fine round e fine partita: classifica e «Prossimo round» sono una pagina normale che scorre.
  if (!inRound) {
    return (
      <section className="schermata allineata ul-tavolo">
        <p className="ul-stato" role="status" aria-live="polite">
          {stato}
        </p>
        <p className="muted" style={{ margin: 0, textAlign: "center" }}>
          {t("round", { n: v.round })} · {v.config.modo === "singolo" ? t("riepilogoSingolo") : t("riepilogoPunti", { soglia: v.config.soglia })}
        </p>
        <FineRound c={c} v={v} nome={nome} />
        {posti.length > 0 && <TavoloCarte posti={posti} />}
        {c.menu && <div className="ul-fine-menu">{c.menu}</div>}
      </section>
    );
  }

  const tavolo = (
    <div className="cg-tavolo-pieno ul-tavolo-schermata">
      <TavoloCarte posti={posti} disposizione={tavoloBasso ? "sopra" : "intorno"}>
        <div className="ul-centro">
          {v.scoperta && <Carta carta={v.scoperta} t={t} colore={v.colore} grande />}
          <button
            type="button"
            className="ul-mazzo"
            disabled={!(v.mioTurno && !v.haPescato && !sfidaIo && !v.sceltaColore && !cumuloIo && v.puoPescare)}
            aria-label={v.puoPescare ? t("pescaAria", { n: v.mazzo }) : t("pescaVuotoAria")}
            onClick={() => c.azione({ tipo: "pesca" })}
          >
            <span>{t("pesca")}</span>
            <span>{v.cumulo ? t("mazzoConCumulo", { n: v.mazzo, c: v.cumulo.quante }) : t("mazzo", { n: v.mazzo })}</span>
          </button>
          {/* Il colore in corso si legge già sulla carta scoperta (bordo, simbolo e nome): qui solo il verso, e l'attesa del colore. */}
          <div className="ul-info">
            {!v.colore && <span className="muted">{t("aspettoColore", { nome: nome(turno) })}</span>}
            <span className="muted ul-verso">
              {v.verso === 1 ? <RotateCw size={16} aria-hidden="true" /> : <RotateCcw size={16} aria-hidden="true" />}
              {t("verso", { verso: v.verso === 1 ? t("versoOrario") : t("versoAntiorario") })}
            </span>
          </div>
        </div>
      </TavoloCarte>
    </div>
  );

  /**
   * Un solo avviso alla volta, in una banda sopra la mano (decisione 7 del piano): il più urgente vince.
   * Quelli che chiedono una scelta hanno i loro pulsanti nella banda; il colore del Jolly e il bersaglio dello Scambio,
   * che si possono annullare, sono invece un foglio dal basso (`fogli`).
   */
  const banda: ReactNode = (() => {
    if (c.errore)
      return (
        <p className="errore" role="alert">
          {c.errore}
        </p>
      );
    if (sfidaIo && v.sfida)
      return (
        <div className="ul-banda">
          <h3>{t("sfidaTitolo")}</h3>
          <p>{t("sfidaTesto", { nome: nome(v.sfida.contro), colore: v.colore ? nomeColore(t, v.colore) : "" })}</p>
          {v.sfida.sospetto && <p>{t("sfidaSospetto", { nome: nome(v.sfida.contro) })}</p>}
          <p className="muted ul-banda-nota">{t("sfidaRegola")}</p>
          <div className="ul-azioni">
            <button className="btn" onClick={() => c.azione({ tipo: "sfida" })}>
              {t("sfida")}
            </button>
            <button className="btn primario" onClick={() => c.azione({ tipo: "accetta" })}>
              {t("accetta")}
            </button>
          </div>
        </div>
      );
    if (cumuloIo)
      return (
        <div className="ul-banda">
          <h3>{t("cumuloTitolo")}</h3>
          <p>{cumuloIo.da === null ? t("cumuloTestoPrima", { n: cumuloIo.quante }) : t("cumuloTesto", { nome: nome(cumuloIo.da), n: cumuloIo.quante })}</p>
          <p className="muted ul-banda-nota">{conPiu2 ? t("cumuloAiuto") : t("cumuloNessun2")}</p>
          <div className="ul-azioni">
            <button className="btn primario" onClick={() => c.azione({ tipo: "pescaCumulo" })}>
              {t("cumuloPesca", { n: cumuloIo.quante })}
            </button>
          </div>
        </div>
      );
    if (v.sceltaColore)
      return (
        <div className="ul-banda">
          <h3>{t("scegliColoreTitolo")}</h3>
          <p className="ul-banda-nota">{t("scegliColoreTesto")}</p>
          <SceltaColore t={t} onScegli={(colore) => c.azione({ tipo: "scegliColore", colore })} />
        </div>
      );
    if (v.taglio && secondiTaglio > 0)
      return (
        <div className="ul-banda ul-taglio">
          <div
            className="ul-taglio-barra"
            role="progressbar"
            aria-label={t("tagliaBarra")}
            aria-valuemin={0}
            aria-valuemax={TAGLIO_MS / 1000}
            aria-valuenow={secondiTaglio}
            aria-valuetext={t("tagliaFinestra", { n: secondiTaglio })}
          >
            <span key={`${v.taglio.posto}:${v.taglio.carta.id}`} />
          </div>
          {tagliabili.length > 0 ? (
            <>
              <p className="muted ul-banda-nota" id="ul-taglia-aiuto">
                {t("tagliaAiuto")} {t("tagliaFinestra", { n: secondiTaglio })}
              </p>
              <div className="ul-azioni">
                {tagliabili.map((x) => (
                  <button key={x.id} className="btn primario" aria-describedby="ul-taglia-aiuto" onClick={() => c.azione({ tipo: "taglia", carta: x.id })}>
                    <Scissors size={18} aria-hidden="true" /> {t("tagliaBtn", { carta: nomeCarta(t, x) })}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="muted ul-banda-nota">{t("tagliaAltri", { carta: nomeCarta(t, v.taglio.carta), nome: nome(v.taglio.posto), n: secondiTaglio })}</p>
          )}
        </div>
      );
    if (gruppo)
      return (
        <div className="ul-banda ul-gruppo">
          <p className="muted ul-banda-nota" role="status">
            {scelte.length === 0 || !scelte[0]
              ? t("piuCarteAiuto")
              : scelte.length < 2
                ? t("piuCarteNessuna")
                : t("piuCarteBarraAria", { n: scelte.length, carta: nomeCarta(t, scelte[0]) })}
          </p>
          <div className="ul-azioni">
            <button type="button" className="btn primario" disabled={!cima || scelte.length < 2} onClick={calaGruppo}>
              {t("piuCarteCala", { n: scelte.length })}
            </button>
            <button type="button" className="btn" onClick={() => setGruppo(null)}>
              {t("annulla")}
            </button>
          </div>
        </div>
      );
    // Solo una riga di testo: la più utile in questo momento.
    const testo =
      c.avviso ??
      (v.cumulo && !cumuloIo ? t("inAttesaCumulo", { nome: nome(v.cumulo.posto), n: v.cumulo.quante }) : null) ??
      (v.sfida && !sfidaIo ? t("inAttesaSfida", { nome: nome(turno) }) : null) ??
      (v.io !== null && turnoGiocatore && !turnoGiocatore.collegato && v.io !== turno ? t("inAttesaDi", { nome: turnoGiocatore.nome }) : null) ??
      (posso && ultimaAperta ? t("beccatoAiuto", { nome: nome(ultimaAperta.posto) }) : null) ??
      (v.mioTurno && v.haPescato ? t("hoPescato") : null) ??
      (nessunaGiocabile && !v.haPescato ? (mazzoVuoto ? t("mazzoVuotoPassa") : t("nessunaGiocabile")) : null) ??
      (mia?.dichiarata ? t("ultimaDetto") : null) ??
      (cambiate ? (cambiate.tipo === "rotazione" ? t("maniPassate") : t("ev_scambio", { nome: nome(cambiate.posti[0]!), con: nome(cambiate.posti[1]!) })) : null);
    if (!testo) return null;
    const informativo = testo === c.avviso || (v.cumulo !== null && !cumuloIo) || (v.sfida !== null && !sfidaIo);
    const aiutoBeccato = posso && ultimaAperta && testo === t("beccatoAiuto", { nome: nome(ultimaAperta.posto) });
    return (
      <p className={informativo ? "avviso" : "muted ul-aiuto"} role="status" id={aiutoBeccato ? "ul-beccato-aiuto" : undefined}>
        {testo}
      </p>
    );
  })();

  // Colore del Jolly (e delle carte che lo chiedono) e bersaglio dello Scambio: un foglio dal basso, che si annulla.
  const fogli = (
    <>
      {jolly && (
        <FoglioCarte titolo={t("sceltaColoreCarta")} onChiudi={() => setJolly(null)}>
          <SceltaColore t={t} onScegli={giocaJolly} />
        </FoglioCarte>
      )}
      {scambio && (
        <FoglioCarte titolo={t("scambioTitolo")} onChiudi={() => setScambio(null)}>
          <p className="muted">{t("scambioTesto")}</p>
          <div className="ul-bersagli">
            {v.nomi
              .filter((x) => x.posto !== v.io)
              .map((x) => (
                <button
                  key={x.posto}
                  type="button"
                  className="btn"
                  onClick={() => {
                    c.azione({ tipo: "gioca", carta: scambio.carta.id, colore: scambio.colore, scambiaCon: x.posto });
                    setScambio(null);
                  }}
                >
                  <Handshake size={18} aria-hidden="true" /> {t("scambioCon", { nome: x.nome, n: x.carte })}
                </button>
              ))}
          </div>
        </FoglioCarte>
      )}
    </>
  );

  const mano =
    v.io !== null ? (
      <section className={`cg-mano${v.mioTurno ? " cg-mano-turno" : ""}`} aria-label={t("tuaMano")}>
        <div className="cg-mano-testa">
          {compito ? (
            <h3 className="cg-mano-titolo" aria-label={tc("manoTitoloCompito", { compito: compito.lungo })}>
              <span className="cg-solo-stretto" aria-hidden="true">
                {tc("manoTitoloCompito", { compito: compito.breve })}
              </span>
              <span className="cg-solo-largo" aria-hidden="true">
                {tc("manoTitoloCompito", { compito: compito.lungo })}
              </span>
            </h3>
          ) : (
            <h3 className="cg-mano-titolo cg-mano-titolo-riposo">{tc("manoTitolo")}</h3>
          )}
          {gruppiMano.length > 0 && !gruppo && (
            <button type="button" className="btn ul-piu-carte" onClick={() => setGruppo({ ids: [] })}>
              <Copy size={18} aria-hidden="true" /> <span className="ul-piu-carte-testo">{t("piuCarteBtn")}</span>
            </button>
          )}
          {azioniMano.length > 0 && <AzioniCompatte azioni={azioniMano} etichetta={t("azioniMano")} />}
        </div>
        <Ventaglio
          className="ul-mano"
          role="group"
          aria-label={t("tuaMano")}
          rif={manoRef}
          righe={impaginaMano(manoVista)}
          chiaveCarta={(carta) => carta.id}
          carta={(carta) => {
            const dentro = gruppo?.ids.includes(carta.id) ?? false;
            const spenta = gruppo
              ? !dentro && (!idsInGruppi.has(carta.id) || (valoreScelto !== null && valoreGruppo(carta) !== valoreScelto))
              : !v.mioTurno || !giocabili.has(carta.id);
            const tagliabile = !gruppo && tagliabili.includes(carta);
            return (
              <Carta
                carta={carta}
                t={t}
                compatta
                idCarta={carta.id}
                nuova={nuove.has(carta.id)}
                onClick={() => tocca(carta)}
                spenta={spenta && !tagliabile}
                scelta={gruppo ? dentro : undefined}
                tagliabile={tagliabile}
              />
            );
          }}
        />
        <p className="cg-mano-stato">{tc("manoCarteInMano", { n: manoVista.length })}</p>
      </section>
    ) : undefined;

  return (
    <SchermataCarte
      className="ul-schermata"
      // Su schermo orizzontale alto la mano sta sotto il tavolo, a tutta larghezza: il centro del tavolo è piccolo (due carte).
      orizzontale="impilata"
      testata={testata}
      tavolo={tavolo}
      avviso={banda ?? undefined}
      mano={mano}
      fogli={fogli}
    />
  );
}

/** Telefono girato: schermo orizzontale e basso (sotto i 30rem). Hook: va chiamato a ogni render. */
function usaSchermoBasso(): boolean {
  const q = "(min-aspect-ratio: 4/3) and (max-height: 30rem)";
  const mq = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(q) : null);
  const [si, setSi] = useState(() => mq()?.matches ?? false);
  useEffect(() => {
    const m = mq();
    if (!m) return;
    const aggiorna = () => setSi(m.matches);
    aggiorna();
    m.addEventListener("change", aggiorna);
    return () => m.removeEventListener("change", aggiorna);
  }, []);
  return si;
}

/** Quattro pulsanti grandi: colore, simbolo e nome (il colore non è l'unico segnale). */
function SceltaColore({ t, onScegli }: { t: T; onScegli: (c: Colore) => void }) {
  return (
    <div className="ul-colori">
      {COLORI.map((colore) => {
        const Icona = ICONA_COLORE[colore];
        return (
          <button key={colore} type="button" className={`btn ul-${colore}`} onClick={() => onScegli(colore)}>
            <Icona size={22} aria-hidden="true" /> {nomeColore(t, colore)}
          </button>
        );
      })}
    </div>
  );
}

function FineRound({ c, v, nome }: { c: Comandi; v: Vista; nome: (p: number | null) => string }) {
  const t = usaT(dizionari);
  const fine = v.fase === "fine";
  const ordinati = [...v.nomi].sort((a, b) => b.punti - a.punti);
  return (
    <div className="ul-avviso">
      <h3>{fine ? t("fineTitolo") : t("fineRoundTitolo")}</h3>
      {v.fineRound && (
        <p>
          {t("ev_fineRound", { nome: nome(v.fineRound.vincitore), punti: v.fineRound.punti })}
        </p>
      )}
      {v.config.modo === "punti" && (
        <>
          <h4 style={{ margin: 0 }}>{t("classifica")}</h4>
          <ol className="ul-classifica" style={{ listStyle: "none" }}>
            {ordinati.map((n) => (
              <li key={n.posto} className={n.posto === v.vincitore || (!fine && n.posto === v.fineRound?.vincitore) ? "ul-vincitore" : undefined}>
                <span>{n.nome}</span>
                <span>
                  {t("puntiTot", { n: n.punti })}
                  {n.puntiInMano ? ` · ${t("inManoRestano", { n: n.puntiInMano })}` : ""}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
      {v.host && (
        <button className="btn primario" onClick={() => c.azione({ tipo: fine ? "ricomincia" : "prossimoRound" })}>
          {fine ? t("ricomincia") : t("prossimoRound")}
        </button>
      )}
      {!v.host && <p className="muted">{fine ? t("aspettoRicomincia") : t("aspettoProssimo")}</p>}
    </div>
  );
}
