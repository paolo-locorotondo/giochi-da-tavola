import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FoglioCarte } from "./FoglioCarte";
import { MenuPartita } from "./MenuPartita";
import { RegistroEventi } from "./RegistroEventi";
import { SchermataCarte } from "./SchermataCarte";
import { ZonaCombinazioni } from "./ZonaCombinazioni";
import type { Carta } from "../tipi";

const niente = () => {};

describe("SchermataCarte", () => {
  it("mette le aree nell'ordine del DOM: testata, tavolo, avviso, mano, azioni", () => {
    const html = renderToStaticMarkup(
      <SchermataCarte testata={<b>T</b>} tavolo={<b>TAV</b>} avviso={<b>AVV</b>} mano={<b>MANO</b>} azioni={<b>AZ</b>} />,
    );
    const ordine = ["cg-schermata-testata", "cg-schermata-tavolo", "cg-schermata-avviso", "cg-schermata-mano", "cg-schermata-azioni"].map((c) => html.indexOf(c));
    expect(ordine.every((i) => i >= 0)).toBe(true);
    expect([...ordine].sort((a, b) => a - b)).toEqual(ordine);
  });

  it("non disegna le aree vuote e ha il nome accessibile di base", () => {
    const html = renderToStaticMarkup(<SchermataCarte tavolo={<i>x</i>} />);
    expect(html).not.toContain("cg-schermata-testata");
    expect(html).not.toContain("cg-schermata-mano");
    expect(html).not.toContain("cg-schermata-azioni");
    expect(html).toContain('aria-label="Tavolo"');
  });

  it("parte senza la classe di scroll di emergenza", () => {
    expect(renderToStaticMarkup(<SchermataCarte tavolo={null} />)).not.toContain("cg-schermata-scorri");
  });
});

describe("FoglioCarte", () => {
  it("è un dialogo modale col titolo e il pulsante «Chiudi»", () => {
    const html = renderToStaticMarkup(
      <FoglioCarte titolo="Cosa è successo" onChiudi={niente}>
        <p>dentro</p>
      </FoglioCarte>,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-label="Cosa è successo"');
    expect(html).toContain('aria-label="Chiudi"');
    expect(html).toContain("dentro");
  });
});

describe("MenuPartita", () => {
  it("chiuso: solo il pulsante, col nome di base e senza foglio", () => {
    const html = renderToStaticMarkup(<MenuPartita>contenuto</MenuPartita>);
    expect(html).toContain('aria-label="Menu della partita"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("cg-foglio");
    expect(html).not.toContain("contenuto");
  });

  it("mostra il puntino solo con una novità", () => {
    expect(renderToStaticMarkup(<MenuPartita>x</MenuPartita>)).not.toContain("cg-menu-puntino");
    expect(renderToStaticMarkup(<MenuPartita novita>x</MenuPartita>)).toContain("cg-menu-puntino");
  });

  it("accetta nome e titolo scelti dal gioco", () => {
    const html = renderToStaticMarkup(<MenuPartita etichetta="Registro">x</MenuPartita>);
    expect(html).toContain('aria-label="Registro"');
  });
});

describe("ZonaCombinazioni", () => {
  const carta = (id: number, valore: number): Carta => ({ id, seme: "cuori", valore } as Carta);
  const squadre = [
    { id: "1", nome: "Noi", punti: 120, dettaglio: "2 comb. · 1 burraco", gruppi: [[carta(1, 3), carta(2, 4), carta(3, 5)], [carta(4, 7), carta(5, 7), carta(6, 7)]] },
    { id: "2", nome: "Loro", punti: 40, dettaglio: "0 comb. · 0 burraco", gruppi: [] },
  ];

  it("sul telefono in verticale: due schede, la prima scelta, con punti e dettaglio", () => {
    const html = renderToStaticMarkup(<ZonaCombinazioni titolo="Combinazioni" squadre={squadre} vuota="Nessuna" />);
    expect(html).toContain('role="tablist"');
    expect(html.match(/role="tab"/g)).toHaveLength(2);
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain("120");
    expect(html).toContain("2 comb. · 1 burraco");
    expect(html).toContain('role="tabpanel"');
  });

  it("mostra tutte le colonne della scheda scelta e il testo «vuota» per l'altra", () => {
    const noi = renderToStaticMarkup(<ZonaCombinazioni titolo="Combinazioni" squadre={squadre} vuota="Nessuna" />);
    expect(noi.match(/cg-comb-colonna/g)).toHaveLength(2);
    const loro = renderToStaticMarkup(<ZonaCombinazioni titolo="Combinazioni" squadre={squadre} vuota="Nessuna" attiva="2" />);
    expect(loro).toContain("Nessuna");
    expect(loro).not.toContain("cg-comb-colonna");
  });

  it("con onToccaGruppo ogni colonna è un pulsante con il suo nome parlato e le evidenziate sono segnate", () => {
    const sq = [{ ...squadre[0]!, etichettaGruppo: (i: number) => `Combinazione ${i + 1}`, evidenziati: [1] }, squadre[1]!];
    const html = renderToStaticMarkup(<ZonaCombinazioni titolo="Combinazioni" squadre={sq} vuota="x" onToccaGruppo={() => {}} />);
    expect(html).toContain('aria-label="Combinazione 1"');
    expect(html).toContain('aria-label="Combinazione 2"');
    expect(html.match(/cg-colonna-evid/g)).toHaveLength(1);
  });

  it("la riga che può scorrere è raggiungibile da tastiera e ha un nome", () => {
    const html = renderToStaticMarkup(<ZonaCombinazioni titolo="Combinazioni" squadre={squadre} vuota="x" />);
    expect(html).toContain('tabindex="0"');
    expect(html).toContain("scorri di lato");
  });

  it("senza squadre non disegna nulla", () => {
    expect(renderToStaticMarkup(<ZonaCombinazioni titolo="x" squadre={[]} vuota="x" />)).toBe("");
  });
});

describe("MenuPartita e RegistroEventi nel foglio", () => {
  it("il nome del pulsante dice che c'è una novità", () => {
    expect(renderToStaticMarkup(<MenuPartita novita>x</MenuPartita>)).toContain("ci sono novità");
  });

  it("il registro senza accordion è solo l'elenco, le più recenti per prime", () => {
    const html = renderToStaticMarkup(<RegistroEventi senzaAccordion voci={["prima", "seconda"]} />);
    expect(html).not.toContain("<details");
    expect(html.indexOf("seconda")).toBeLessThan(html.indexOf("prima"));
  });
});
