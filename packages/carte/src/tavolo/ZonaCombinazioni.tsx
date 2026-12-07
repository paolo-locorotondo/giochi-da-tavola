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
}

/** Il passo più piccolo tra le carte di una colonna: sotto, il valore in alto non si legge più. */
const PASSO_MINIMO_PX = 11;
/** Il passo normale delle colonne sul telefono. */
const PASSO_MASSIMO_PX = 21;
/** Quanto si possono rimpicciolire le carte quando la colonna più lunga non ci sta nemmeno col passo minimo. */
const SCALA_MINIMA = 0.7;
/** Squadre affiancate: schermo largo, oppure telefono in orizzontale. Altrimenti schede. */
const AFFIANCATE = "(min-width: 48rem), (orientation: landscape) and (max-height: 30rem)";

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

/** Una squadra: riga di colonne ad altezza fissa. Il passo si stringe finché la colonna più lunga ci sta; tante colonne scorrono di lato. */
function RigaSquadra({ sq, vuota, etichettaZona, onToccaGruppo }: { sq: SquadraCombinazioni; vuota: string; etichettaZona: string; onToccaGruppo?: (i: number) => void }) {
  const rif = useRef<HTMLDivElement>(null);
  const [passo, setPasso] = useState(PASSO_MASSIMO_PX);
  const [scala, setScala] = useState(1);
  const [scorre, setScorre] = useState(false);
  const piu = Math.max(0, ...sq.gruppi.map((g) => g.length));

  useLayoutEffect(() => {
    const el = rif.current;
    if (!el) return;
    const misura = () => {
      const radice = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const base = (window.innerWidth >= 30 * radice ? 0.625 : 0.53125) * radice;
      const alta = 5.8 * base;
      // Altezza utile: tolgo il riempimento in alto e il bordo.
      const spazio = el.clientHeight - 8;
      // Prima si stringe il passo; se non basta (colonna molto lunga) si rimpiccioliscono anche le carte.
      const k = piu > 1 ? Math.min(1, Math.max(SCALA_MINIMA, spazio / (alta + (piu - 1) * PASSO_MINIMO_PX))) : 1;
      const p = piu > 1 ? (spazio - alta * k) / (piu - 1) : PASSO_MASSIMO_PX;
      setScala(k);
      setPasso(Math.max(PASSO_MINIMO_PX * k, Math.min(PASSO_MASSIMO_PX * k, p)));
      setScorre(el.scrollWidth > el.clientWidth + 1);
    };
    misura();
    if (typeof ResizeObserver === "undefined") return;
    const o = new ResizeObserver(misura);
    o.observe(el);
    return () => o.disconnect();
  }, [piu, sq.gruppi.length]);

  return (
    <div className="cg-comb-riga" data-scorre={scorre ? "si" : "no"}>
      <div ref={rif} className="cg-comb-scorri" tabIndex={0} role="group" aria-label={etichettaZona}>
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
export function ZonaCombinazioni({ titolo, squadre, vuota, onToccaGruppo, attiva, onAttiva }: PropsZonaCombinazioni) {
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
        {squadre.map((sq) => (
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
