import { describe, expect, it } from "vitest";
import type { ContestoOnline, RichiestaOnline } from "@gdt/engine";
import { LIVELLI, VELOCITA, VELOCITA_ELENCO, creaGiocoLocale, eLivello, eVelocita } from "./logica";

/** Un gioco finto: ognuno a turno «passa»; dopo `giri` passate la partita finisce. */
interface Stato {
  fase: "sala" | "partita" | "fine";
  nomi: string[];
  occupati: number[];
  partita: { turno: number; fine: string | null; passate: number; segreto: number[] } | null;
  bot: { posto: number; livello?: string; ora?: number }[];
}
type Azione = { tipo: "occupa"; posto: number } | { tipo: "avvia"; seme: number } | { tipo: "passa"; posto: number } | { tipo: "bot"; posto: number; livello?: string; ora?: number };

class ErroreFinto extends Error {}

const nuovoStato = (nomi: string[]): Stato => ({ fase: "sala", nomi, occupati: [], partita: null, bot: [] });
function applica(s: Stato, a: Azione): Stato {
  switch (a.tipo) {
    case "occupa":
      return { ...s, occupati: [...s.occupati, a.posto] };
    case "avvia":
      return { ...s, fase: "partita", partita: { turno: 1, fine: null, passate: 0, segreto: s.nomi.map((_, i) => i + a.seme) } };
    case "passa":
    case "bot": {
      const p = s.partita!;
      if (a.posto !== p.turno) throw new ErroreFinto("nonTocca");
      const passate = p.passate + 1;
      const fine = passate >= 4 ? "finita" : null;
      const bot = a.tipo === "bot" ? [...s.bot, { posto: a.posto, livello: a.livello, ora: a.ora }] : s.bot;
      return { ...s, bot, fase: fine ? "fine" : "partita", partita: { ...p, passate, fine, turno: (p.turno % s.nomi.length) + 1 } };
    }
  }
}
const traduci = (_s: Stato, ctx: ContestoOnline, r: RichiestaOnline): Azione | null => {
  if (r.tipo === "passa") return { tipo: "passa", posto: ctx.posto! };
  if (r.tipo === "niente") return null;
  throw new ErroreFinto("azioneNonValida");
};
const vistaPer = (s: Stato, posto: number | null) => ({
  nomi: s.nomi.map((nome, i) => ({ posto: i + 1, nome, collegato: false, organizzatore: false })),
  mio: s.partita?.segreto[(posto ?? 1) - 1] ?? null,
});

const gioco = creaGiocoLocale({
  errore: (c) => new ErroreFinto(c),
  nuovoStato,
  applica,
  traduci,
  vistaPer,
  fasiSalvabili: ["partita"],
  controlla: ({ nomi }) => {
    if (nomi.length > 3) throw new ErroreFinto("numeroGiocatori");
  },
});
const seme = () => 7;
const codice = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as Error).message;
  }
  return null;
};
const partita = () => gioco.nuovaPartitaLocale({ nomi: ["Io", "B1", "B2"], livello: "medio", config: {} }, 10);

describe("livelli e velocità", () => {
  it("tre livelli e tre velocità, dalla più lenta", () => {
    expect(LIVELLI).toEqual(["facile", "medio", "difficile"]);
    expect(VELOCITA_ELENCO).toEqual(["lenta", "normale", "veloce"]);
    expect(VELOCITA.lenta).toBeGreaterThan(VELOCITA.normale);
    expect(VELOCITA.normale).toBeGreaterThan(VELOCITA.veloce);
  });
  it("riconosce solo i valori noti", () => {
    expect(eLivello("medio")).toBe(true);
    expect(eLivello("impossibile")).toBe(false);
    expect(eVelocita("veloce")).toBe(true);
    expect(eVelocita("toString")).toBe(false);
    expect(eVelocita(1)).toBe(false);
  });
});

describe("creaGiocoLocale", () => {
  it("occupa tutti i posti e avvia: tocca a me, al posto 1", () => {
    const p = partita();
    expect(p.stato.occupati).toEqual([1, 2, 3]);
    expect(p.stato.fase).toBe("partita");
    expect(p.livello).toBe("medio");
    expect(gioco.IO).toBe(1);
    expect(gioco.botDiTurno(p)).toBeNull();
  });
  it("controlla il livello e poi la configurazione del gioco", () => {
    expect(codice(() => gioco.nuovaPartitaLocale({ nomi: ["Io", "B1"], livello: "x" as never, config: {} }, 1))).toBe("configNonValida");
    expect(codice(() => gioco.nuovaPartitaLocale({ nomi: ["Io", "B1", "B2", "B3"], livello: "facile", config: {} }, 1))).toBe("numeroGiocatori");
  });
  it("le mie richieste passano dalla traduzione dell'online; mossaBot è vietata; null non cambia niente", () => {
    const p = partita();
    expect(codice(() => gioco.agisci(p, { tipo: "mossaBot", posto: 2 }, seme))).toBe("azioneNonValida");
    expect(gioco.agisci(p, { tipo: "niente" }, seme)).toBe(p);
    const dopo = gioco.agisci(p, { tipo: "passa" }, seme);
    expect(gioco.botDiTurno(dopo)).toBe(2);
  });
  it("i bot muovono col loro livello e con i campi in più; muoviBot non tocca lo stato se tocca a me", () => {
    const p = partita();
    expect(gioco.muoviBot(p)).toBe(p);
    const a = gioco.muoviBot(gioco.agisci(p, { tipo: "passa" }, seme), { ora: 123 });
    expect(a.stato.bot).toEqual([{ posto: 2, livello: "medio", ora: 123 }]);
    const b = gioco.muoviBot(a);
    expect(gioco.botDiTurno(b)).toBeNull(); // di nuovo a me
    const fine = gioco.agisci(b, { tipo: "passa" }, seme);
    expect(fine.stato.fase).toBe("fine");
    expect(gioco.botDiTurno(fine)).toBeNull();
  });
  it("la pausa è quella della velocità", () => {
    for (const v of VELOCITA_ELENCO) expect(gioco.pausaBot(partita(), v)).toBe(VELOCITA[v]);
  });
  it("la vista è quella del posto 1, con tutti collegati e io organizzatore", () => {
    const v = gioco.vistaLocale(partita());
    expect(v.mio).toBe(10);
    expect(v.nomi.every((n) => n.collegato)).toBe(true);
    expect(v.nomi.map((n) => n.organizzatore)).toEqual([true, false, false]);
  });
  it("salvataggio: accetta solo forma, fase, livello e velocità validi", () => {
    const p = partita();
    const ok = JSON.parse(JSON.stringify({ partita: p, velocita: "lenta" }));
    expect(gioco.eSalvataggio(ok)).toBe(true);
    expect(gioco.eSalvataggio({ ...ok, velocita: "turbo" })).toBe(false);
    expect(gioco.eSalvataggio({ ...ok, partita: { ...ok.partita, livello: "x" } })).toBe(false);
    expect(gioco.eSalvataggio({ ...ok, partita: { ...ok.partita, stato: { ...ok.partita.stato, fase: "fine" } } })).toBe(false);
    expect(gioco.eSalvataggio({ ...ok, partita: { ...ok.partita, stato: { ...ok.partita.stato, nomi: [1] } } })).toBe(false);
    expect(gioco.eSalvataggio({ ...ok, partita: { ...ok.partita, stato: { ...ok.partita.stato, partita: null } } })).toBe(false);
    expect(gioco.eSalvataggio(null)).toBe(false);
    expect(gioco.eSalvataggio("x")).toBe(false);
    expect(gioco.riprendi(p)).toBe(p);
  });
  it("vietate si possono cambiare", () => {
    const altro = creaGiocoLocale({ errore: (c) => new ErroreFinto(c), nuovoStato, applica, traduci, vistaPer, fasiSalvabili: ["partita"], vietate: ["mossaBot", "squadre"] });
    const p = altro.nuovaPartitaLocale({ nomi: ["Io", "B1"], livello: "facile", config: {} }, 1);
    expect(codice(() => altro.agisci(p, { tipo: "squadre" }, seme))).toBe("azioneNonValida");
  });
});
