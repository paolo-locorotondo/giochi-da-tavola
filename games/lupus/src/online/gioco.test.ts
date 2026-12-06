import { describe, expect, it } from "vitest";
import { applica, lupusOnline, mancanti, nuovoStato, specialiPer, vistaPer, type StatoOnline, type Vista } from "./gioco";
import type { Ruolo } from "../logica";

const NOMI = ["Anna", "Bruno", "Carla", "Dario", "Elena", "Fabio", "Gina", "Ivo", "Luca", "Marta", "Nino", "Olga", "Pia", "Rino", "Sara", "Teo"];
const nomi = (n: number) => NOMI.slice(0, n);

/** Stanza con `n` nomi, tutti seduti, partita avviata e carte viste: si è nella prima notte. */
function avviata(n = 8, config: unknown = {}, seme = 7, seduti = n): StatoOnline {
  let s = nuovoStato(nomi(n), config);
  for (let p = 1; p <= seduti; p++) s = applica(s, { tipo: "occupa", posto: p });
  return applica(s, { tipo: "avvia", seme });
}
function inNotte(n = 8, config: unknown = {}, seme = 7): StatoOnline {
  let s = avviata(n, config, seme);
  for (const p of s.inGioco) s = applica(s, { tipo: "pronto", chi: p });
  return s;
}
const ruolo = (s: StatoOnline, p: number) => s.partita!.ruoli[p] as Ruolo;
const con = (s: StatoOnline, r: Ruolo) => s.inGioco.filter((p) => ruolo(s, p) === r);
const vivi = (s: StatoOnline) => s.partita!.vivi;
const tutteLeViste = (s: StatoOnline): Vista[] => s.nomi.map((_, i) => vistaPer(s, i + 1, i === 0));

/** Esegue la notte: ogni ruolo sveglio sceglie `scelte[fase]` (o il primo candidato) e conferma. */
function giocaNotte(s: StatoOnline, scelte: Partial<Record<string, number>> = {}): StatoOnline {
  for (let giri = 0; giri < 20 && vistaPer(s, null, false).fase === "notte"; giri++) {
    const svegli = s.inGioco.filter((p) => vistaPer(s, p, false).azione !== null);
    const a = vistaPer(s, svegli[0]!, false).azione!;
    if (a.sceglie) {
      const bersaglio = scelte[a.fase] ?? a.candidati[0]!;
      for (const p of svegli) s = applica(s, { tipo: "scegli", chi: p, posto: bersaglio });
    }
    for (const p of svegli) s = applica(s, { tipo: "conferma", chi: p });
  }
  return s;
}

/** Tutti votano `contro` (chi non può votare lui vota il primo candidato diverso da sé). */
function votaTutti(s: StatoOnline, contro: number): StatoOnline {
  const v = vistaPer(s, null, false).voto!;
  for (const p of s.inGioco) {
    const mia = vistaPer(s, p, false).voto;
    if (!mia?.possoVotare) continue;
    const posto = p !== contro && v.candidati.includes(contro) ? contro : v.candidati.find((c) => c !== p)!;
    s = applica(s, { tipo: "vota", chi: p, posto });
  }
  return s;
}

describe("Lupus online: creazione e sala", () => {
  it("controlla nomi e impostazioni", () => {
    expect(() => nuovoStato(nomi(7), {})).toThrow("pochiGiocatori:8");
    expect(() => nuovoStato([...nomi(7), "anna"], {})).toThrow("nomiUguali");
    expect(() => nuovoStato(nomi(8), { speciali: ["drago"] })).toThrow("configNonValida");
    expect(() => nuovoStato(nomi(8), { svelaRuoli: "sì" })).toThrow("configNonValida");
    expect(nuovoStato(nomi(8), { speciali: ["medico"] }).config).toEqual({ speciali: ["medico"], svelaRuoli: false, primaNotteSenzaVittima: true });
  });

  it("si parte solo con almeno 8 seduti; chi non è entrato resta fuori", () => {
    let s = nuovoStato(nomi(10), {});
    for (let p = 1; p <= 7; p++) s = applica(s, { tipo: "occupa", posto: p });
    expect(() => applica(s, { tipo: "avvia", seme: 1 })).toThrow("pochiHannoScelto:8");
    s = applica(s, { tipo: "occupa", posto: 10 });
    s = applica(s, { tipo: "avvia", seme: 1 });
    expect(s.inGioco).toEqual([1, 2, 3, 4, 5, 6, 7, 10]);
    expect(Object.keys(s.partita!.ruoli).map(Number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 10]);
    expect(s.partita!.giocatori.map((g) => g.nome)).toEqual(["Anna", "Bruno", "Carla", "Dario", "Elena", "Fabio", "Gina", "Marta"]);
    expect(vistaPer(s, 8, false).carta).toBeNull();
  });

  it("gli speciali scelti entrano solo finché restano contadini", () => {
    expect(specialiPer(8, ["medico", "massone", "criceto"])).toEqual(["medico", "massone", "criceto"]);
    expect(specialiPer(8, ["medium", "indemoniato", "medico", "gufo", "massone", "criceto"])).toEqual(["medium", "indemoniato", "medico", "gufo", "criceto"]);
    expect(specialiPer(9, null)).toEqual(["medium"]);
  });
});

describe("Lupus online: carte e segreti", () => {
  it("ognuno vede solo la sua carta; la notte parte quando l'hanno vista tutti", () => {
    let s = avviata();
    for (const p of s.inGioco) {
      const v = vistaPer(s, p, false);
      expect(v.fase).toBe("carte");
      expect(v.carta?.ruolo).toBe(ruolo(s, p));
      expect(v.carta?.compagni).toEqual([]);
      expect(v.nomi.every((x) => x.ruolo === null)).toBe(true);
    }
    expect(mancanti(s)).toHaveLength(8);
    for (const p of s.inGioco.slice(0, 7)) s = applica(s, { tipo: "pronto", chi: p });
    expect(vistaPer(s, 1, false).pronti.quanti).toBe(7);
    s = applica(s, { tipo: "pronto", chi: 8 });
    expect(vistaPer(s, 1, false).fase).toBe("notte");
    expect(vistaPer(s, 1, false).notte).toBe(1);
  });

  it("di notte solo chi ha il ruolo chiamato riceve un'azione; nessuna vista porta ruoli altrui", () => {
    const s = inNotte(13); // con massoni, medico, gufo, indemoniato, medium
    expect(s.partita!.fase).toBe("massoni");
    const massoni = con(s, "massone");
    for (const p of s.inGioco) {
      const v = vistaPer(s, p, false);
      if (massoni.includes(p)) {
        expect(v.azione?.fase).toBe("massoni");
        expect(v.azione?.massoni).toEqual(massoni);
        expect(v.carta?.compagni).toEqual(massoni.filter((x) => x !== p));
      } else {
        expect(v.azione).toBeNull();
        expect(v.carta?.compagni).toEqual([]);
      }
      expect(v.nomi.every((x) => x.ruolo === null)).toBe(true);
    }
    // Chi guarda senza posto non vede né carta né azioni.
    const spettatore = vistaPer(s, null, true);
    expect(spettatore.carta).toBeNull();
    expect(spettatore.azione).toBeNull();
    expect(spettatore.diario).toEqual([]);
  });

  it("le viste di due contadini sono uguali in ogni fase della notte (a parte la propria carta e il posto)", () => {
    let s = inNotte(16, {}, 3);
    const [a, b] = con(s, "contadino");
    const neutra = (v: Vista) => ({ ...v, io: null, carta: null, diario: [], pronti: null });
    for (let giri = 0; giri < 10 && vistaPer(s, null, false).fase === "notte"; giri++) {
      expect(neutra(vistaPer(s, a!, false))).toEqual(neutra(vistaPer(s, b!, false)));
      expect(neutra(vistaPer(s, a!, false))).toEqual(neutra(vistaPer(s, null, false)));
      const svegli = s.inGioco.filter((p) => vistaPer(s, p, false).azione !== null);
      const az = vistaPer(s, svegli[0]!, false).azione!;
      if (az.sceglie) for (const p of svegli) s = applica(s, { tipo: "scegli", chi: p, posto: az.candidati[0]! });
      for (const p of svegli) s = applica(s, { tipo: "conferma", chi: p });
    }
  });

  it("il veggente vede il risultato solo sul suo telefono e lo ritrova nel diario", () => {
    let s = inNotte(8);
    const [veggente] = con(s, "veggente");
    const lupo = con(s, "lupo")[0]!;
    expect(s.partita!.fase).toBe("veggente");
    expect(() => applica(s, { tipo: "scegli", chi: lupo, posto: veggente! })).toThrow("nonTocca");
    expect(() => applica(s, { tipo: "conferma", chi: veggente! })).toThrow("sceltaMancante");
    s = applica(s, { tipo: "scegli", chi: veggente!, posto: lupo });
    expect(() => applica(s, { tipo: "scegli", chi: veggente!, posto: con(s, "contadino")[0]! })).toThrow("sceltaFatta");
    expect(vistaPer(s, veggente!, false).azione?.risultato).toEqual({ posto: lupo, esito: "lupo" });
    for (const p of s.inGioco.filter((x) => x !== veggente)) expect(JSON.stringify(vistaPer(s, p, false))).not.toContain('"esito"');
    s = applica(s, { tipo: "conferma", chi: veggente! });
    expect(vistaPer(s, veggente!, false).diario).toEqual([{ notte: 1, fase: "veggente", posto: lupo, esito: "lupo", con: [] }]);
    expect(vistaPer(s, lupo, false).diario).toEqual([]);
  });

  it("i lupi si riconoscono la prima notte e da lì si conoscono", () => {
    let s = inNotte(8);
    s = giocaNotte(s.partita!.fase === "veggente" ? s : s, {});
    const lupi = con(s, "lupo");
    expect(vistaPer(s, lupi[0]!, false).carta?.compagni).toEqual([lupi[1]]);
    expect(vistaPer(s, lupi[0]!, false).diario.at(-1)).toMatchObject({ fase: "lupi", esito: "compagni", con: [lupi[1]] });
    // Prima notte senza vittima: nessuno è morto.
    expect(vistaPer(s, 1, false).fase).toBe("giorno");
    expect(vistaPer(s, 1, false).mortiNotte).toEqual([]);
  });

  it("i lupi devono essere d'accordo sulla vittima", () => {
    let s = inNotte(8, { primaNotteSenzaVittima: false });
    const [vg] = con(s, "veggente");
    s = applica(s, { tipo: "scegli", chi: vg!, posto: con(s, "contadino")[0]! });
    s = applica(s, { tipo: "conferma", chi: vg! });
    expect(s.partita!.fase).toBe("lupi");
    const [l1, l2] = con(s, "lupo");
    const [c1, c2] = con(s, "contadino");
    s = applica(s, { tipo: "scegli", chi: l1!, posto: c1! });
    s = applica(s, { tipo: "scegli", chi: l2!, posto: c2! });
    expect(vistaPer(s, l1!, false).azione).toMatchObject({ mia: c1, scelta: null, proposte: { [l1!]: c1, [l2!]: c2 } });
    expect(() => applica(s, { tipo: "conferma", chi: l1! })).toThrow("nessunAccordo");
    expect(() => applica(s, { tipo: "scegli", chi: l1!, posto: l2! })).toThrow("sceltaNonValida");
    s = applica(s, { tipo: "scegli", chi: l2!, posto: c1! });
    expect(vistaPer(s, l2!, false).azione?.scelta).toBe(c1);
    s = applica(s, { tipo: "conferma", chi: l1! });
    expect(vistaPer(s, l1!, false).azione?.confermati).toBe(1);
    s = applica(s, { tipo: "conferma", chi: l2! });
    expect(vistaPer(s, 1, false).mortiNotte).toEqual([c1]);
    expect(vivi(s)).not.toContain(c1);
  });

  it("di notte non si sollecita nessuno (il telefono che vibra direbbe chi è sveglio)", () => {
    const s = inNotte(8);
    expect(vistaPer(s, null, false).fase).toBe("notte");
    expect(mancanti(s)).toEqual([]);
  });

  it("i ruoli dei morti si vedono solo se la partita li svela", () => {
    for (const svelaRuoli of [false, true]) {
      let s = giocaNotte(inNotte(8, { svelaRuoli, primaNotteSenzaVittima: false }));
      const [morto] = s.partita!.mortiNotte;
      expect(morto).toBeDefined();
      const r = vistaPer(s, 1, false).nomi.find((x) => x.posto === morto)!;
      expect(r.vivo).toBe(false);
      expect(r.ruolo).toBe(svelaRuoli ? ruolo(s, morto!) : null);
      s = s;
    }
  });
});

describe("Lupus online: giorno e voto", () => {
  it("primo turno: votano tutti tra i vivi; secondo turno solo i vivi non indiziati; poi esito e notte", () => {
    let s = giocaNotte(inNotte(8));
    expect(() => applica(s, { tipo: "vota", chi: 1, posto: 2 })).toThrow("nonSiVota");
    s = applica(s, { tipo: "avanti" });
    expect(vistaPer(s, 1, true).voto).toMatchObject({ turno: 1, totale: 8, hannoVotato: 0 });
    let v: Vista;
    expect(mancanti(s)).toHaveLength(8);
    expect(() => applica(s, { tipo: "vota", chi: 1, posto: 1 })).toThrow("votoNonValido");
    const bersaglio = con(s, "lupo")[0]!;
    s = votaTutti(s, bersaglio);
    v = vistaPer(s, 1, false);
    expect(v.fase).toBe("arringhe");
    expect(v.indiziati).toHaveLength(2);
    expect(v.indiziati![0]).toBe(bersaglio);
    expect(v.ultimoVoto?.turno).toBe(1);
    s = applica(s, { tipo: "avanti" });
    v = vistaPer(s, bersaglio, false);
    expect(v.voto).toMatchObject({ turno: 2, possoVotare: false, totale: 6 });
    s = votaTutti(s, bersaglio);
    v = vistaPer(s, 1, false);
    expect(v.fase).toBe("esito");
    expect(v.eliminato).toBe(bersaglio);
    s = applica(s, { tipo: "avanti" });
    expect(vistaPer(s, 1, false)).toMatchObject({ fase: "notte", notte: 2, eliminato: null, ultimoVoto: null });
  });

  it("anche i morti votano al primo turno, ma nessuno li può votare", () => {
    let s = giocaNotte(inNotte(8, { primaNotteSenzaVittima: false }));
    const [morto] = s.partita!.mortiNotte;
    s = applica(s, { tipo: "avanti" });
    const v = vistaPer(s, morto!, false).voto!;
    expect(v.possoVotare).toBe(true);
    expect(v.candidati).not.toContain(morto);
  });

  it("si gioca fino alla fine: lincia i lupi, vince il villaggio, poi nuova partita nella stessa sala", () => {
    let s = inNotte(8);
    for (let giorno = 0; giorno < 6 && vistaPer(s, 1, false).fase !== "fine"; giorno++) {
      s = giocaNotte(s);
      if (vistaPer(s, 1, false).fase === "fine") break;
      s = applica(s, { tipo: "avanti" });
      const lupo = con(s, "lupo").find((p) => vivi(s).includes(p))!;
      s = votaTutti(s, lupo);
      s = applica(s, { tipo: "avanti" });
      s = votaTutti(s, lupo);
      s = applica(s, { tipo: "avanti" });
    }
    const v = vistaPer(s, 1, false);
    expect(v.fase).toBe("fine");
    expect(v.vincitore).toBe("villaggio");
    expect(v.nomi.every((x) => x.ruolo !== null)).toBe(true);
    expect(v.vincitori.sort()).toEqual(s.inGioco.filter((p) => ruolo(s, p) !== "lupo").sort());
    expect(lupusOnline.momento(s)).toBe("fine");
    expect(() => applica(s, { tipo: "avvia", seme: 1 })).toThrow("giaIniziata");
    s = applica(s, { tipo: "nuova" });
    expect(vistaPer(s, 1, false).fase).toBe("sala");
    expect(s.occupati).toHaveLength(8);
    expect(lupusOnline.momento(s)).toBe("sala");
  });

  it("il gioco non sbaglia mai: in nessuna fase una vista ha ruoli prima della fine", () => {
    let s = inNotte(16, { primaNotteSenzaVittima: false }, 11);
    for (let giro = 0; giro < 8 && vistaPer(s, 1, false).fase !== "fine"; giro++) {
      for (const v of tutteLeViste(s)) expect(v.nomi.filter((x) => x.vivo).every((x) => x.ruolo === null)).toBe(true);
      s = giocaNotte(s);
      if (vistaPer(s, 1, false).fase === "fine") break;
      s = applica(s, { tipo: "avanti" });
      s = votaTutti(s, vistaPer(s, 1, false).voto!.candidati[0]!);
      s = applica(s, { tipo: "avanti" });
      s = votaTutti(s, vistaPer(s, 1, false).voto!.candidati[0]!);
      for (const v of tutteLeViste(s)) expect(v.nomi.filter((x) => x.vivo).every((x) => x.ruolo === null)).toBe(true);
      s = applica(s, { tipo: "avanti" });
    }
    expect(vistaPer(s, 1, false).fase).toBe("fine");
  });
});

describe("Lupus online: permessi", () => {
  const ctx = (posto: number | null, host = false) => ({ posto, host, seme: () => 42, ora: () => 0 });

  it("avvio, avanti e nuova solo per l'organizzatore", () => {
    const s = nuovoStato(nomi(8), {});
    expect(() => lupusOnline.traduci(s, ctx(2), { tipo: "avvia" })).toThrow("soloHost");
    expect(lupusOnline.traduci(s, ctx(1, true), { tipo: "avvia" })).toEqual({ tipo: "avvia", seme: 42 });
    expect(() => lupusOnline.traduci(s, ctx(2), { tipo: "avanti" })).toThrow("soloHost");
    expect(() => lupusOnline.traduci(s, ctx(2), { tipo: "nuova" })).toThrow("soloHost");
  });

  it("si agisce solo per il proprio posto: il «chi» mandato dalla rete non conta", () => {
    const s = nuovoStato(nomi(8), {});
    expect(lupusOnline.traduci(s, ctx(3), { tipo: "vota", posto: "5", chi: 7 })).toEqual({ tipo: "vota", chi: 3, posto: 5 });
    expect(lupusOnline.traduci(s, ctx(3), { tipo: "scegli", posto: 4, chi: 1 })).toEqual({ tipo: "scegli", chi: 3, posto: 4 });
    expect(() => lupusOnline.traduci(s, ctx(null), { tipo: "pronto" })).toThrow("scegliPrimaNome");
    expect(() => lupusOnline.traduci(s, ctx(3), { tipo: "occupa", posto: 1 })).toThrow("azioneNonValida");
  });
});
