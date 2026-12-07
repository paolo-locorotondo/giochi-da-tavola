import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FoglioCarte } from "./FoglioCarte";
import { MenuPartita } from "./MenuPartita";
import { SchermataCarte } from "./SchermataCarte";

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
