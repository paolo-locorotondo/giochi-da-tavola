import { describe, expect, it } from "vitest";
import { categoriaCasuale, categorie } from "./parole";

describe("categoria casuale", () => {
  it("sceglie sempre una categoria dell'elenco", () => {
    for (let seme = 0; seme < 500; seme++) expect(categorie).toContain(categoriaCasuale(seme));
  });

  it("stesso seme, stessa categoria (riproducibile)", () => {
    expect(categoriaCasuale(12345)).toBe(categoriaCasuale(12345));
  });

  it("su molti semi copre tutte le categorie", () => {
    const viste = new Set<string>();
    for (let seme = 0; seme < 2000; seme++) viste.add(categoriaCasuale(seme));
    expect([...viste].sort()).toEqual([...categorie].sort());
  });

  it("con un solo elenco sceglie quello", () => {
    expect(categoriaCasuale(7, ["cibi"])).toBe("cibi");
  });
});
