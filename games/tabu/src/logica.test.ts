import { describe, expect, it } from "vitest";
import { CARTE, type Carta } from "./carte";
import {
  avanzaCarta,
  cartaCorrente,
  carteDellaPartita,
  chiudiTurno,
  eFinita,
  fineTurnoDa,
  nuovaPartita,
  punteggioTurno,
  secondiRimasti,
  squadraDiTurno,
  scadeTurno,
  spostaCarta,
  vincitrice,
  type Turno,
  annullaUltima,
  scegliCarta,
  scelteAnnullabili,
  tornaACarta,
} from "./logica";

describe("carte", () => {
  it("hanno 5 parole vietate e nessun duplicato", () => {
    for (const c of CARTE) expect(c.vietate).toHaveLength(5);
    const parole = CARTE.map((c) => c.parola.toLowerCase());
    expect(new Set(parole).size).toBe(parole.length);
  });
});

describe("partita", () => {
  it("alterna le squadre, somma i punti e finisce", () => {
    let p = nuovaPartita(["A", "B"], 1, 60, CARTE, 1);
    expect(squadraDiTurno(p)).toBe(0);
    p = chiudiTurno(p, { corrette: ["x", "y", "z"], saltate: [], errori: ["q"] });
    expect(p.squadre[0].punti).toBe(2);
    expect(squadraDiTurno(p)).toBe(1);
    expect(eFinita(p)).toBe(false);
    p = chiudiTurno(p, { corrette: ["x"], saltate: [], errori: [] });
    expect(eFinita(p)).toBe(true);
    expect(vincitrice(p)).toBe(0);
  });
  it("conserva le carte di tutti i turni", () => {
    let p = nuovaPartita(["A", "B"], 1, 60, CARTE, 1);
    p = chiudiTurno(p, { corrette: ["x"], saltate: ["s"], errori: ["q"] });
    p = chiudiTurno(p, { corrette: ["y"], saltate: [], errori: [] });
    expect(p.storico).toHaveLength(2);
    expect(carteDellaPartita(p)).toEqual({ corrette: ["x", "y"], saltate: ["s"], errori: ["q"] });
  });
});

const turno = (corrette: number, errori = 0, saltate = 0): Turno => ({
  corrette: Array.from({ length: corrette }, (_, i) => `c${i}`),
  errori: Array.from({ length: errori }, (_, i) => `e${i}`),
  saltate: Array.from({ length: saltate }, (_, i) => `s${i}`),
});
const mazzo: Carta[] = [
  { parola: "uno", vietate: ["a", "b", "c", "d", "e"] },
  { parola: "due", vietate: ["f", "g", "h", "i", "l"] },
  { parola: "tre", vietate: ["m", "n", "o", "p", "q"] },
];

describe("nuovaPartita", () => {
  it("parte da zero con i parametri scelti", () => {
    const p = nuovaPartita(["Rossi", "Blu"], 5, 45, CARTE, 7);
    expect(p.squadre).toEqual([
      { nome: "Rossi", punti: 0 },
      { nome: "Blu", punti: 0 },
    ]);
    expect(p.giri).toBe(5);
    expect(p.membri).toEqual([[], []]);
    expect(p.secondiTurno).toBe(45);
    expect(p.turno).toBe(0);
    expect(p.prossima).toBe(0);
    expect(p.storico).toEqual([]);
  });

  it("mescola tutte le carte, senza perderne né aggiungerne", () => {
    const p = nuovaPartita(["A", "B"], 5, 60, CARTE, 7);
    expect(p.mazzo).toHaveLength(CARTE.length);
    expect(new Set(p.mazzo)).toEqual(new Set(CARTE));
  });

  it("le carte già uscite vanno in fondo al mazzo, dalla più vecchia", () => {
    const uscite = CARTE.slice(0, 3).map((c) => c.parola);
    const m = nuovaPartita(["A", "B"], 5, 60, CARTE, 7, uscite).mazzo;
    expect(m).toHaveLength(CARTE.length);
    expect(m.slice(-3).map((c) => c.parola)).toEqual(uscite);
    expect(new Set(m.slice(0, -3).map((c) => c.parola)).size).toBe(CARTE.length - 3);
  });

  it("stesso seme, stesso mazzo; semi diversi, ordine diverso", () => {
    const a = nuovaPartita(["A", "B"], 5, 60, CARTE, 7).mazzo;
    expect(nuovaPartita(["A", "B"], 5, 60, CARTE, 7).mazzo).toEqual(a);
    expect(nuovaPartita(["A", "B"], 5, 60, CARTE, 8).mazzo).not.toEqual(a);
  });

  it("non modifica l'elenco di carte ricevuto", () => {
    const copia = [...CARTE];
    nuovaPartita(["A", "B"], 5, 60, CARTE, 7);
    expect(CARTE).toEqual(copia);
  });
});

describe("carte in gioco", () => {
  it("avanzaCarta passa alla carta dopo senza toccare la partita di prima", () => {
    const p = nuovaPartita(["A", "B"], 1, 60, mazzo, 1);
    const dopo = avanzaCarta(p);
    expect(dopo.prossima).toBe(1);
    expect(p.prossima).toBe(0);
    expect(cartaCorrente(dopo)).toBe(p.mazzo[1]);
  });

  it("finito il mazzo non ricomincia: niente carta già giocata che ritorna", () => {
    let p = nuovaPartita(["A", "B"], 1, 60, mazzo, 1);
    for (let i = 0; i < mazzo.length; i++) p = avanzaCarta(p);
    expect(() => cartaCorrente(p)).toThrow("Mazzo vuoto");
  });

  it("a tempo scaduto la carta aperta conta come passata e il turno dopo parte dalla successiva", () => {
    const p0 = nuovaPartita(["A", "B"], 2, 60, mazzo, 1);
    const aperta = cartaCorrente(p0);
    const { partita: dopo, turno: chiuso } = scadeTurno(p0, turno(0));
    expect(chiuso.saltate).toEqual([aperta.parola]);
    expect(dopo.prossima).toBe(1);
    const fine = chiudiTurno(dopo, chiuso);
    expect(cartaCorrente(fine)).not.toBe(aperta);
    expect(cartaCorrente(fine)).toBe(p0.mazzo[1]);
  });

  it("a tempo scaduto senza più carte il turno resta com'è", () => {
    const p0 = { ...nuovaPartita(["A", "B"], 1, 60, mazzo, 1), prossima: mazzo.length };
    const { turno: chiuso } = scadeTurno(p0, turno(0));
    expect(chiuso.saltate).toEqual([]);
  });

  it("le carte restano in ordine anche tra un turno e l'altro", () => {
    let p = avanzaCarta(avanzaCarta(nuovaPartita(["A", "B"], 2, 60, mazzo, 1)));
    p = chiudiTurno(p, turno(2));
    expect(cartaCorrente(p)).toBe(p.mazzo[2]);
  });

  it("con il mazzo vuoto segnala l'errore", () => {
    expect(() => cartaCorrente(nuovaPartita(["A", "B"], 1, 60, [], 1))).toThrow("Mazzo vuoto");
  });
});

describe("punteggioTurno", () => {
  it.each([
    [turno(0), 0],
    [turno(3), 3],
    [turno(3, 1), 2],
    [turno(1, 3), -2],
    [turno(2, 0, 10), 2],
  ])("%j → %i", (t, atteso) => {
    expect(punteggioTurno(t)).toBe(atteso);
  });
});

describe("chiudiTurno", () => {
  it("assegna i punti alla squadra giusta, alternando", () => {
    let p = nuovaPartita(["A", "B"], 3, 60, mazzo, 1);
    p = chiudiTurno(p, turno(3));
    p = chiudiTurno(p, turno(1));
    p = chiudiTurno(p, turno(2, 1));
    expect(p.squadre[0].punti).toBe(4);
    expect(p.squadre[1].punti).toBe(1);
    expect(p.storico.map((x) => x.squadra)).toEqual([0, 1, 0]);
    expect(squadraDiTurno(p)).toBe(1);
  });

  it("i punti possono andare sotto zero", () => {
    const p = chiudiTurno(nuovaPartita(["A", "B"], 1, 60, mazzo, 1), turno(0, 2));
    expect(p.squadre[0].punti).toBe(-2);
  });

  it("non modifica la partita ricevuta", () => {
    const p = nuovaPartita(["A", "B"], 1, 60, mazzo, 1);
    const copia = structuredClone(p);
    chiudiTurno(p, turno(3));
    expect(p).toEqual(copia);
  });
});

describe("fine e vincitrice", () => {
  it("la partita finisce dopo i giri (senza membri: 2 mani a giro)", () => {
    let p = nuovaPartita(["A", "B"], 3, 60, mazzo, 1);
    for (let i = 0; i < 6; i++) {
      expect(eFinita(p)).toBe(false);
      p = chiudiTurno(p, turno(1));
    }
    expect(eFinita(p)).toBe(true);
  });

  it("vince la seconda squadra se ha più punti", () => {
    let p = nuovaPartita(["A", "B"], 1, 60, mazzo, 1);
    p = chiudiTurno(chiudiTurno(p, turno(1)), turno(4));
    expect(vincitrice(p)).toBe(1);
  });

  it("a parità di punti è pareggio", () => {
    let p = nuovaPartita(["A", "B"], 1, 60, mazzo, 1);
    expect(vincitrice(p)).toBeNull();
    p = chiudiTurno(chiudiTurno(p, turno(2)), turno(3, 1));
    expect(vincitrice(p)).toBeNull();
  });

  it("carteDellaPartita è vuota prima di ogni turno", () => {
    expect(carteDellaPartita(nuovaPartita(["A", "B"], 1, 60, mazzo, 1))).toEqual({ corrette: [], saltate: [], errori: [] });
  });
});

describe("tempo del turno dopo un refresh", () => {
  it("l'istante di fine è l'ora d'inizio più la durata", () => {
    expect(fineTurnoDa(1_000, 60)).toBe(61_000);
  });

  it("i secondi rimasti scendono con l'orologio, arrotondati per eccesso", () => {
    const fine = fineTurnoDa(0, 60);
    expect(secondiRimasti(fine, 0)).toBe(60);
    expect(secondiRimasti(fine, 20_000)).toBe(40);
    expect(secondiRimasti(fine, 59_100)).toBe(1);
  });

  it("scaduto o oltre la scadenza: zero, mai negativo", () => {
    const fine = fineTurnoDa(0, 60);
    expect(secondiRimasti(fine, 60_000)).toBe(0);
    expect(secondiRimasti(fine, 3_600_000)).toBe(0);
  });
});

describe("torna indietro", () => {
  const vuoto: Turno = { corrette: [], saltate: [], errori: [], scelte: [] };
  it("annulla le scelte una alla volta, dall'ultima, e corregge il punteggio", () => {
    let t = scegliCarta(vuoto, "mare", "corretta");
    t = scegliCarta(t, "sole", "errore");
    t = scegliCarta(t, "luna", "saltata");
    expect(punteggioTurno(t)).toBe(0);
    expect(scelteAnnullabili(t)).toBe(3);
    const a = annullaUltima(t)!;
    expect(a.scelta).toEqual({ parola: "luna", esito: "saltata" });
    expect(a.turno.saltate).toEqual([]);
    const b = annullaUltima(a.turno)!;
    // il «vietata detta» per sbaglio sparisce: il −1 non c'è più
    expect(b.scelta).toEqual({ parola: "sole", esito: "errore" });
    expect(b.turno.errori).toEqual([]);
    expect(punteggioTurno(b.turno)).toBe(1);
    const c = annullaUltima(b.turno)!;
    expect(c.turno).toEqual(vuoto);
    expect(annullaUltima(c.turno)).toBeNull();
  });
  it("un turno salvato senza l'ordine delle scelte non si annulla", () => {
    expect(scelteAnnullabili({ corrette: ["mare"], saltate: [], errori: [] })).toBe(0);
    expect(annullaUltima({ corrette: ["mare"], saltate: [], errori: [] })).toBeNull();
  });
  it("la carta torna indietro nel mazzo, mai prima della prima", () => {
    const p = nuovaPartita(["A", "B"], 2, 60, [{ parola: "x", vietate: [] }, { parola: "y", vietate: [] }] as never, 1);
    expect(tornaACarta(p).prossima).toBe(0);
    expect(tornaACarta(avanzaCarta(avanzaCarta(p))).prossima).toBe(1);
  });
});

describe("correzione del turno a fine turno", () => {
  it("una carta indovinata si può spostare fra le vietate: il punteggio del turno cambia", () => {
    const t = scegliCarta(scegliCarta({ corrette: [], saltate: [], errori: [] }, "Pizza", "corretta"), "Pane", "corretta");
    const corretto = spostaCarta(t, "Pizza", "corretta", "errore");
    expect(corretto.corrette).toEqual(["Pane"]);
    expect(corretto.errori).toEqual(["Pizza"]);
    expect(punteggioTurno(corretto)).toBe(0);
    expect(punteggioTurno(t)).toBe(2);
  });

  it("spostare una carta da passata a indovinata aggiorna la lista e le scelte", () => {
    const t = scegliCarta({ corrette: [], saltate: [], errori: [] }, "Gelato", "saltata");
    const sistemato = spostaCarta(t, "Gelato", "saltata", "corretta");
    expect(sistemato.saltate).toEqual([]);
    expect(sistemato.corrette).toEqual(["Gelato"]);
    expect(sistemato.scelte).toEqual([{ parola: "Gelato", esito: "corretta" }]);
  });

  it("una carta che non è nella lista di partenza non cambia nulla", () => {
    const t = { corrette: ["A"], saltate: [], errori: [] };
    expect(spostaCarta(t, "B", "corretta", "errore")).toBe(t);
  });

  it("dopo lo spostamento «Torna indietro» annulla l'esito corretto", () => {
    const t = scegliCarta({ corrette: [], saltate: [], errori: [] }, "Pizza", "corretta");
    const sposta = spostaCarta(t, "Pizza", "corretta", "errore");
    const annullata = annullaUltima(sposta);
    expect(annullata?.scelta).toEqual({ parola: "Pizza", esito: "errore" });
    expect(annullata?.turno.errori).toEqual([]);
  });
});
