/**
 * PROVA (passo 3 del piano carte a schermo intero): le combinazioni di Burraco una squadra alla volta, con due schede
 * «Noi» / «Loro». Solo sviluppo: sta in `prova/` e la build non la importa (vedi prova-fuori-dalla-build.test.ts).
 */
import { useState } from "react";
import type { Carta } from "@gdt/carte";
import { ZonaCarte } from "@gdt/carte/tavolo";

export interface SchedaSquadra {
  nome: string;
  punti: number;
  /** Ogni gruppo è una combinazione (colonna dal bordo in giù). */
  gruppi: readonly (readonly Carta[])[];
  burraco: number;
}

/** Due schede; quella scelta è in primo piano, l'altra si vede solo come riga di riepilogo. */
export function SchedeSquadre({ noi, loro }: { noi: SchedaSquadra; loro: SchedaSquadra }) {
  const [aperta, setAperta] = useState<"noi" | "loro">("noi");
  const sq = aperta === "noi" ? noi : loro;
  const altra = aperta === "noi" ? loro : noi;
  return (
    <section className="prova-schede" aria-label="Combinazioni per squadra">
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
              <span className="prova-linguetta-comb">{s.gruppi.length} comb.</span>
            </button>
          );
        })}
      </div>
      <p className="prova-riepilogo" aria-live="polite">
        {altra.nome}: {altra.gruppi.length} combinazioni, {altra.burraco} burraco
      </p>
      <ZonaCarte titolo={sq.nome} disposizione="colonne" gruppi={sq.gruppi} vuota="Nessuna combinazione" />
    </section>
  );
}
