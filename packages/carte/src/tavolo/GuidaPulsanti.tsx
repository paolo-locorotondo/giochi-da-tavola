import type { ComponentType } from "react";
import "./tavolo.css";

/** Una voce della guida: l'icona del pulsante (la stessa che si vede in partita), il nome e cosa fa. */
export interface VoceGuida {
  /** Chiave stabile (es. «passa»): serve anche al regolamento per scegliere l'icona dell'app. */
  id: string;
  /** Il nome visibile: «Freccia in avanti (Passa)». */
  nome: string;
  /** Cosa fa il pulsante. */
  testo: string;
  /** L'icona del pulsante: un componente di lucide-react (o uno che accetta `size` e `strokeWidth`). */
  Icona: ComponentType<{ size?: number | string; strokeWidth?: number | string }>;
}

export interface PropsGuidaPulsanti {
  /** Titolo della sezione («I pulsanti»). */
  titolo: string;
  voci: readonly VoceGuida[];
}

/**
 * Cosa fanno i pulsanti della partita. Sul telefono alcuni pulsanti mostrano solo l'icona: la guida li elenca con la
 * stessa icona, il nome e cosa fanno. Va nel menu «⋯» della partita; la stessa lista va nel regolamento del gioco
 * (`sezioni` di `TestiGioco`, con il nome dell'icona dell'app).
 */
export function GuidaPulsanti({ titolo, voci }: PropsGuidaPulsanti) {
  return (
    <section className="cg-guida" aria-label={titolo}>
      <h4 className="cg-guida-titolo">{titolo}</h4>
      <dl className="cg-guida-elenco">
        {voci.map(({ id, nome, testo, Icona }) => (
          <div key={id} className="cg-guida-voce">
            <span className="cg-guida-icona" aria-hidden="true">
              <Icona size={20} strokeWidth={2} />
            </span>
            <dt>{nome}</dt>
            <dd>{testo}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Le righe dei locales sono «Nome: cosa fa»: le separa al primo «: ». Pura. */
export function righeGuida(righe: readonly string[]): { nome: string; testo: string }[] {
  return righe.map((riga) => {
    const [nome, ...resto] = riga.split(": ");
    return { nome: nome!, testo: resto.join(": ") };
  });
}
