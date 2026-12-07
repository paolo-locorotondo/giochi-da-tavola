import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDownToLine, Bell, Bot, History, Layers, Plus, X } from "lucide-react";
import { CARTE_PER_RIGA, CartaGrafica, Mano, Ventaglio, dizionariCarte, impaginaMano, nomeCarta, type OrdineMano } from "@gdt/carte";
import { AzioniCompatte, BarraAzioni, MenuPartita, RegistroEventi, RiquadroDettaglio, SchermataCarte, TavoloCarte, ZonaCarte, ZonaCombinazioni, usaSchermataDivisa, type AzioneTavolo, type PropsPostoGiocatore } from "@gdt/carte/tavolo";
import { usaT } from "@gdt/i18n";
import { dizionari } from "../locales";
import { valorePunti, type Carta } from "../carte";
import { attacca, bonusBurraco, burraco, leggi, puntiCarte, type Combinazione, type Interpretazione } from "../combinazioni";
import { avanza, type Evento } from "../logica";
import type { Vista } from "../online";

type T = ReturnType<typeof usaT<typeof dizionari.it>>;
type TC = ReturnType<typeof usaT<typeof dizionariCarte.it>>;

/** Cosa può fare il tavolo: online passa dal server, offline dalla partita sul telefono. */
export interface Comandi {
  azione: (a: Record<string, unknown>) => void;
  /** Solo online: l'organizzatore sollecita chi è di turno. */
  sollecita?: () => void;
  /** Solo online: l'organizzatore vede «Simula mossa col bot». */
  conBot?: boolean;
  /** L'ultimo errore di una mossa, già tradotto: si mostra vicino alle azioni, dove si guarda. */
  errore?: string | null;
  /** Avvisi sopra la mano (es. «Bot 1 sta giocando…»): una riga, già tradotta. */
  avviso?: string | null;
  /** Il contenuto del menu «⋯» (velocità dei bot, «Esci dalla partita», stanza e codice…): lo compone chi mostra il tavolo. */
  menu?: ReactNode;
}

const CHIAVE_ORDINE = "gdt.burraco.ordine";
function leggiOrdine(): OrdineMano {
  try {
    return localStorage.getItem(CHIAVE_ORDINE) === "valore" ? "valore" : "seme";
  } catch {
    return "seme";
  }
}
function scriviOrdine(o: OrdineMano) {
  try {
    localStorage.setItem(CHIAVE_ORDINE, o);
  } catch {
    /* niente memoria: si riparte per seme */
  }
}

/** Indice breve di una posizione di scala: A, 2…10, J, Q, K, A. */
function indice(tc: TC, pos: number): string {
  if (pos === 1 || pos === 14) return tc("indiceAsso");
  if (pos === 11) return tc("indiceFante");
  if (pos === 12) return tc("indiceRegina");
  if (pos === 13) return tc("indiceRe");
  return String(pos);
}

function nomeValore(tc: TC, v: number): string {
  return tc(`valoreF_${v}` as Parameters<TC>[0]);
}

function titoloComb(t: T, tc: TC, c: Interpretazione): string {
  if (c.tipo === "tris") return t("trisDi", { valore: nomeValore(tc, c.posate[0]!.come) });
  return t("scalaDi", { seme: tc(`seme_${c.seme}` as Parameters<TC>[0]) });
}

function testoAnteprima(t: T, tc: TC, l: Interpretazione): string {
  const punti = l.posate.reduce((s, p) => s + valorePunti(p.carta), 0);
  if (l.tipo === "tris") return t("anteprimaTris", { valore: nomeValore(tc, l.posate[0]!.come), punti });
  return t("anteprimaScala", {
    seme: tc(`seme_${l.seme}` as Parameters<TC>[0]),
    da: indice(tc, l.posate[0]!.come),
    a: indice(tc, l.posate[l.posate.length - 1]!.come),
    punti,
  });
}

function testoEvento(t: T, tc: TC, e: Evento, nome: (p: number) => string): string {
  switch (e.tipo) {
    case "nuovaMano":
      return t("ev_nuovaMano", { n: e.mano });
    case "pesca":
      return t("ev_pesca", { nome: nome(e.posto) });
    case "pila":
      return t("ev_pila", { nome: nome(e.posto), n: e.carte });
    case "cala":
      return t("ev_cala", { nome: nome(e.posto), nuove: e.nuove, attaccate: e.attaccate });
    case "scarta":
      return t("ev_scarta", { nome: nome(e.posto), carta: nomeCarta(tc, e.carta) });
    case "pozzetto":
      return t(e.diretta ? "ev_pozzettoDiretta" : "ev_pozzettoScarto", { nome: nome(e.posto) });
    case "burraco":
      return t("ev_burraco", { nome: nome(e.posto), tipo: t(`tipoBurraco_${e.tipoBurraco}` as Parameters<T>[0]) });
    case "chiusura":
      return t("ev_chiusura", { nome: nome(e.posto) });
    case "fineTallone":
      return t("ev_fineTallone");
    case "stallo":
      return t("ev_stallo");
    case "bot":
      return t("ev_bot", { nome: nome(e.posto) });
  }
}

export function Tavolo({ v, comandi }: { v: Vista; comandi: Comandi }) {
  const c = comandi;
  const t = usaT(dizionari);
  const tc = usaT(dizionariCarte);
  const [scelte, setScelte] = useState<number[]>([]);
  const [confermaChiusura, setConfermaChiusura] = useState(false);
  const nome = (p: number | null) => v.nomi.find((n) => n.posto === p)?.nome ?? "";
  const inMano = v.fase === "partita" && v.fineMano === null;
  const gioca = inMano && v.mioTurno && v.fasePasso === "giocare";
  const pesca = inMano && v.mioTurno && v.fasePasso === "pescare";
  const mia = v.miaSquadra;

  // Le carte scelte che non sono più in mano (calate, scartate) escono dalla scelta.
  const idsMano = useMemo(() => new Set(v.carte.map((x) => x.id)), [v.carte]);
  useEffect(() => {
    setScelte((s) => (s.every((id) => idsMano.has(id)) ? s : s.filter((id) => idsMano.has(id))));
  }, [idsMano]);
  useEffect(() => {
    if (!gioca) setConfermaChiusura(false);
  }, [gioca, scelte]);

  // Carte appena arrivate (pescata, monte, pozzetto): evidenziate finché non cambia di nuovo la mano.
  const precedenti = useRef<Set<number> | null>(null);
  const [nuove, setNuove] = useState<number[]>([]);
  const [avvisoPozzetto, setAvvisoPozzetto] = useState<number | null>(null);
  /** La combinazione aperta nel riquadro di dettaglio (toccando la sua colonna sul tavolo). */
  const [aperta, setAperta] = useState<number | null>(null);
  const chiudiDettaglio = useCallback(() => setAperta(null), []);
  /** Conferma aperta sul tavolo dopo aver toccato il mazzo o gli scarti. */
  const [conferma, setConferma] = useState<"mazzo" | null>(null);
  /** Il riquadro con tutta la pila degli scarti (pulsante «i»). */
  const [vediScarti, setVediScarti] = useState(false);
  /** Dai 30rem (e sul PC) mazzo e scarti sono grandi come la mano; sul telefono più piccoli, per stare in riga con i pozzetti. */
  /** Schermo orizzontale alto: griglia 2×2, mazzo, scarti e pozzetti in basso a sinistra accanto alla mano; il tavolo in
   *  alto ha posti e combinazioni (Loro a sinistra, Noi a destra, sopra la mano). Hook: va chiamato a ogni render. */
  const divisa = usaSchermataDivisa();
  const [larga, setLarga] = useState(() => typeof window === "undefined" || !window.matchMedia || window.matchMedia("(min-width: 30rem)").matches);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 30rem)");
    const aggiorna = () => setLarga(mq.matches);
    mq.addEventListener("change", aggiorna);
    return () => mq.removeEventListener("change", aggiorna);
  }, []);
  const chiudiScarti = useCallback(() => setVediScarti(false), []);
  useEffect(() => {
    const prima = precedenti.current;
    precedenti.current = idsMano;
    if (!prima) return;
    const arrivate = v.carte.filter((x) => !prima.has(x.id)).map((x) => x.id);
    if (arrivate.length > 0) setNuove(arrivate);
    else if (v.carte.length < prima.size) setNuove([]);
    setAvvisoPozzetto(arrivate.length >= 11 && v.eventi.at(-1)?.tipo === "pozzetto" ? arrivate.length : null);
  }, [idsMano]); // eslint-disable-line react-hooks/exhaustive-deps

  const carteScelte = scelte.map((id) => v.carte.find((x) => x.id === id)).filter((x): x is Carta => x !== undefined);
  const lettura = carteScelte.length >= 3 ? leggi(carteScelte) : null;
  const ultimaCarta = v.carte.length === 1;
  const sqPresa = mia !== null && v.squadre[mia - 1]!.pozzettoPreso;
  const unaScelta = carteScelte.length === 1 ? carteScelte[0]! : null;
  const chiudeScartando = gioca && unaScelta !== null && ultimaCarta && sqPresa;
  /** Dopo il pozzetto, attaccando resterebbe una sola carta in mano e la squadra non ha ancora un burraco: non si può chiudere. */
  const restaUnaSenzaBurraco = gioca && sqPresa && carteScelte.length > 0 && v.carte.length - carteScelte.length === 1 && !v.combinazioni.some((x) => x.squadra === mia && burraco(x) !== null);

  const mie = v.combinazioni.filter((x) => x.squadra === mia);
  /** Punti delle carte calate in questa mano (non quelli della partita). */
  const puntiMano = (lista: readonly Combinazione[]) => lista.reduce((s, x) => s + puntiCarte(x.posate), 0);

  const stato = (() => {
    if (v.fase === "fine") return t("fineTitolo");
    if (v.fase === "fineMano") return t("fineManoTitolo");
    // Quando tocca a me lo dice la mia mano (con cosa fare): qui resta il nome di chi gioca solo per gli altri turni.
    if (v.mioTurno) return v.fasePasso === "pescare" ? t("toccaATePesca") : t("toccaATeGioca");
    return t("toccaANome", { nome: nome(v.turno) });
  })();
  /** Posso ancora calare o attaccare qualcosa? Lo dice il server (regole di chiusura comprese): se no, resta lo scarto. */
  const possoCalare = gioca && v.possoCalare;
  const compito =
    !inMano || !v.mioTurno
      ? undefined
      : pesca
        ? { breve: t("compitoPescaBreve"), lungo: t("compitoPesca") }
        : possoCalare
          ? { breve: t("compitoGiocaBreve"), lungo: t("compitoGioca") }
          : { breve: t("compitoScartaBreve"), lungo: t("compitoScarta") };

  const nomeSquadra = (sq: number) =>
    mia !== null ? (sq === mia ? t("noi") : t("loro")) : v.nomi.filter((n) => n.squadra === sq).map((n) => n.nome).join(" · ");

  const cala = () => {
    if (carteScelte.length === 0) return;
    c.azione({ tipo: "cala", gruppi: [{ carte: scelte }] });
  };
  const attaccaA = (comb: Combinazione) => c.azione({ tipo: "cala", gruppi: [{ carte: scelte, su: comb.id }] });
  const scarta = () => {
    if (!unaScelta) return;
    if (chiudeScartando && !confermaChiusura) {
      setConfermaChiusura(true);
      return;
    }
    setConfermaChiusura(false);
    c.azione({ tipo: "scarta", carta: unaScelta.id });
  };
  const prendi = () => c.azione(v.pilaBloccata ? { tipo: "prendiPila", gruppo: scelte } : { tipo: "prendiPila" });

  const turnoGiocatore = v.nomi.find((n) => n.posto === v.turno);
  const possoPescare = pesca;
  const possoPrendere = pesca && v.possoPrendere && (!v.pilaBloccata || scelte.length === 2);
  // La conferma sparisce se non è più il momento (turno passato, scelta cambiata).
  useEffect(() => {
    if (conferma === "mazzo" && !possoPescare) setConferma(null);
  }, [conferma, possoPescare]);
  const attaccabili = gioca && carteScelte.length > 0 ? mie.filter((x) => attacca(x, carteScelte) !== null) : [];
  const colonne = (lista: readonly Combinazione[]) => lista.map((x) => x.posate.map((p) => p.carta));
  const nomeComb = (x: Combinazione) => {
    const b = burraco(x);
    return `${titoloComb(t, tc, x)}${b ? ` · ${t(`burraco_${b}`)}` : ""}`;
  };
  const etichettaGruppo = (lista: readonly Combinazione[]) => (i: number) => {
    const x = lista[i]!;
    const base = t("combAria", { nome: nomeComb(x), n: x.posate.length });
    return attaccabili.includes(x) ? `${base}; ${t("combAttaccabile")}` : base;
  };
  const indiciAttaccabili = mie.flatMap((x, i) => (attaccabili.includes(x) ? [i] : []));
  const combAperta = v.combinazioni.find((x) => x.id === aperta) ?? null;
  // Se la combinazione non c'è più (fine mano), il riquadro si chiude.
  useEffect(() => {
    if (aperta !== null && !combAperta) setAperta(null);
  }, [aperta, combAperta]);

  // Gli altri in senso orario, a partire da chi gioca dopo di me (chi guarda senza giocare li vede tutti).
  const nGiocatori = v.nomi.length;
  const altri: PropsPostoGiocatore[] = [];
  for (let p = avanza(v.io ?? nGiocatori, nGiocatori), k = 0; k < (v.io === null ? nGiocatori : nGiocatori - 1); p = avanza(p, nGiocatori), k++) {
    const g = v.nomi.find((x) => x.posto === p);
    if (g)
      altri.push({
        nome: g.nome,
        carte: g.carte,
        diTurno: inMano && v.turno === g.posto,
        collegato: g.collegato,
        squadra: v.miaSquadra === null ? undefined : g.squadra === v.miaSquadra ? t("compagno") : t("avversario"),
      });
  }

  const azioni: AzioneTavolo[] = [];
  /** Cala, Scarta e Togli la scelta: stanno nella riga della mano (sul telefono solo con l'icona) per non dover scorrere. */
  const azioniMano: AzioneTavolo[] = [];
  if (v.io !== null && inMano) {
    if (confermaChiusura && unaScelta) {
      azioni.push({ id: "si-chiudi", etichetta: t("siChiudiMano"), variante: "primaria", larga: false, onTocca: scarta });
      azioni.push({ id: "annulla", etichetta: t("annulla"), onTocca: () => setConfermaChiusura(false) });
    } else {
      azioniMano.push({
        id: "cala",
        etichetta: t("cala"),
        icona: <Layers size={18} />,
        soloIconaStretto: true,
        variante: gioca && lettura ? "primaria" : "secondaria",
        disabilitata: !gioca || !lettura,
        onTocca: cala,
      });
      azioniMano.push({
        id: "scarta",
        etichetta: chiudeScartando ? t("chiudiMano") : t("scarta"),
        icona: <ArrowDownToLine size={18} />,
        soloIconaStretto: true,
        nomeAria: !chiudeScartando && unaScelta ? t("scartaAria", { carta: nomeCarta(tc, unaScelta) }) : undefined,
        variante: gioca && unaScelta ? "primaria" : "secondaria",
        disabilitata: !gioca || !unaScelta,
        onTocca: scarta,
      });
      azioniMano.push({
        id: "deseleziona",
        etichetta: t("deseleziona"),
        icona: <X size={18} />,
        soloIconaStretto: true,
        disabilitata: scelte.length === 0,
        onTocca: () => setScelte([]),
      });
    }
  }
  // «Sollecita» e «Simula mossa col bot» sono dell'organizzatore: stanno nel menu «⋯», non sotto la mano (comparivano e
  // sparivano a ogni turno e facevano traballare la schermata).
  const azioniOrganizzatore: AzioneTavolo[] = [];
  if (inMano && v.host && c.conBot && turnoGiocatore) {
    if (c.sollecita)
      azioniOrganizzatore.push({ id: "sollecita", etichetta: t("sollecita", { nome: turnoGiocatore.nome }), icona: <Bell size={18} />, piena: true, onTocca: c.sollecita });
    azioniOrganizzatore.push({
      id: "bot",
      etichetta: t("botMossa", { nome: turnoGiocatore.nome }),
      icona: <Bot size={18} />,
      piena: true,
      descrittaDa: "bu-bot-aiuto",
      onTocca: () => c.azione({ tipo: "mossaBot", posto: turnoGiocatore.posto }),
    });
  }

  // Le squadre per le schede: la mia prima («Noi»), poi «Loro». Chi guarda senza giocare vede la squadra 1 e la 2.
  const ordineSquadre = [mia ?? 1, mia === null ? 2 : mia === 1 ? 2 : 1];
  const nBurraco = (lista: readonly Combinazione[]) => lista.filter((x) => burraco(x) !== null).length;
  const squadreComb = ordineSquadre.map((sq) => {
    const lista = v.combinazioni.filter((x) => x.squadra === sq);
    const mio = sq === mia;
    return {
      id: String(sq),
      nome: nomeSquadra(sq),
      punti: puntiMano(lista),
      dettaglio: `${t("schedaComb", { n: lista.length })} · ${t("schedaBurraco", { n: nBurraco(lista) })}`,
      gruppi: colonne(lista),
      etichettaGruppo: etichettaGruppo(lista),
      evidenziati: mio ? indiciAttaccabili : [],
    };
  });
  const apriComb = (sqId: string, i: number) => {
    const lista = v.combinazioni.filter((x) => x.squadra === Number(sqId));
    const x = lista[i];
    if (!x) return;
    setAperta(x.id);
    setConferma(null);
    setVediScarti(false);
  };

  const testata = (
    <div className="bu-testata">
      <p className="bu-testata-info muted">
        {t("manoN", { n: v.mano })} · {v.config.obiettivo === 0 ? t("unaSolaMano") : t("finoA", { n: v.config.obiettivo })}
        {" · "}
        {ordineSquadre.map((sq, k) => (
          <span key={sq} className={v.squadre[sq - 1]!.punti === Math.max(v.squadre[0]!.punti, v.squadre[1]!.punti) && v.squadre[0]!.punti !== v.squadre[1]!.punti ? "bu-punti-in-testa" : undefined}>
            {k > 0 ? " · " : ""}
            {nomeSquadra(sq)} {v.squadre[sq - 1]!.punti}
          </span>
        ))}
      </p>
      <p className={`bu-stato${v.mioTurno && inMano ? " cg-solo-lettore" : ""}`} role="status" aria-live="polite">
        {stato}
      </p>
      <span className="bu-testata-menu">
        <MenuPartita titolo={t("eventiTitolo")} etichetta={t("eventiTitolo")} icona={<History size={22} strokeWidth={2} aria-hidden="true" />}>
          <RegistroEventi senzaAccordion voci={v.eventi.map((e) => testoEvento(t, tc, e, nome))} massimo={v.eventi.length} />
        </MenuPartita>
        {(c.menu || azioniOrganizzatore.length > 0) && (
          <MenuPartita titolo={t("menuTitolo")} etichetta={t("menuPartita")}>
            {azioniOrganizzatore.length > 0 && (
              <div className="bu-menu-organizzatore">
                <BarraAzioni azioni={azioniOrganizzatore} />
                {azioniOrganizzatore.some((x) => x.id === "bot") && (
                  <p className="muted bu-nota" id="bu-bot-aiuto">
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

  const fogli = (
    <>
      {inMano && vediScarti && !combAperta && !conferma && v.scarti.length > 0 && (
        <RiquadroDettaglio titolo={t("monte")} onChiudi={chiudiScarti}>
          <p className="muted bu-nota">{t("monteCarte", { n: v.scarti.length })}</p>
          <Ventaglio
            className="cg-ventaglio-grande"
            righe={impaginaMano([...v.scarti].reverse(), { capacita: CARTE_PER_RIGA, chiave: () => 0 })}
            chiaveCarta={(x) => x.id}
            carta={(x) => <CartaGrafica carta={x} dimensione="grande" />}
          />
          {possoPrendere && (
            <BarraAzioni
              azioni={[
                {
                  id: "prendi-scarti",
                  etichetta: t("prendiMonte"),
                  variante: "primaria",
                  larga: false,
                  onTocca: () => {
                    setVediScarti(false);
                    prendi();
                  },
                },
                { id: "annulla-scarti", etichetta: t("annulla"), onTocca: chiudiScarti },
              ]}
            />
          )}
        </RiquadroDettaglio>
      )}
      {inMano && conferma === "mazzo" && !combAperta && (
        <RiquadroDettaglio titolo={t("confermaPescaTitolo")} onChiudi={() => setConferma(null)}>
          <BarraAzioni
            azioni={[
              {
                id: "conferma-pila",
                etichetta: t("pescaDalMazzo"),
                variante: "primaria",
                larga: false,
                onTocca: () => {
                  setConferma(null);
                  c.azione({ tipo: "pesca" });
                },
              },
              { id: "annulla-pila", etichetta: t("annulla"), onTocca: () => setConferma(null) },
            ]}
          />
        </RiquadroDettaglio>
      )}
      {inMano && combAperta && (
        <RiquadroDettaglio titolo={nomeComb(combAperta)} onChiudi={chiudiDettaglio}>
          <DettaglioComb
            t={t}
            tc={tc}
            comb={combAperta}
            attaccabile={attaccabili.includes(combAperta)}
            nostra={combAperta.squadra === mia}
            conScelte={gioca && carteScelte.length > 0}
            bloccoChiusura={restaUnaSenzaBurraco}
            onAttacca={() => {
              attaccaA(combAperta);
              setAperta(null);
            }}
          />
        </RiquadroDettaglio>
      )}
    </>
  );

  // Fine mano e fine partita: la tabella dei punti non è «in partita», quindi è una pagina che scorre.
  if (v.fase === "fineMano" || v.fase === "fine") {
    return (
      <section className="schermata allineata bu-tavolo">
        <div className="bu-testa">
          <p className="muted bu-riga-mano">
            {t("manoN", { n: v.mano })} · {v.config.obiettivo === 0 ? t("unaSolaMano") : t("finoA", { n: v.config.obiettivo })}
          </p>
          <p className="bu-stato" role="status" aria-live="polite">
            {stato}
          </p>
        </div>
        <FineMano c={c} v={v} nome={nome} nomeSquadra={nomeSquadra} />
        {c.menu && <div className="bu-fine-menu">{c.menu}</div>}
      </section>
    );
  }

  // Schermo orizzontale alto: griglia 2×2 (vedi `divisa` in cima: è un hook, sta prima di ogni return).
  const centroTavolo = (
    <div className="bu-centro">
      <div className="bu-pozzetti" aria-label={t("pozzettiTitolo")}>
        <span className="cg-zona-titolo">{t("pozzettiTitolo")}</span>
        <div className="bu-pozzetti-coppia">
          {[1, 2].map((sq) => {
            const preso = v.squadre[sq - 1]!.pozzettoPreso;
            return (
              <span key={sq} className={`bu-pozzetto${preso ? " bu-pozzetto-preso" : ""}`}>
                <span className="bu-pozzetto-mazzetto" aria-hidden="true">
                  {!preso && <CartaGrafica dorso dimensione="mini" />}
                </span>
                <span className="bu-pozzetto-stato">{preso ? t("pozzettoPresoBreve") : t("pozzettoDaPrendereBreve")}</span>
                <span className="bu-pozzetto-squadra">{nomeSquadra(sq)}</span>
              </span>
            );
          })}
        </div>
      </div>
      <ZonaCarte
        titolo={t("tallone")}
        disposizione="pila"
        coperte={v.mazzo}
        dimensione={larga ? "grande" : "piccola"}
        onToccaPila={possoPescare && v.mazzo > 0 ? () => { setConferma("mazzo"); setAperta(null); setVediScarti(false); } : undefined}
        etichettaPila={t("pilaMazzoAria", { n: v.mazzo })}
      />
      <ZonaCarte
        titolo={t("monte")}
        disposizione="pila"
        carte={v.scarti}
        dimensione={larga ? "grande" : "piccola"}
        vuota={t("monteVuoto")}
        // Toccando gli scarti si apre sempre la pila intera; «Prendi gli scarti» compare solo quando si può.
        onToccaPila={
          v.scarti.length > 0
            ? () => {
                setVediScarti(true);
                setConferma(null);
                setAperta(null);
              }
            : undefined
        }
        etichettaPila={possoPrendere ? t("pilaScartiAria", { n: v.scarti.length }) : t("pilaScartiVediAria", { n: v.scarti.length })}
      />
    </div>
  );

  const tavolo = (
    <div className="bu-tavolo-schermata cg-tavolo-pieno">
      <TavoloCarte posti={altri} disposizione="sopra">
        <ZonaCombinazioni
          titolo={t("schedaCombinazioni")}
          squadre={squadreComb}
          vuota={t("nessunaCombinazione")}
          onToccaGruppo={apriComb}
          primaADestra={divisa}
        />
        {!divisa && centroTavolo}
      </TavoloCarte>
    </div>
  );
  const tavoloBasso = divisa ? <div className="cg-tavolo-pezzo bu-tavolo-pezzo">{centroTavolo}</div> : undefined;

  // Una sola riga di avviso sopra la mano, la più importante: errore, poi bot che gioca, poi il resto.
  const inAttesa = inMano && v.io !== null && turnoGiocatore && !turnoGiocatore.collegato && v.io !== v.turno ? t("inAttesaDi", { nome: turnoGiocatore.nome }) : null;
  const testoAvviso = c.errore ?? c.avviso ?? inAttesa ?? (avvisoPozzetto !== null ? t("pozzettoArrivato", { n: avvisoPozzetto }) : null) ?? (inMano && v.pilaBloccata ? `${t("monteBloccato")} ${pesca && v.possoPrendere ? t("monteBloccatoScegli") : ""}` : null);
  const avviso = testoAvviso ? (
    <p className={c.errore ? "errore" : "avviso"} role={c.errore ? "alert" : "status"}>
      {testoAvviso}
    </p>
  ) : undefined;

  const mano =
    v.io !== null ? (
      <Mano
        ventaglio
        dimensione="grande"
        cartePerRiga={14}
        carte={v.carte}
        selezione={scelte}
        onSeleziona={setScelte}
        ordineIniziale={leggiOrdine()}
        onOrdine={scriviOrdine}
        nuove={nuove}
        diTurno={inMano && v.mioTurno}
        turno={compito}
        azioni={azioniMano.length > 0 ? <AzioniCompatte azioni={azioniMano} etichetta={t("azioniMano")} /> : undefined}
        riepilogo={
          inMano
            ? carteScelte.length === 0
              ? gioca
                ? attaccabili.length > 0
                  ? t("attaccaAiuto")
                  : t("finisciScartando")
                : undefined
              : `${t("selezione", { n: carteScelte.length })} · ${
                  lettura ? testoAnteprima(t, tc, lettura) : carteScelte.length < 3 ? t("anteprimaPoche") : t("anteprimaNonValida")
                }${confermaChiusura && unaScelta ? ` · ${t("chiudiConferma", { carta: nomeCarta(tc, unaScelta) })}` : ""}${v.vietata !== null ? ` · ${t("nonRiscartare")}` : ""}`
            : undefined
        }
      />
    ) : undefined;

  const barraAzioni = azioni.length > 0 ? <BarraAzioni azioni={azioni} /> : undefined;

  return <SchermataCarte className="bu-schermata" testata={testata} tavolo={tavolo} tavoloBasso={tavoloBasso} avviso={avviso} mano={mano} azioni={barraAzioni} fogli={fogli} etichetta={t("schedaCombinazioni")} />;
}

/** Il contenuto del riquadro di una combinazione: carte a ventaglio, matte, punti, e «Attacca qui» se si può. */
function DettaglioComb({
  t,
  tc,
  comb,
  attaccabile,
  nostra,
  conScelte,
  bloccoChiusura,
  onAttacca,
}: {
  t: T;
  tc: TC;
  comb: Combinazione;
  attaccabile: boolean;
  nostra: boolean;
  conScelte: boolean;
  /** Attaccando resterebbe una sola carta senza burraco: l'attacco sarebbe rifiutato. */
  bloccoChiusura: boolean;
  onAttacca: () => void;
}) {
  const carte = puntiCarte(comb.posate);
  const bonus = bonusBurraco(comb);
  const matte = comb.posate.filter((p) => p.matta);
  /** Si può premere solo se le carte scelte si attaccano e l'attacco non lascerebbe una sola carta senza burraco. */
  const possoAttaccare = attaccabile && !bloccoChiusura;
  return (
    <>
      <Ventaglio
        className="cg-ventaglio-grande"
        righe={impaginaMano(
          comb.posate.map((p) => p.carta),
          { capacita: CARTE_PER_RIGA, chiave: () => 0 },
        )}
        chiaveCarta={(c) => c.id}
        carta={(c) => <CartaGrafica carta={c} dimensione="grande" />}
      />
      {matte.map((p) => (
        <p key={p.carta.id} className="muted bu-nota">
          {t("dettaglioMatta", { carta: nomeCarta(tc, p.carta) })}
        </p>
      ))}
      <p className="bu-nota">
        {t("dettaglioCarte", { n: carte })}
        {bonus > 0 ? ` · ${t(`burraco_${burraco(comb)!}`)}` : ""}
      </p>
      <p className="bu-dettaglio-totale">{t("dettaglioTotale", { n: carte + bonus })}</p>
      {nostra && conScelte && (
        <BarraAzioni
          azioni={[
            {
              id: "attacca-qui",
              etichetta: t("attaccaQui"),
              icona: <Plus size={18} />,
              variante: "primaria",
              disabilitata: !possoAttaccare,
              descrittaDa: !possoAttaccare ? "bu-attacca-perche" : undefined,
              onTocca: onAttacca,
            },
          ]}
        />
      )}
      {nostra && conScelte && !attaccabile && (
        <p className="errore bu-nota" id="bu-attacca-perche" role="status">
          {t("dettaglioNonAttacca")}
        </p>
      )}
      {nostra && conScelte && attaccabile && bloccoChiusura && (
        <p className="errore bu-nota" id="bu-attacca-perche" role="status">
          {t("errore_serveBurracoAttacca")}
        </p>
      )}
    </>
  );
}

function FineMano({ c, v, nome, nomeSquadra }: { c: Comandi; v: Vista; nome: (p: number | null) => string; nomeSquadra: (sq: number) => string }) {
  const t = usaT(dizionari);
  const fine = v.fase === "fine";
  const r = v.ultima;
  const motivo = v.fineMano
    ? v.fineMano.motivo === "chiusura"
      ? t("motivo_chiusura", { nome: nome(v.fineMano.chi) })
      : t(v.fineMano.motivo === "tallone" ? "motivo_tallone" : "motivo_stallo")
    : "";
  const esito = (() => {
    if (!fine) return null;
    if (v.vincitore === null) return t("pareggio");
    if (v.miaSquadra !== null) return v.vincitore === v.miaSquadra ? t("vinciamo") : t("vincono");
    return t("vinceNome", { nome: nomeSquadra(v.vincitore) });
  })();
  const righe = ["calate", "burraco", "chiusura", "inMano", "pozzetto", "totale"] as const;
  return (
    <div className="bu-avviso">
      <h3>{fine ? t("fineTitolo") : t("fineManoTitolo")}</h3>
      {esito && <p className="bu-esito">{esito}</p>}
      {motivo && <p>{motivo}</p>}
      {r && (
        <table className="bu-punti">
          <caption className="muted">{t("tabellaPunti")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("voce")}</th>
              <th scope="col">{nomeSquadra(1)}</th>
              <th scope="col">{nomeSquadra(2)}</th>
            </tr>
          </thead>
          <tbody>
            {righe.map((k) => (
              <tr key={k} className={k === "totale" ? "bu-riga-totale" : undefined}>
                <th scope="row">{t(`riga_${k}`)}</th>
                <td>{r[0][k]}</td>
                <td>{r[1][k]}</td>
              </tr>
            ))}
            <tr className="bu-riga-totale">
              <th scope="row">{t("riga_partita")}</th>
              <td>{v.squadre[0].punti}</td>
              <td>{v.squadre[1].punti}</td>
            </tr>
          </tbody>
        </table>
      )}
      {v.host ? (
        <button className="btn primario" onClick={() => c.azione({ tipo: fine ? "ricomincia" : "prossimaMano" })}>
          {fine ? t("ricomincia") : t("prossimaMano")}
        </button>
      ) : (
        <p className="muted">{fine ? t("aspettoRicomincia") : t("aspettoProssima")}</p>
      )}
    </div>
  );
}
