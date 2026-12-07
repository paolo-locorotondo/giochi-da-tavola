/**
 * PROVA (passo 3 del piano carte a schermo intero): le combinazioni di Burraco in una zona ad ALTEZZA FISSA.
 * Solo sviluppo: sta in `prova/` e la build non la importa (vedi prova-fuori-dalla-build.test.ts).
 *
 * Regole (proposta dell'utente, 2026-12-07):
 * - la zona non cresce mai: altezza fissa;
 * - se una combinazione è lunga (tante carte) il passo tra le carte si riduce finché la colonna più lunga ci sta;
 * - se le combinazioni sono tante, la riga scorre in orizzontale;
 * - telefono in verticale: schede «Noi» / «Loro»; schermo largo o in orizzontale: le due squadre affiancate.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Carta } from "@gdt/carte";
import { CartaGrafica } from "@gdt/carte";

export interface SchedaSquadra {
  nome: string;
  punti: number;
  /** Ogni gruppo è una combinazione (colonna dal bordo in giù). */
  gruppi: readonly (readonly Carta[])[];
  burraco: number;
}

/** Il passo più piccolo: sotto, il valore della carta non si legge più (circa l'altezza dell'indice). */
const PASSO_MINIMO_PX = 11;
/** Il passo normale di Burraco sul telefono (1,3 rem). */
const PASSO_MASSIMO_PX = 21;
/** Due colonne affiancate da questa larghezza, o sempre in orizzontale. */
const AFFIANCATE = "(min-width: 48rem), (orientation: landscape) and (max-height: 30rem)";

function usaAffiancate(): boolean {
  const [si, setSi] = useState(() => typeof window !== "undefined" && window.matchMedia(AFFIANCATE).matches);
  useEffect(() => {
    const mq = window.matchMedia(AFFIANCATE);
    const aggiorna = () => setSi(mq.matches);
    mq.addEventListener("change", aggiorna);
    return () => mq.removeEventListener("change", aggiorna);
  }, []);
  return si;
}

/** Una squadra: riga di colonne ad altezza fissa, passo calcolato dalla colonna più lunga, scroll orizzontale. */
function RigaSquadra({ sq, mostraTitolo }: { sq: SchedaSquadra; mostraTitolo: boolean }) {
  const rif = useRef<HTMLDivElement>(null);
  const [passo, setPasso] = useState(PASSO_MASSIMO_PX);
  const [scorre, setScorre] = useState(false);
  const piu = Math.max(0, ...sq.gruppi.map((g) => g.length));

  // Quanto spazio c'è in altezza: (altezza − carta intera) / (carte − 1), tra il minimo leggibile e il passo normale.
  useLayoutEffect(() => {
    const el = rif.current;
    if (!el) return;
    const misura = () => {
      const carta = el.querySelector<HTMLElement>(".cg-mini");
      const altaCarta = carta ? carta.getBoundingClientRect().height : 34;
      const spazio = el.clientHeight - altaCarta - 8;
      const p = piu > 1 ? spazio / (piu - 1) : PASSO_MASSIMO_PX;
      setPasso(Math.max(PASSO_MINIMO_PX, Math.min(PASSO_MASSIMO_PX, p)));
      setScorre(el.scrollWidth > el.clientWidth + 1);
    };
    misura();
    const o = new ResizeObserver(misura);
    o.observe(el);
    return () => o.disconnect();
  }, [piu, sq.gruppi.length]);

  return (
    <section className="prova-riga" data-scorre={scorre ? "si" : "no"} aria-label={`Combinazioni ${sq.nome}`}>
      {mostraTitolo && (
        <h4 className="cg-zona-titolo">
          {sq.nome} · {sq.punti} · {sq.gruppi.length} comb.
        </h4>
      )}
      <div ref={rif} className="prova-riga-scorri" data-combinazioni={sq.gruppi.length} tabIndex={0} aria-label={`${sq.nome}: ${sq.gruppi.length} combinazioni, scorri a destra per vederle tutte`}>
        {sq.gruppi.length === 0 ? (
          <p className="cg-zona-vuota">Nessuna combinazione</p>
        ) : (
          sq.gruppi.map((g, i) => (
            <div key={i} className="cg-zona-colonna cg-passo-mini prova-colonna" style={{ ["--cg-passo-colonna" as string]: `${passo}px` }}>
              {g.map((c) => (
                <CartaGrafica key={c.id} carta={c} dimensione="mini" />
              ))}
            </div>
          ))
        )}
      </div>
    </section>
  );
}

/** Le combinazioni delle due squadre in una zona ad altezza fissa: schede sul telefono in verticale, affiancate altrove. */
export function SchedeSquadre({ noi, loro }: { noi: SchedaSquadra; loro: SchedaSquadra }) {
  const [aperta, setAperta] = useState<"noi" | "loro">("noi");
  const affiancate = usaAffiancate();

  if (affiancate) {
    return (
      <div className="prova-schede prova-affiancate">
        <RigaSquadra sq={loro} mostraTitolo />
        <RigaSquadra sq={noi} mostraTitolo />
      </div>
    );
  }

  const sq = aperta === "noi" ? noi : loro;
  return (
    <div className="prova-schede">
      <div role="tablist" aria-label="Squadra" className="prova-schede-linguette">
        {(["noi", "loro"] as const).map((k) => {
          const s = k === "noi" ? noi : loro;
          const selezionata = aperta === k;
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={selezionata}
              className={`prova-linguetta${selezionata ? " prova-linguetta-su" : ""}`}
              onClick={() => setAperta(k)}
            >
              <span className="prova-linguetta-nome">{s.nome}</span>
              <span className="prova-linguetta-punti">{s.punti}</span>
              <span className="prova-linguetta-comb">
                {s.gruppi.length} comb. · {s.burraco} burraco
              </span>
            </button>
          );
        })}
      </div>
      <RigaSquadra sq={sq} mostraTitolo={false} />
    </div>
  );
}
