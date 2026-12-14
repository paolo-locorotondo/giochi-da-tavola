import { describe, expect, it } from "vitest";
import { CARTE } from "./carte";
import { chiudiTurno, descrittoreDellaMano, descrittoreDiTurno, eFinita, giroCorrente, maniTotali, nuovaPartita, numeroGiocatori, type Membri } from "./logica";
import { leggiSalvataggio, migraPartita, VERSIONE_SALVATAGGIO } from "./salvataggio";
import { validaMembri, MAX_MEMBRI } from "./validazione";
import { MAX_CARATTERI_NOME } from "@gdt/engine";

/** Sequenza dei nomi per le prime `n` mani. */
const sequenza = (membri: Membri, n: number) => Array.from({ length: n }, (_, i) => descrittoreDellaMano(membri, i).nome);

const BLU_ROSSI: Membri = [["B1", "B2", "B3", "B4"], ["R1", "R2", "R3"]];

describe("ordine delle mani: esempio di Blu (4) e Rossi (3), 2 giri = 14 mani", () => {
  it("riproduce esattamente i tre giri dell'esempio", () => {
    const tre = sequenza(BLU_ROSSI, 21);
    expect(tre.slice(0, 7)).toEqual(["B1", "R1", "B2", "R2", "B3", "R3", "B4"]); // giro 1
    expect(tre.slice(7, 14)).toEqual(["R1", "B1", "R2", "B2", "R3", "B3", "R1"]); // giro 2
    expect(tre.slice(14, 21)).toEqual(["B4", "R2", "B1", "R3", "B2", "R1", "B3"]); // giro 3
  });

  it("l'alternanza delle squadre continua tra i giri (il giro 2 apre con Rossi)", () => {
    const squadre = Array.from({ length: 21 }, (_, i) => descrittoreDellaMano(BLU_ROSSI, i).squadra);
    expect(squadre.slice(0, 7)).toEqual([0, 1, 0, 1, 0, 1, 0]);
    expect(squadre.slice(7, 14)).toEqual([1, 0, 1, 0, 1, 0, 1]);
    expect(squadre.slice(14, 21)).toEqual([0, 1, 0, 1, 0, 1, 0]);
  });

  it("14 mani totali e 2 giri", () => {
    expect(numeroGiocatori(BLU_ROSSI)).toBe(7);
    expect(maniTotali(BLU_ROSSI, 2)).toBe(14);
  });

  it("la partita finisce alla mano 14 e giroCorrente segue i giri", () => {
    let p = nuovaPartita(["Blu", "Rossi"], 2, 60, CARTE, 1, [], BLU_ROSSI);
    expect(giroCorrente(p)).toBe(1);
    for (let i = 0; i < 7; i++) p = chiudiTurno(p, { corrette: [], saltate: [], errori: [] });
    expect(giroCorrente(p)).toBe(2);
    expect(eFinita(p)).toBe(false);
    for (let i = 7; i < 14; i++) p = chiudiTurno(p, { corrette: [], saltate: [], errori: [] });
    expect(eFinita(p)).toBe(true);
    expect(p.storico.map((x) => x.descrittore)).toEqual(sequenza(BLU_ROSSI, 14));
  });
});

describe("ordine delle mani: altri casi", () => {
  it("1 contro 1: si alternano sempre", () => {
    expect(sequenza([["Ada"], ["Bruno"]], 4)).toEqual(["Ada", "Bruno", "Ada", "Bruno"]);
  });

  it("2 contro 2: ognuno parla una volta a giro, squadre alternate", () => {
    const m: Membri = [["A1", "A2"], ["B1", "B2"]];
    expect(sequenza(m, 8)).toEqual(["A1", "B1", "A2", "B2", "A1", "B1", "A2", "B2"]);
  });

  it("5 contro 2: chi ha più membri apre; in 7 mani il giro dopo riprende dove era rimasto", () => {
    const m: Membri = [["A1", "A2", "A3", "A4", "A5"], ["B1", "B2"]];
    expect(sequenza(m, 14)).toEqual([
      "A1", "B1", "A2", "B2", "A3", "B1", "A4",
      "B2", "A5", "B1", "A1", "B2", "A2", "B1",
    ]);
    expect(descrittoreDellaMano(m, 0).squadra).toBe(0);
    expect(descrittoreDellaMano(m, 1).squadra).toBe(1);
  });

  it("a parità apre la prima squadra", () => {
    expect(descrittoreDellaMano([["A"], ["B"]], 0).squadra).toBe(0);
    expect(descrittoreDellaMano([["A", "B"], ["C", "D"]], 0).squadra).toBe(0);
  });

  it("la squadra che apre può avere meno membri se è l'altra ad averne di più", () => {
    expect(descrittoreDellaMano([["A"], ["B", "C", "D"]], 0).squadra).toBe(1);
  });

  it("senza membri: due giocatori virtuali, giri = vecchi turni per squadra (2 × giri mani)", () => {
    const vuoti: Membri = [[], []];
    expect(maniTotali(vuoti, 3)).toBe(6);
    const p = nuovaPartita(["A", "B"], 3, 60, CARTE, 1);
    expect(maniTotali(p.membri, p.giri)).toBe(6);
    expect(sequenza(vuoti, 6)).toEqual([null, null, null, null, null, null]);
    expect([0, 1, 2, 3, 4, 5].map((i) => descrittoreDellaMano(vuoti, i).squadra)).toEqual([0, 1, 0, 1, 0, 1]);
    expect(descrittoreDiTurno(p).squadra).toBe(0);
  });

  it("descrittoreDiTurno guarda avanti di `dopo` mani", () => {
    const p = nuovaPartita(["A", "B"], 2, 60, CARTE, 1, [], BLU_ROSSI);
    expect(descrittoreDiTurno(p).nome).toBe("B1");
    expect(descrittoreDiTurno(p, 1).nome).toBe("R1");
  });
});

describe("validaMembri", () => {
  it("nessun membro in nessuna squadra va bene (si gioca per squadre)", () => {
    expect(validaMembri("", "  \n ")).toEqual({ ok: true, membri: [[], []] });
  });

  it("righe vuote ignorate, spazi tolti, ordine mantenuto", () => {
    expect(validaMembri(" Ada \n\n Bea ", "Carlo")).toEqual({ ok: true, membri: [["Ada", "Bea"], ["Carlo"]] });
  });

  it("1 contro 1 è valido", () => {
    expect(validaMembri("Ada", "Bruno")).toEqual({ ok: true, membri: [["Ada"], ["Bruno"]] });
  });

  it("membri in una sola squadra: errore unaSolaSquadra, con la squadra che ne è senza", () => {
    expect(validaMembri("Ada", "")).toEqual({ ok: false, errore: { codice: "unaSolaSquadra", squadra: 1 } });
    expect(validaMembri("  \n", "Bruno")).toEqual({ ok: false, errore: { codice: "unaSolaSquadra", squadra: 0 } });
  });

  it("più di MAX_MEMBRI per squadra: troppiMembri", () => {
    const undici = Array.from({ length: MAX_MEMBRI + 1 }, (_, i) => `P${i}`).join("\n");
    expect(validaMembri(undici, "X")).toEqual({ ok: false, errore: { codice: "troppiMembri", squadra: 0 } });
    expect(validaMembri(Array.from({ length: MAX_MEMBRI }, (_, i) => `P${i}`).join("\n"), "X").ok).toBe(true);
  });

  it("doppioni rifiutati ignorando maiuscole, anche tra le due squadre", () => {
    expect(validaMembri("Ada\nada", "Bruno")).toEqual({ ok: false, errore: { codice: "doppione", squadra: 0, nome: "ada" } });
    expect(validaMembri("Ada", "BRUNO\nada")).toEqual({ ok: false, errore: { codice: "doppione", squadra: 1, nome: "ada" } });
  });

  it("i nomi troppo lunghi vengono accorciati", () => {
    const r = validaMembri("x".repeat(40), "Bruno");
    expect(r).toEqual({ ok: true, membri: [["x".repeat(MAX_CARATTERI_NOME)], ["Bruno"]] });
  });
});

describe("migrazione del salvataggio dal formato 1", () => {
  const vecchia = {
    squadre: [{ nome: "Rossi", punti: 2 }, { nome: "Blu", punti: 1 }],
    turniPerSquadra: 3,
    secondiTurno: 60,
    turno: 2,
    mazzo: CARTE.slice(0, 10),
    prossima: 4,
    storico: [
      { squadra: 0, turno: { corrette: ["x"], saltate: [], errori: [] } },
      { squadra: 1, turno: { corrette: [], saltate: ["y"], errori: [] } },
    ],
  };

  it("i turni per squadra diventano i giri, senza membri, e le mani totali restano uguali", () => {
    const p = migraPartita(vecchia as never);
    expect(p.giri).toBe(3);
    expect(p.membri).toEqual([[], []]);
    expect(maniTotali(p.membri, p.giri)).toBe(6);
    expect(p.storico[0]).toEqual({ squadra: 0, turno: { corrette: ["x"], saltate: [], errori: [] }, descrittore: null });
    expect(p.squadre).toEqual(vecchia.squadre);
  });

  it("il salvataggio vecchio con turno a metà torna con il tempo e il turno", () => {
    const raw = JSON.stringify({ partita: vecchia, fase: "gioco", turno: { corrette: ["a"], saltate: [], errori: [] }, fineTurno: 12345 });
    const s = leggiSalvataggio(raw);
    expect(s.versione).toBe(VERSIONE_SALVATAGGIO);
    expect(s.fase).toBe("gioco");
    expect(s.fineTurno).toBe(12345);
    expect(s.turno.corrette).toEqual(["a"]);
    expect(s.partita?.giri).toBe(3);
    expect(s.partita && descrittoreDiTurno(s.partita).squadra).toBe(0);
  });

  it("un vecchio turno senza istante di fine riparte da «pronti»", () => {
    const s = leggiSalvataggio(JSON.stringify({ partita: vecchia, fase: "gioco", turno: { corrette: ["a"], saltate: [], errori: [] } }));
    expect(s.fase).toBe("pronti");
    expect(s.partita?.giri).toBe(3);
  });

  it("un salvataggio nuovo torna identico (senza migrarlo due volte)", () => {
    const p = nuovaPartita(["A", "B"], 2, 60, CARTE, 3, [], BLU_ROSSI);
    const raw = JSON.stringify({ versione: VERSIONE_SALVATAGGIO, partita: p, fase: "pronti", turno: { corrette: [], saltate: [], errori: [] }, fineTurno: null });
    expect(leggiSalvataggio(raw).partita).toEqual(p);
  });

  it("testo rotto, assente o di una versione più nuova: nessuna partita", () => {
    expect(leggiSalvataggio(null).partita).toBeNull();
    expect(leggiSalvataggio("{non json").partita).toBeNull();
    expect(leggiSalvataggio(JSON.stringify({ versione: 99, partita: vecchia, fase: "pronti", turno: {}, fineTurno: null })).partita).toBeNull();
  });
});
