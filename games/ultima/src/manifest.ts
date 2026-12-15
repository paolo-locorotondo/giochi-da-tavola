import { elenco, traduttore, type Lingua, type TestiGioco } from "@gdt/i18n";
import { dizionari } from "./locales";
import { vociPulsanti } from "./pulsanti";

export const manifest = {
  id: "ultima",
  online: true,
  /** true = in prova: nell'elenco ha il bordo rosso e il verme, aprendolo compare l'avviso. Oggi è finito il beta testing. */
  beta: false,
  minGiocatori: 2,
  /** Testi mostrati dall'app (elenco giochi, regolamento, ingranaggio) nella lingua scelta. */
  testi(lingua: Lingua): TestiGioco {
    const t = traduttore(dizionari, lingua);
    return {
      nome: t("nome"),
      descrizione: t("descrizione"),
      // Stesso testo di «Regolamento» in README.md del gioco: se cambi uno, cambia anche l'altro.
      regolamento: {
        passi: elenco(dizionari, lingua, "regolamentoPassi"),
        note: elenco(dizionari, lingua, "regolamentoNote"),
        // I pulsanti della partita: sul telefono alcuni hanno solo l'icona, qui c'è l'icona accanto al nome.
        sezioni: [{ titolo: t("pulsantiTitolo"), voci: vociPulsanti(elenco(dizionari, lingua, "pulsanti")) }],
      },
      impostazioni: [],
    };
  },
} as const;
