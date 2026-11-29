import { describe, expect, it } from "vitest";
import { carteCheStanno } from "./cartePerRiga";

describe("carteCheStanno", () => {
  it("la prima carta intera, le altre con la parte minima visibile", () => {
    // 72 px di carta, 32 px visibili: in 343 px stanno 1 + floor(271/32) = 9 carte
    expect(carteCheStanno(343, 72, 32)).toBe(9);
    // un po' meno spazio (le carte da 80 px del ventaglio largo): 1 + floor(263/40) = 7
    expect(carteCheStanno(343, 80, 40)).toBe(7);
    // tanto spazio (PC): molte carte
    expect(carteCheStanno(1200, 112, 56)).toBe(20);
  });
  it("mai meno di una carta, anche con misure strane", () => {
    expect(carteCheStanno(50, 72, 32)).toBe(1);
    expect(carteCheStanno(0, 72, 32)).toBe(1);
    expect(carteCheStanno(300, 0, 32)).toBe(1);
  });
});
