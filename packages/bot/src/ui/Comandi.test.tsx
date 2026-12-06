import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EsciPartita, SceltaVelocita } from "./Comandi";

describe("comandi della partita contro i bot", () => {
  it("la velocità scelta è l'unico pulsante premuto", () => {
    const html = renderToStaticMarkup(<SceltaVelocita valore="normale" onCambia={() => {}} />);
    expect(html).toContain("<legend>Velocità dei bot</legend>");
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Normale</);
    expect(html.match(/<button/g)).toHaveLength(3);
  });
  it("«Esci dalla partita» parte senza conferma aperta", () => {
    const html = renderToStaticMarkup(<EsciPartita onEsci={() => {}} />);
    expect(html).toContain("Esci dalla partita");
    expect(html).not.toContain("Sì, esci");
  });
});
