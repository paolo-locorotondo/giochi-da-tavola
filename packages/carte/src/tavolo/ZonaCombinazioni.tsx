import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { usaT } from "@gdt/i18n";
import { dizionari } from "../locales";
import { CartaGrafica } from "../ui/CartaGrafica";
import type { Carta } from "../tipi";
import "./tavolo.css";

export interface SquadraCombinazioni {
  id: string;
  /** Nome breve («Noi», «Loro»). */
  nome: string;
  /** Punti, mostrati accanto al nome. */
  punti?: number;
  /** Riga sotto il nome («4 comb. · 2 burraco»): la scrive il gioco, nella lingua giusta. */
  dettaglio: string;
  /** Ogni gruppo è una combinazione: una colonna di carte dal bordo in giù. */
  gruppi: readonly (readonly Carta[])[];
  /** Nome parlato di una colonna («Scala di picche, 14 carte»). */
  etichettaGruppo?: (indice: number) => string;
  /** Colonne evidenziate (es. quelle a cui si possono attaccare le carte scelte). */
  evidenziati?: readonly number[];
}

export interface PropsZonaCombinazioni {
  /** Nome della zona per i lettori di schermo. */
  titolo: string;
  /** Le squadre, nell'ordine in cui compaiono (la prima è quella scelta all'inizio). */
  squadre: readonly SquadraCombinazioni[];
  /** Testo quando una squadra non ha ancora combinazioni. */
  vuota: string;
  /** Una colonna toccata (es. per aprirne il dettaglio). */
  onToccaGruppo?: (squadraId: string, indice: number) => void;
  /** Scheda scelta, se la decide il gioco. Senza, la gestisce la zona. */
  attiva?: string;
  onAttiva?: (id: string) => void;
  /** Squadre affiancate: la prima (la mia) a destra, vicino alla mano; base: nell'ordine dato. */
  primaADestra?: boolean;
}

/** Il passo più piccolo tra le carte di una colonna: sotto, il valore in alto non si legge più. */
const PASSO_MINIMO_PX = 11;
/** Il passo normale delle colonne sul telefono. */
const PASSO_MASSIMO_PX = 21;
/** Quanto si possono rimpicciolire le carte quando la colonna più lunga non ci sta nemmeno col passo minimo. */
const SCALA_MINIMA = 0.7;
/** Stessa condizione delle due colonne di `SchermataCarte` (tavolo.css), più gli schermi larghi in verticale. */
const AFFIANCATE = "(min-width: 48rem), (min-width: 40rem) and (min-aspect-ratio: 4/3)";

function usaAffiancate(): boolean {
  const mq = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(AFFIANCATE) : null);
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

/** Spazio fra due colonne (e fra due righe di colonne): 0,25 rem. */
const SPAZIO_PX = 4;

/** Quante righe di colonne e con che passo e scala: tutto dipende dallo spazio che la zona ha davvero. */
interface Disposizione {
  righe: number;
  /** Colonne per riga quando tutte stanno senza scorrere; null = scorrono di lato. */
  colonne: number | null;
  passo: number;
  scala: number;
}

/**
 * Calcola come mettere `n` combinazioni (la più lunga con `piu` carte) in un riquadro `larghezza` × `altezza`.
 * Prova a stare senza scroll: tante righe quante servono perché le colonne stiano nella larghezza, purché le carte
 * restino leggibili (scala ≥ SCALA_MINIMA). Se non basta, usa più righe possibili e le colonne scorrono di lato.
 */
export function disponiCombinazioni(n: number, piu: number, larghezza: number, altezza: number, fsBase: number, conPulsante: boolean): Disposizione {
  const alta = 5.8 * fsBase;
  // Colonna-pulsante: carta + 2 × 4 px di riempimento + 2 × 2 px di bordo, almeno 44 px; colonna semplice: la carta (almeno 36 px).
  const larghezzaColonna = (k: number) => Math.max(conPulsante ? 44 : 36, 4 * fsBase * k + (conPulsante ? 12 : 0)) + SPAZIO_PX;
  const misuraRiga = (h: number) => {
    const k = piu > 1 ? Math.min(1, h / (alta + (piu - 1) * PASSO_MINIMO_PX)) : Math.min(1, h / alta);
    const passo = piu > 1 ? Math.max(PASSO_MINIMO_PX * k, Math.min(PASSO_MASSIMO_PX * k, (h - alta * k) / (piu - 1))) : PASSO_MASSIMO_PX;
    return { k, passo };
  };
  if (n === 0) return { righe: 1, colonne: null, passo: PASSO_MASSIMO_PX, scala: 1 };
  for (let righe = 1; righe <= n; righe++) {
    const h = (altezza - (righe - 1) * SPAZIO_PX) / righe;
    const { k, passo } = misuraRiga(h);
    if (k < SCALA_MINIMA) break;
    const perRiga = Math.max(1, Math.floor((larghezza + SPAZIO_PX) / larghezzaColonna(k)));
    if (perRiga * righe >= n) return { righe, colonne: Math.min(perRiga, n), passo, scala: k };
  }
  // Non ci stanno tutte: quante righe leggibili entrano in altezza, e le colonne scorrono di lato.
  let righe = 1;
  while (righe < n && misuraRiga((altezza - righe * SPAZIO_PX) / (righe + 1)).k >= SCALA_MINIMA) righe++;
  const { k, passo } = misuraRiga((altezza - (righe - 1) * SPAZIO_PX) / righe);
  return { righe, colonne: null, passo, scala: Math.max(SCALA_MINIMA, k) };
}

/** Una squadra: le sue combinazioni nel riquadro che ha. Righe, passo e scala si adattano allo spazio (vedi disponiCombinazioni). */
function RigaSquadra({ sq, vuota, etichettaZona, onToccaGruppo }: { sq: SquadraCombinazioni; vuota: string; etichettaZona: string; onToccaGruppo?: (i: number) => void }) {
  const rif = useRef<HTMLDivElement>(null);
  const [disp, setDisp] = useState<Disposizione>({ righe: 1, colonne: null, passo: PASSO_MASSIMO_PX, scala: 1 });
  const [scorre, setScorre] = useState(false);
  const piu = Math.max(0, ...sq.gruppi.map((g) => g.length));
  const n = sq.gruppi.length;
  const conPulsante = onToccaGruppo !== undefined;

  useLayoutEffect(() => {
    const el = rif.current;
    if (!el) return;
    const misura = () => {
      const radice = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const fsBase = (window.innerWidth >= 30 * radice ? 0.625 : 0.53125) * radice;
      const st = getComputedStyle(el);
      const larghezza = el.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
      const altezza = el.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) - 4;
      const d = disponiCombinazioni(n, piu, larghezza, altezza, fsBase, conPulsante);
      setDisp((x) => (x.righe === d.righe && x.colonne === d.colonne && Math.abs(x.passo - d.passo) < 0.5 && Math.abs(x.scala - d.scala) < 0.01 ? x : d));
    };
    misura();
    if (typeof ResizeObserver === "undefined") return;
    const o = new ResizeObserver(misura);
    o.observe(el);
    return () => o.disconnect();
  }, [piu, n, conPulsante]);

  // Dopo ogni disposizione: se le colonne non stanno davvero (arrotondamenti, caratteri diversi), una per riga in meno;
  // quando resta da scorrere di lato, il bordo sfuma.
  useLayoutEffect(() => {
    const el = rif.current;
    if (!el) return;
    const troppo = el.scrollWidth > el.clientWidth + 1;
    if (troppo && disp.colonne !== null && disp.colonne > 1) {
      const colonne = disp.colonne - 1;
      setDisp({ ...disp, colonne, righe: Math.ceil(n / colonne) });
      return;
    }
    setScorre(troppo);
  }, [disp, n]);

  const passo = disp.passo;
  const scala = disp.scala;
  const griglia =
    n === 0
      ? undefined
      : disp.colonne !== null
        ? { gridTemplateColumns: `repeat(${disp.colonne}, max-content)` }
        : { gridTemplateRows: `repeat(${disp.righe}, max-content)` };

  return (
    <div className="cg-comb-riga" data-scorre={scorre ? "si" : "no"}>
      <div ref={rif} className="cg-comb-scorri" data-flusso={disp.colonne === null ? "colonne" : "righe"} style={griglia} tabIndex={0} role="group" aria-label={etichettaZona}>
        {sq.gruppi.length === 0 ? (
          <p className="cg-zona-vuota">{vuota}</p>
        ) : (
          sq.gruppi.map((g, i) => {
            const classi = `cg-zona-colonna cg-passo-mini cg-comb-colonna${sq.evidenziati?.includes(i) ? " cg-colonna-evid" : ""}`;
            const stile = { ["--cg-passo-colonna" as string]: `${passo}px`, ["--cg-k" as string]: String(scala) };
            const carte = g.map((c) => <CartaGrafica key={c.id} carta={c} dimensione="mini" />);
            return onToccaGruppo ? (
              <button key={i} type="button" className={`${classi} cg-colonna-btn`} style={stile} aria-label={sq.etichettaGruppo?.(i)} onClick={() => onToccaGruppo(i)}>
                {carte}
              </button>
            ) : (
              <div key={i} className={classi} style={stile}>
                {carte}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/**
 * Le combinazioni calate sul tavolo, ad altezza fissa. Sul telefono in verticale due schede (una squadra alla volta);
 * su schermo largo o in orizzontale le squadre una accanto all'altra. Se una combinazione è lunga si stringe il passo
 * tra le carte, se le combinazioni sono tante la riga scorre di lato (con il bordo che sfuma a destra).
 */
export function ZonaCombinazioni({ titolo, squadre, vuota, onToccaGruppo, attiva, onAttiva, primaADestra = false }: PropsZonaCombinazioni) {
  const t = usaT(dizionari);
  const base = useId();
  const [interna, setInterna] = useState(squadre[0]?.id ?? "");
  const scelta = attiva ?? interna;
  const affiancate = usaAffiancate();
  const scegli = (id: string) => {
    setInterna(id);
    onAttiva?.(id);
  };
  const zona = (sq: SquadraCombinazioni) => t("combinazioniScorri", { nome: sq.nome });

  if (affiancate) {
    return (
      <section className="cg-comb cg-comb-affiancate" aria-label={titolo}>
        {(primaADestra ? [...squadre].reverse() : squadre).map((sq) => (
          <div key={sq.id} className="cg-comb-lato">
            <h4 className="cg-zona-titolo">
              {sq.nome}
              {sq.punti !== undefined ? ` · ${sq.punti}` : ""} · {sq.dettaglio}
            </h4>
            <RigaSquadra sq={sq} vuota={vuota} etichettaZona={zona(sq)} onToccaGruppo={onToccaGruppo ? (i) => onToccaGruppo(sq.id, i) : undefined} />
          </div>
        ))}
      </section>
    );
  }

  const attuale = squadre.find((s) => s.id === scelta) ?? squadre[0];
  if (!attuale) return null;
  const frecce = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? squadre.length - 1 : -1;
    if (j < 0 || j >= squadre.length) return;
    e.preventDefault();
    scegli(squadre[j]!.id);
    document.getElementById(`${base}-${squadre[j]!.id}`)?.focus();
  };
  return (
    <section className="cg-comb" aria-label={titolo}>
      <div role="tablist" aria-label={t("combinazioniSquadra")} className="cg-comb-linguette">
        {squadre.map((sq, i) => {
          const su = sq.id === attuale.id;
          return (
            <button
              key={sq.id}
              id={`${base}-${sq.id}`}
              type="button"
              role="tab"
              aria-selected={su}
              aria-controls={`${base}-pannello`}
              tabIndex={su ? 0 : -1}
              className={`cg-comb-linguetta${su ? " cg-comb-linguetta-su" : ""}`}
              onClick={() => scegli(sq.id)}
              onKeyDown={(e) => frecce(e, i)}
            >
              <span className="cg-comb-nome">{sq.nome}</span>
              {sq.punti !== undefined && <span className="cg-comb-punti">{sq.punti}</span>}
              <span className="cg-comb-dettaglio">{sq.dettaglio}</span>
            </button>
          );
        })}
      </div>
      <div id={`${base}-pannello`} role="tabpanel" aria-labelledby={`${base}-${attuale.id}`}>
        <RigaSquadra sq={attuale} vuota={vuota} etichettaZona={zona(attuale)} onToccaGruppo={onToccaGruppo ? (i) => onToccaGruppo(attuale.id, i) : undefined} />
      </div>
    </section>
  );
}
