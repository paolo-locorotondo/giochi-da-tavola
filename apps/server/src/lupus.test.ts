import { describe, expect, it } from "vitest";
import type { Vista } from "@gdt/lupus/online";
import { creaStanza, eseguiAzione, mancantiDi, vistaDi as vistaGenerica, type Stanza } from "./stanze";

const vistaDi = (s: Stanza, token: string, connesso?: (t: string) => boolean): Vista => vistaGenerica(s, token, connesso);

const NOMI = ["Anna", "Bruno", "Carla", "Dario", "Elena", "Fabio", "Gina", "Ivo", "Luca", "Marta", "Nino", "Olga", "Pia", "Rino"];

/** Stanza di Lupus con `n` nomi: l'organizzatore è il posto 1, gli altri telefoni `t2`, `t3`… */
function inSala(n = 8, config: unknown = {}): Stanza {
  const s = creaStanza("ABCDE", NOMI.slice(0, n), config, "host", "lupus");
  eseguiAzione(s, "host", { tipo: "occupa", posto: 1 });
  for (let p = 2; p <= n; p++) {
    s.telefoni.set(`t${p}`, null);
    eseguiAzione(s, `t${p}`, { tipo: "occupa", posto: p });
  }
  return s;
}
const token = (posto: number) => (posto === 1 ? "host" : `t${posto}`);
const tutti = (s: Stanza) => [...s.telefoni.keys()];
const ruoloDi = (s: Stanza, posto: number) => s.stato.partita.ruoli[posto] as string;
const inNotte = (n = 8, config: unknown = {}) => {
  const s = inSala(n, config);
  eseguiAzione(s, "host", { tipo: "avvia" });
  for (const t of tutti(s)) eseguiAzione(s, t, { tipo: "pronto" });
  return s;
};

describe("stanza di Lupus sul server", () => {
  it("si crea con 8-24 nomi e la configurazione viene controllata", () => {
    expect(() => creaStanza("ABCDE", NOMI.slice(0, 5), {}, "h", "lupus")).toThrow("pochiGiocatori");
    expect(() => creaStanza("ABCDE", NOMI.slice(0, 8), { speciali: ["x"] }, "h", "lupus")).toThrow("configNonValida");
    expect(() => creaStanza("ABCDE", NOMI.slice(0, 8), { svelaRuoli: true }, "h", "lupus")).not.toThrow();
  });

  it("solo l'organizzatore avvia, e solo con almeno 8 posti scelti", () => {
    const s = creaStanza("ABCDE", NOMI.slice(0, 12), {}, "host", "lupus");
    eseguiAzione(s, "host", { tipo: "occupa", posto: 1 });
    for (let p = 2; p <= 7; p++) {
      s.telefoni.set(`t${p}`, null);
      eseguiAzione(s, `t${p}`, { tipo: "occupa", posto: p });
    }
    expect(() => eseguiAzione(s, "host", { tipo: "avvia" })).toThrow("pochiHannoScelto");
    s.telefoni.set("t8", null);
    eseguiAzione(s, "t8", { tipo: "occupa", posto: 8 });
    expect(() => eseguiAzione(s, "t2", { tipo: "avvia" })).toThrow("soloHost");
    eseguiAzione(s, "host", { tipo: "avvia" });
    expect(vistaDi(s, "host").fase).toBe("carte");
    // Chi arriva dopo l'avvio non entra.
    s.telefoni.set("tardi", null);
    expect(() => eseguiAzione(s, "tardi", { tipo: "occupa", posto: 9 })).toThrow("giaIniziataAspetta");
  });

  it("ogni telefono vede la propria carta e nessun'altra; la notte inizia quando l'hanno vista tutti", () => {
    const s = inSala();
    eseguiAzione(s, "host", { tipo: "avvia" });
    for (let p = 1; p <= 8; p++) {
      const v = vistaDi(s, token(p));
      expect(v.carta?.ruolo).toBe(ruoloDi(s, p));
      expect(v.nomi.every((n) => n.ruolo === null)).toBe(true);
    }
    // Niente sollecito: il server non sa chi manca, così nessun telefono vibra e rivela chi ha ancora da fare.
    expect(mancantiDi(s)).toEqual([]);
    for (const t of tutti(s).slice(1)) eseguiAzione(s, t, { tipo: "pronto" });
    expect(vistaDi(s, "host").fase).toBe("carte");
    eseguiAzione(s, "host", { tipo: "pronto", chi: 5 }); // il «chi» mandato dalla rete si ignora
    expect(vistaDi(s, "t2").fase).toBe("notte");
  });

  it("NIENTE FUGHE: nel testo mandato a un telefono non compaiono ruoli, scelte o proposte altrui", () => {
    const s = inNotte(13); // massoni, medico, gufo, medium, indemoniato, veggente, lupi
    const ruoli = ["lupo", "veggente", "medico", "indemoniato", "massone", "medium", "gufo", "contadino"];
    const copia = (v: Vista) => JSON.stringify(v);
    const controlla = () => {
      for (let p = 1; p <= 13; p++) {
        const v = vistaDi(s, token(p));
        const json = copia(v);
        // I ruoli compaiono solo nella carta (il mio) e nella composizione (pubblica): tolti quelli, nessun altro.
        const senza = copia({ ...v, carta: null, composizione: [], azione: null, diario: [] });
        for (const r of ruoli) expect(senza, `posto ${p}: ${r}`).not.toContain(`"${r}"`);
        expect(v.nomi.every((n) => n.ruolo === null || !n.vivo || v.fase === "fine")).toBe(true);
        // Il mio diario e la mia azione parlano solo di me e dei miei compagni.
        if (v.azione) expect(json).toContain(`"fase":"${v.azione.fase}"`);
      }
    };
    // Si percorre l'intera notte, controllando dopo ogni mossa.
    for (let giri = 0; giri < 12 && vistaDi(s, "host").fase === "notte"; giri++) {
      controlla();
      const svegli = [...s.telefoni].filter(([t]) => vistaDi(s, t).azione !== null).map(([t]) => t);
      const a = vistaDi(s, svegli[0]!).azione!;
      // Solo i telefoni degli svegli hanno un'azione; tutti gli altri ne sono privi.
      for (const [t] of s.telefoni) expect(vistaDi(s, t).azione !== null).toBe(svegli.includes(t));
      if (a.sceglie) for (const t of svegli) eseguiAzione(s, t, { tipo: "scegli", posto: a.candidati[0]! });
      controlla();
      for (const t of svegli) eseguiAzione(s, t, { tipo: "conferma" });
    }
    controlla();
    expect(vistaDi(s, "host").fase).toBe("giorno");
  });

  it("chi non è sveglio non può scegliere né confermare, e non ottiene il risultato del veggente", () => {
    const s = inNotte(8);
    const veggente = [1, 2, 3, 4, 5, 6, 7, 8].find((p) => ruoloDi(s, p) === "veggente")!;
    const altro = [1, 2, 3, 4, 5, 6, 7, 8].find((p) => p !== veggente)!;
    expect(s.stato.partita.fase).toBe("veggente");
    expect(() => eseguiAzione(s, token(altro), { tipo: "scegli", posto: veggente })).toThrow("nonTocca");
    expect(() => eseguiAzione(s, token(altro), { tipo: "conferma" })).toThrow("nonTocca");
    eseguiAzione(s, token(veggente), { tipo: "scegli", posto: altro });
    expect(vistaDi(s, token(veggente)).azione?.risultato?.posto).toBe(altro);
    expect(JSON.stringify(vistaDi(s, token(altro)))).not.toContain("risultato\":{");
  });

  it("la notte non si salta: nemmeno l'organizzatore può farla avanzare per gli altri", () => {
    const s = inNotte(8);
    expect(() => eseguiAzione(s, "host", { tipo: "avanti" })).toThrow("nonSiAvanza");
    expect(vistaDi(s, "host").fase).toBe("notte");
  });

  it("solo l'organizzatore porta avanti il giorno; il voto si chiude quando hanno votato tutti", () => {
    const s = inNotte(8);
    // Si gioca la notte in modo che nessuno muoia e si arriva al giorno.
    for (let giri = 0; giri < 12 && vistaDi(s, "host").fase === "notte"; giri++) {
      const svegli = [...s.telefoni].filter(([t]) => vistaDi(s, t).azione !== null).map(([t]) => t);
      const a = vistaDi(s, svegli[0]!).azione!;
      if (a.sceglie) for (const t of svegli) eseguiAzione(s, t, { tipo: "scegli", posto: a.candidati[0]! });
      for (const t of svegli) eseguiAzione(s, t, { tipo: "conferma" });
    }
    expect(vistaDi(s, "t2").fase).toBe("giorno");
    expect(() => eseguiAzione(s, "t2", { tipo: "avanti" })).toThrow("soloHost");
    expect(() => eseguiAzione(s, "t2", { tipo: "vota", posto: 3 })).toThrow("nonSiVota");
    eseguiAzione(s, "host", { tipo: "avanti" });
    expect(vistaDi(s, "host").voto).not.toHaveProperty("mancanti");
    expect(mancantiDi(s)).toEqual([]);
    expect(() => eseguiAzione(s, "t2", { tipo: "vota", posto: 2 })).toThrow("votoNonValido");
    eseguiAzione(s, "t2", { tipo: "vota", posto: 3, chi: 5 });
    eseguiAzione(s, "t2", { tipo: "vota", posto: 4 }); // cambia idea
    expect(vistaDi(s, "t2").voto?.mioVoto).toBe(4);
    expect(vistaDi(s, "t3").voto?.mioVoto).toBeNull();
    expect(vistaDi(s, "t3").voto?.hannoVotato).toBe(1);
    // I voti degli altri non viaggiano: nella vista di t3 non compare il voto di t2.
    expect(JSON.stringify(vistaDi(s, "t3"))).not.toContain('"mioVoto":4');
    expect(mancantiDi(s)).toEqual([]);
  });

  it("il telefono caduto si riprende il posto da un altro e continua a vedere solo la sua carta", () => {
    const s = inNotte(8);
    const p = 3;
    const ruolo = ruoloDi(s, p);
    s.telefoni.set("nuovo", null);
    expect(() => eseguiAzione(s, "nuovo", { tipo: "riprendi", posto: p }, (t) => t === token(p))).toThrow("altroTelefono");
    eseguiAzione(s, "nuovo", { tipo: "riprendi", posto: p }, () => false);
    expect(vistaDi(s, "nuovo").io).toBe(p);
    expect(vistaDi(s, "nuovo").carta?.ruolo).toBe(ruolo);
    // Chi guarda senza posto non ha carta né azioni.
    s.telefoni.set("occhio", null);
    expect(vistaDi(s, "occhio").carta).toBeNull();
    expect(vistaDi(s, "occhio").azione).toBeNull();
  });

  it("la vista segna chi è collegato e chi organizza", () => {
    const s = inSala();
    const v = vistaDi(s, "t2", (t) => t === "host");
    expect(v.nomi.slice(0, 2).map((n) => [n.collegato, n.organizzatore])).toEqual([[true, true], [false, false]]);
  });
});
