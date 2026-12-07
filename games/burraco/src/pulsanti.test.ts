import { describe, expect, it } from "vitest";
import { elenco, LINGUE } from "@gdt/i18n";
import { dizionari } from "./locales";
import { ICONE_PULSANTI, vociPulsanti } from "./pulsanti";

describe.each(LINGUE)("guida ai pulsanti (%s)", (lingua) => {
  const righe = elenco(dizionari, lingua, "pulsanti");

  it("una riga per ogni icona, nello stesso ordine", () => {
    expect(righe).toHaveLength(ICONE_PULSANTI.length);
  });

  it("ogni riga ha nome e spiegazione, e l'icona giusta", () => {
    const voci = vociPulsanti(righe);
    expect(voci.map((v) => v.icona)).toEqual([...ICONE_PULSANTI]);
    for (const v of voci) {
      expect(v.nome.length).toBeGreaterThan(2);
      expect(v.testo.length).toBeGreaterThan(5);
    }
  });
});
