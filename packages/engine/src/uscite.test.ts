import { describe, expect, it } from "vitest";
import { creaRng } from "./rng";
import { aggiungiUscite, mazzoSenzaRipetere } from "./uscite";

const id = (s: string) => s;
const elenco = ["a", "b", "c", "d", "e"];

describe("carte uscite", () => {
  it("il mazzo mette prima le carte mai uscite, poi le uscite dalla più vecchia", () => {
    const m = mazzoSenzaRipetere(elenco, id, ["d", "b"], creaRng(1));
    expect(m).toHaveLength(5);
    expect(new Set(m.slice(0, 3))).toEqual(new Set(["a", "c", "e"]));
    expect(m.slice(3)).toEqual(["d", "b"]);
  });

  it("ignora le uscite che non sono più nell'elenco", () => {
    expect(mazzoSenzaRipetere(elenco, id, ["z", "a"], creaRng(2)).slice(-1)).toEqual(["a"]);
  });

  it("stesso seme, stesso mazzo", () => {
    expect(mazzoSenzaRipetere(elenco, id, ["a"], creaRng(9))).toEqual(mazzoSenzaRipetere(elenco, id, ["a"], creaRng(9)));
  });

  it("partite di seguito: nessuna carta torna finché non sono uscite tutte", () => {
    let uscite: string[] = [];
    const viste: string[] = [];
    for (let i = 0; i < 5; i++) {
      const prima = mazzoSenzaRipetere(elenco, id, uscite, creaRng(i))[0]!;
      viste.push(prima);
      uscite = aggiungiUscite(uscite, [prima], elenco.length);
    }
    expect(new Set(viste).size).toBe(5);
    // Giro finito: si ricomincia, ma l'ultima uscita non torna subito.
    expect(uscite).toEqual([viste[4]]);
    expect(mazzoSenzaRipetere(elenco, id, uscite, creaRng(7))[0]).not.toBe(viste[4]);
  });

  it("aggiungere una carta già uscita la sposta in fondo, senza doppioni", () => {
    expect(aggiungiUscite(["a", "b"], ["a"], 5)).toEqual(["b", "a"]);
  });
});
