import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { betaLetto, controllaMobile, fissaCaso, schermata } from "./aiuti";

test.beforeEach(({ page }) => fissaCaso(page));

const NOMI = ["Anna", "Luca", "Marco", "Sara", "Elena", "Paolo", "Giulia", "Matteo"];

/** Un telefono per ogni giocatore: il primo è l'organizzatore (la `page` del test). */
async function telefoni(browser: Browser, quanti: number): Promise<{ contesti: BrowserContext[]; pagine: Page[] }> {
  const contesti: BrowserContext[] = [];
  const pagine: Page[] = [];
  for (let i = 0; i < quanti; i++) {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
    await betaLetto(ctx);
    contesti.push(ctx);
    pagine.push(await ctx.newPage());
  }
  return { contesti, pagine };
}

/** I telefoni di chi in questo momento è sveglio (ha il pulsante per tornare a dormire). */
const CONFERMA = /torna a dormire|tornate a dormire/;
async function svegli(pagine: Page[]): Promise<Page[]> {
  const fuori: Page[] = [];
  for (const p of pagine) if (await p.getByRole("button", { name: CONFERMA }).isVisible()) fuori.push(p);
  return fuori;
}

/** Gioca la notte: ogni ruolo sveglio sceglie (tutti lo stesso: quello in `preferito`, se c'è) e conferma. */
async function giocaNotte(host: Page, pagine: Page[], preferito: (p: Page) => string | null = () => null) {
  for (let giri = 0; giri < 12; giri++) {
    if (await host.getByRole("heading", { name: "Il villaggio si risveglia" }).isVisible()) return;
    if (await host.getByRole("heading", { name: /^Vince|^Vincono/ }).isVisible()) return;
    const chi = await svegli(pagine);
    if (chi.length === 0) {
      await host.waitForTimeout(100);
      continue;
    }
    const scelte = chi[0]!.locator(".giocatori .btn:not([disabled])");
    if ((await scelte.count()) > 0) {
      const voluto = preferito(chi[0]!);
      const nome = voluto && (await chi[0]!.locator(".giocatori").getByRole("button", { name: voluto, exact: true }).isEnabled().catch(() => false)) ? voluto : (await scelte.first().textContent())!;
      for (const p of chi) await p.locator(".giocatori").getByRole("button", { name: nome, exact: true }).click();
    }
    for (const p of chi) {
      const b = p.getByRole("button", { name: CONFERMA });
      await expect(b).toBeEnabled();
      await b.click();
    }
    // Aspetta che la fase cambi (i pulsanti di conferma spariscono).
    for (const p of chi) await expect(p.getByRole("button", { name: CONFERMA })).toHaveCount(0);
  }
}

/** Ognuno che può votare vota `contro` (chi è `contro` vota il primo nome diverso). */
async function votaTutti(pagine: Page[], contro: string) {
  for (const p of pagine) {
    const lista = p.locator(".giocatori");
    if (!(await lista.isVisible())) continue;
    const bersaglio = lista.getByRole("button", { name: contro, exact: true });
    await ((await bersaglio.count()) > 0 ? bersaglio : lista.getByRole("button").first()).click();
  }
}

test("lupus online: otto telefoni, ruoli segreti, notte, voto e fine partita", async ({ browser, page }) => {
  test.setTimeout(180_000);
  const { contesti, pagine: altri } = await telefoni(browser, NOMI.length - 1);
  const pagine = [page, ...altri];
  try {
    // L'organizzatore crea la stanza e sceglie il suo nome.
    await page.goto("/lupus");
    await expect(page.getByRole("heading", { name: "Come giocate?" })).toBeVisible();
    await schermata(page, "online-modalita");
    await page.getByRole("button", { name: /Ognuno col suo telefono/ }).click();
    await page.getByLabel(/Giocatori/).fill(NOMI.join("\n"));
    await schermata(page, "online-crea");
    await page.getByRole("button", { name: "Crea la partita" }).click();
    await page.getByRole("button", { name: "Anna", exact: true }).click();
    await expect(page).toHaveURL(/\/lupus\/[A-Z0-9]{5}$/);
    const codice = page.url().split("/").pop()!;

    // Gli altri entrano dal link e toccano il proprio nome.
    for (const [i, p] of altri.entries()) {
      await p.goto(`/lupus/${codice}`);
      await p.getByRole("button", { name: NOMI[i + 1]!, exact: true }).click();
      await expect(p.getByRole("heading", { name: `Ciao ${NOMI[i + 1]}` })).toBeVisible();
    }
    await expect(page.getByText("Entrati: 8 su 8")).toBeVisible();
    await schermata(page, "online-sala", { maschera: [".accordion", ".invito"] });
    await page.getByRole("button", { name: "Avvia la partita (8)" }).click();

    // Carte: ognuno scopre solo il suo ruolo.
    const ruoli = new Map<Page, string>();
    await expect(altri[0]!.getByRole("button", { name: "Scopri il mio ruolo" })).toBeVisible();
    await schermata(altri[0]!, "online-carta-coperta", { maschera: [".accordion", ".chi-sono"] });
    for (const p of pagine) {
      await p.getByRole("button", { name: "Scopri il mio ruolo" }).click();
      // L'ultimo che scopre il ruolo fa scendere la notte: la carta sparisce, il ruolo si rilegge dal pulsante.
      const carta = p.locator(".carta .grande");
      const rivisto = !(await carta.isVisible().catch(() => false));
      if (rivisto) await p.getByRole("button", { name: "Rivedi il mio ruolo" }).click();
      ruoli.set(p, (await carta.textContent())!.trim());
      if (rivisto) await p.getByRole("button", { name: "Nascondi il mio ruolo" }).click();
    }
    const lupi = pagine.filter((p) => ruoli.get(p) === "Lupo");
    const veggente = pagine.find((p) => ruoli.get(p) === "Veggente")!;
    expect(lupi).toHaveLength(2);
    expect([...ruoli.values()].filter((r) => r === "Contadino")).toHaveLength(5);
    const nomeDi = (p: Page) => NOMI[pagine.indexOf(p)]!;

    // Prima notte: il veggente si sveglia per primo; tutti gli altri vedono la stessa schermata «dormi».
    await expect(veggente.getByRole("heading", { name: "Il veggente indaga" })).toBeVisible();
    // Un contadino che non organizza (i ruoli cambiano a ogni giro: il seme lo sceglie il server).
    const dorme = pagine.find((p) => ruoli.get(p) === "Contadino" && p !== page)!;
    await expect(dorme.getByRole("heading", { name: "Occhi chiusi. Il villaggio dorme." })).toBeVisible();
    await schermata(dorme, "online-notte-dormi", { maschera: [".accordion", ".chi-sono"] });
    for (const p of pagine.filter((x) => x !== veggente)) await expect(p.getByRole("button", { name: CONFERMA })).toHaveCount(0);
    await veggente.locator(".giocatori").getByRole("button", { name: nomeDi(lupi[0]!), exact: true }).click();
    await expect(veggente.locator(".schermata > p.grande")).toHaveText("È un lupo!");
    // Gli screenshot si fanno sui telefoni di chi non organizza (l'organizzatore ha in più «Chiudi la partita»); i ruoli li sceglie il server.
    if (veggente !== page) await schermata(veggente, "online-notte-veggente", { maschera: [".accordion", ".giocatori", ".chi-sono"] });
    for (const p of pagine.filter((x) => x !== veggente)) await expect(p.getByText("È un lupo!")).toHaveCount(0);
    await veggente.getByRole("button", { name: "Ho visto, torna a dormire" }).click();

    // I lupi si riconoscono (prima notte senza vittima): ognuno vede il nome dell'altro.
    await expect(lupi[0]!.getByText(`Gli altri lupi: ${nomeDi(lupi[1]!)}.`)).toBeVisible();
    await schermata(lupi.find((p) => p !== page)!, "online-notte-lupi", { maschera: [".accordion", ".muted", ".chi-sono"] });
    for (const p of lupi) await p.getByRole("button", { name: "Conferma e torna a dormire" }).click();

    // Giorno 1: nessun morto, si vota il primo lupo.
    await expect(page.getByText("Questa notte non è morto nessuno.")).toBeVisible();
    await schermata(dorme, "online-giorno", { maschera: [".accordion", ".chi-sono"] });
    await page.getByRole("button", { name: "Al primo turno di voto" }).click();
    await expect(dorme.getByRole("heading", { name: "Primo turno" })).toBeVisible();
    await schermata(dorme, "online-voto", { maschera: [".accordion", ".giocatori", ".chi-sono"] });

    const giorno = async (bersaglio: Page) => {
      await votaTutti(pagine, nomeDi(bersaglio));
      await expect(page.getByRole("heading", { name: "Gli indiziati" })).toBeVisible();
      await page.getByRole("button", { name: "Al secondo turno di voto" }).click();
      await expect(page.getByRole("heading", { name: "Secondo turno" })).toBeVisible();
      await votaTutti(pagine, nomeDi(bersaglio));
      await expect(page.getByRole("heading", { name: `${nomeDi(bersaglio)} è eliminato` })).toBeVisible();
    };
    await giorno(lupi[0]!);
    await page.getByRole("button", { name: "Scende la notte" }).click();

    // Notte 2: i lupi scelgono la stessa vittima (un contadino), poi si lincia il secondo lupo.
    const vittima = pagine.find((p) => ruoli.get(p) === "Contadino" && p !== dorme)!;
    await giocaNotte(page, pagine, () => nomeDi(vittima));
    await expect(page.getByText(`Questa notte è morto ${nomeDi(vittima)}.`)).toBeVisible();
    await page.getByRole("button", { name: "Al primo turno di voto" }).click();
    await giorno(lupi[1]!);
    await page.getByRole("button", { name: "Vedi il risultato" }).click();

    await expect(page.getByRole("heading", { name: "Vince il villaggio!" })).toBeVisible();
    for (const p of pagine) await expect(p.getByText(`${nomeDi(lupi[0]!)}: Lupo`)).toBeVisible();
    // Chi vince e i ruoli cambiano a ogni giro (il seme lo sceglie il server): qui si guardano solo i controlli di consegna.
    await controllaMobile(dorme);
  } finally {
    for (const c of contesti) await c.close();
  }
});
