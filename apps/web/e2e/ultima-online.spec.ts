import { expect, test, type Browser, type Page } from "@playwright/test";
import { fissaCaso, schermata, controllaMobile, betaLetto } from "./aiuti";

test.beforeEach(({ page }) => fissaCaso(page));

const telefono = { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true };

/** Tre telefoni nella stessa stanza «Anna / Bruno / Carla», tutti seduti. L'organizzatore è Anna. */
async function stanza(browser: Browser, config: { punti?: number } = {}) {
  const contesti = await Promise.all([1, 2, 3].map(() => browser.newContext(telefono)));
  await Promise.all(contesti.map(betaLetto));
  const [host, bruno, carla] = await Promise.all(contesti.map((c) => c.newPage()));
  await host!.goto("/ultima");
  await host!.getByRole("button", { name: /Ognuno col suo telefono/ }).click();
  await host!.getByLabel("Nome del giocatore 1").fill("Anna");
  await host!.getByLabel("Nome del giocatore 2").fill("Bruno");
  await host!.getByRole("button", { name: "Aggiungi un giocatore" }).click();
  await host!.getByLabel("Nome del giocatore 3").fill("Carla");
  if (config.punti) {
    await host!.getByRole("radio", { name: /Partita a punti/ }).check();
    await host!.getByLabel("Punti per vincere").fill(String(config.punti));
  }
  await host!.getByRole("button", { name: "Crea la partita" }).click();
  await host!.getByRole("button", { name: "Anna", exact: true }).click();
  await expect(host!).toHaveURL(/\/ultima\/[A-Z0-9]{5}$/);
  const codice = host!.url().split("/").pop()!;
  for (const [p, nome] of [[bruno!, "Bruno"], [carla!, "Carla"]] as const) {
    await p.goto(`/ultima/${codice}`);
    await p.getByRole("button", { name: nome, exact: true }).click();
  }
  return { host: host!, bruno: bruno!, carla: carla!, contesti };
}

/** L'organizzatore fa giocare il bot finché il round (o la partita) finisce. */
async function giocaConBot(host: Page, finale: RegExp) {
  // «Simula mossa col bot» sta nel menu «⋯»: si apre una volta e il foglio resta aperto mentre i bot giocano.
  const bot = host.getByRole("dialog").getByRole("button", { name: /^Simula mossa col bot/ });
  for (let i = 0; i < 800; i++) {
    if (await host.getByText(finale).first().isVisible()) return;
    if (!(await host.getByRole("dialog").isVisible()) && (await host.getByRole("button", { name: "Menu della partita" }).isVisible()))
      await host.getByRole("button", { name: "Menu della partita" }).click({ timeout: 2000 }).catch(() => {});
    if (await bot.isVisible()) await bot.click({ timeout: 2000 }).catch(() => {});
    else await host.waitForTimeout(50);
  }
  throw new Error("la partita non è finita");
}

test("ultima: creazione e sala d'attesa", async ({ page }) => {
  await page.goto("/ultima");
  await page.getByRole("button", { name: /Ognuno col suo telefono/ }).click();
  await page.getByLabel("Nome del giocatore 1").fill("Anna");
  await page.getByLabel("Nome del giocatore 2").fill("Bruno");
  await expect(page.getByRole("button", { name: "Crea la partita" })).toBeEnabled();
  await schermata(page, "crea");
  await page.getByRole("radio", { name: /Partita a punti/ }).check();
  await expect(page.getByLabel("Punti per vincere")).toHaveValue("500");
  await controllaMobile(page);
});

test("ultima: tre telefoni, mano segreta, bot e round finito", async ({ browser }) => {
  const { host, bruno, carla, contesti } = await stanza(browser);
  try {
    await expect(host.getByRole("button", { name: "Inizia la partita" })).toBeEnabled();
    await expect(bruno.getByText("L'organizzatore avvierà la partita.")).toBeVisible();
    await host.getByRole("button", { name: "Inizia la partita" }).click();

    // Ognuno vede solo la propria mano: 7 carte (9 se la prima carta è un +2 per Anna).
    for (const [p, n] of [[host, "Anna"], [bruno, "Bruno"], [carla, "Carla"]] as const) {
      const mano = p.getByRole("group", { name: "La tua mano" }).locator(".ul-carta");
      await expect(mano.first()).toBeVisible();
      const quante = await mano.count();
      expect([7, 9]).toContain(quante);
      // «Sei Anna» sta nel pannello della stanza, che in partita è nel menu «⋯».
      await p.getByRole("button", { name: "Menu della partita" }).click();
      await expect(p.getByRole("dialog").getByText(n, { exact: false }).first()).toBeVisible();
      await p.keyboard.press("Escape");
    }
    // Il pulsante del bot lo vede solo l'organizzatore, nel menu «⋯».
    await host.getByRole("button", { name: "Menu della partita" }).click();
    await expect(host.getByRole("dialog").getByRole("button", { name: /^Simula mossa col bot/ })).toBeVisible();
    await host.keyboard.press("Escape");
    for (const altro of [bruno, carla]) {
      await altro.getByRole("button", { name: "Menu della partita" }).click();
      await expect(altro.getByRole("dialog").getByRole("button", { name: /Simula mossa col bot/ })).toHaveCount(0);
      await altro.keyboard.press("Escape");
    }
    await controllaMobile(bruno);

    await giocaConBot(host, /Partita finita/);
    await expect(host.getByText(/ha vinto!|Hai vinto!/).first()).toBeVisible();
    await expect(bruno.getByText(/ha vinto!|Hai vinto!/).first()).toBeVisible();
    await expect(host.getByRole("button", { name: "Ricomincia" })).toBeVisible();
    await expect(bruno.getByRole("button", { name: "Ricomincia" })).toHaveCount(0);
    await controllaMobile(host);

    await host.getByRole("button", { name: "Ricomincia" }).click();
    await expect(host.getByText("Round 1")).toBeVisible();
  } finally {
    await Promise.all(contesti.map((c) => c.close()));
  }
});

test("ultima: partita a punti, prossimo round e chiusura", async ({ browser }) => {
  const { host, bruno, contesti } = await stanza(browser, { punti: 2000 });
  try {
    await host.getByRole("button", { name: "Inizia la partita" }).click();
    await giocaConBot(host, /Round finito/);
    await expect(host.getByRole("button", { name: "Prossimo round" })).toBeVisible();
    await expect(bruno.getByText("L'organizzatore avvierà il prossimo round.")).toBeVisible();
    await host.getByRole("button", { name: "Prossimo round" }).click();
    await expect(host.getByText(/^Round 2/)).toBeVisible();

    // «Chiudi la partita» sta nel menu «⋯» durante il round.
    if (!(await host.getByRole("dialog").isVisible())) await host.getByRole("button", { name: "Menu della partita" }).click();
    await host.getByRole("dialog").getByRole("button", { name: "Chiudi la partita" }).click();
    await host.getByRole("button", { name: "Sì, chiudi" }).click();
    await expect(bruno.getByText("Partita chiusa")).toBeVisible();
  } finally {
    await Promise.all(contesti.map((c) => c.close()));
  }
});

test("ultima online: le varianti scelte alla creazione si vedono in sala e sul tavolo", async ({ browser }) => {
  test.setTimeout(120_000);
  const contesti = await Promise.all([1, 2].map(() => browser.newContext(telefono)));
  await Promise.all(contesti.map(betaLetto));
  const [host, bruno] = await Promise.all(contesti.map((c) => c.newPage()));
  await fissaCaso(host!);
  await fissaCaso(bruno!);
  await host!.goto("/ultima");
  await host!.getByRole("button", { name: /Ognuno col suo telefono/ }).click();
  await host!.getByLabel("Nome del giocatore 1").fill("Anna");
  await host!.getByLabel("Nome del giocatore 2").fill("Bruno");
  const gruppo = host!.getByRole("group", { name: "Varianti" });
  await expect(gruppo.getByRole("checkbox")).toHaveCount(4);
  await gruppo.getByRole("checkbox", { name: /Somma dei \+2/ }).check();
  await gruppo.getByRole("checkbox", { name: /Taglio/ }).check();
  await schermata(host!, "crea-varianti");
  await host!.getByRole("button", { name: "Crea la partita" }).click();
  await host!.getByRole("button", { name: "Anna", exact: true }).click();
  await expect(host!.getByText("Varianti: Somma dei +2, Taglio")).toBeVisible();
  const codice = host!.url().split("/").pop()!;
  await bruno!.goto(`/ultima/${codice}`);
  await expect(bruno!.getByText("Varianti: Somma dei +2, Taglio")).toBeVisible();
  await bruno!.getByRole("button", { name: "Bruno", exact: true }).click();
  await host!.getByRole("button", { name: "Inizia la partita" }).click();
  await expect(host!.getByText(/^Varianti: /)).toBeVisible();
  await expect(bruno!.getByRole("group", { name: "La tua mano" })).toBeVisible();
  for (const c of contesti) await c.close();
});
