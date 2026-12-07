import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { segnalaSchermoIntero, seguiSchermoIntero, type ModoSchermoIntero } from "./schermo";

// L'ambiente di test è Node: un `window` minimo che sa dispatchEvent e addEventListener.
class FinestraFinta extends EventTarget {}
const globale = globalThis as unknown as { window?: unknown; CustomEvent?: unknown };
const originali = { window: globale.window, CustomEvent: globale.CustomEvent };

beforeEach(() => {
  globale.window = new FinestraFinta();
  if (!globale.CustomEvent)
    globale.CustomEvent = class extends Event {
      detail: unknown;
      constructor(tipo: string, init?: { detail?: unknown }) {
        super(tipo);
        this.detail = init?.detail;
      }
    };
});
afterEach(() => {
  globale.window = originali.window;
  globale.CustomEvent = originali.CustomEvent;
});

describe("segnale «schermo intero»", () => {
  it("passa true, false e «compatta» a chi ascolta", () => {
    const visti: ModoSchermoIntero[] = [];
    const smetti = seguiSchermoIntero((m) => visti.push(m));
    segnalaSchermoIntero(true);
    segnalaSchermoIntero("compatta");
    segnalaSchermoIntero(false);
    smetti();
    segnalaSchermoIntero(true);
    expect(visti).toEqual([true, "compatta", false]);
  });

  it("senza window (rendering sul server) non fa nulla", () => {
    globale.window = undefined;
    expect(() => segnalaSchermoIntero("compatta")).not.toThrow();
  });
});
