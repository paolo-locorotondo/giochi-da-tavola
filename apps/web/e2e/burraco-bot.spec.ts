import { expect, test, type Page } from "@playwright/test";
import { fissaCaso, schermata, controllaMobile } from "./aiuti";

test.beforeEach(({ page }) => fissaCaso(page));

async function apri(page: Page) {
  await page.goto("/burraco");
  await page.getByRole("button", { name: /Contro i bot/ }).click();
  await page.getByLabel("Il tuo nome").fill("Anna");
}

test("burraco contro i bot: creazione con giocatori, livello, punti e scarti", async ({ page }) => {
  await apri(page);
  await expect(page.getByRole("radio", { name: /In 2/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /Medio/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /2005 punti/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /Sempre liberi/ })).toBeChecked();
  await schermata(page, "bot-crea");
  await expect(page.getByRole("radio", { name: /In 4, a coppie/ })).toBeVisible();
});

test("burraco contro i bot: una mano a 4 si gioca fino in fondo, anche offline", async ({ page, context }) => {
  test.setTimeout(360_000);
  await apri(page);
  await page.getByRole("radio", { name: /In 4, a coppie/ }).check();
  await page.getByRole("radio", { name: /Facile/ }).check();
  await page.getByRole("radio", { name: /Veloce/ }).check();
  await page.getByRole("radio", { name: /Una sola mano/ }).check();
  // Dopo il caricamento non serve più la rete: i bot giocano sul telefono.
  await context.setOffline(true);
  await page.getByRole("button", { name: "Inizia la partita" }).click();
  await expect(page.getByText(/^11 carte in mano/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Simula mossa col bot/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Sollecita/ })).toHaveCount(0);
  await controllaMobile(page);

  // Io: pesco, scarto la prima carta. I bot (anche il mio compagno) fanno il resto.
  // Lo stato si legge con una sola page.evaluate per giro, che non aspetta niente: isEnabled e
  // getAttribute di Playwright invece aspettano che l'elemento esista (senza actionTimeout per sempre),
  // e la pila del mazzo esiste solo quando tocca a me pescare. Ogni azione ha un timeout esplicito.
  const pila = /^Mazzo, \d+ carte?: tocca per pescare/;
  const inizio = Date.now();
  while (Date.now() - inizio < 240_000) {
    const stato = await page.evaluate((sorgente) => {
      const re = new RegExp(sorgente);
      const bottoni = [...document.querySelectorAll("button")];
      if ([...document.querySelectorAll("h1, h2, h3")].some((h) => h.textContent?.trim() === "Partita finita")) return "fine";
      if (bottoni.some((b) => b.textContent?.trim() === "Pesca dal mazzo")) return "conferma";
      if (bottoni.some((b) => re.test(b.getAttribute("aria-label") ?? "") && !b.disabled)) return "pesca";
      // «Tocca a te: cala…» lo dice il titolo della mano (sul telefono nella forma breve, intera per i lettori di schermo).
      if ([...document.querySelectorAll(".cg-mano-titolo")].some((h) => /^Tocca a te: (cala|scarta)/.test(h.getAttribute("aria-label") ?? h.textContent ?? ""))) return "gioca";
      return "attesa";
    }, pila.source);
    if (stato === "fine") break;
    if (stato === "attesa") await page.waitForTimeout(150);
    else if (stato === "pesca") await page.getByRole("button", { name: pila }).click({ timeout: 1500 }).catch(() => {});
    else if (stato === "conferma") await page.getByRole("button", { name: "Pesca dal mazzo" }).click({ timeout: 1500 }).catch(() => {});
    else {
      const prima = page.locator(".cg-ventaglio button").first();
      if ((await prima.getAttribute("aria-pressed", { timeout: 1000 }).catch(() => null)) === "false") await prima.click({ position: { x: 16, y: 24 }, timeout: 1500 }).catch(() => {});
      await page.getByRole("button", { name: /^Scarta |^Chiudi la mano/ }).click({ timeout: 1500 }).catch(() => {});
      await page.getByRole("button", { name: "Sì, chiudi" }).click({ timeout: 300 }).catch(() => {});
    }
  }
  await expect(page.getByRole("heading", { name: "Partita finita" })).toBeVisible();
  await expect(page.getByRole("table", { name: /Punti della mano/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ricomincia" })).toBeVisible();
  await controllaMobile(page);
  await page.getByRole("button", { name: "Esci dalla partita" }).click();
  await page.getByRole("button", { name: "Sì, esci" }).click();
  await expect(page.getByRole("button", { name: "Inizia la partita" })).toBeVisible();
});

test("burraco: «Come giocate?» ha le due modalità", async ({ page }) => {
  await page.goto("/burraco");
  await expect(page.getByRole("button", { name: /Contro i bot/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Ognuno col suo telefono/ })).toBeVisible();
  await controllaMobile(page);
});

test("burraco contro i bot: il tavolo a 4 con mazzo, scarti e combinazioni", async ({ page }) => {
  await apri(page);
  await page.getByRole("radio", { name: /In 4, a coppie/ }).check();
  await page.getByRole("radio", { name: /Facile/ }).check();
  await page.getByRole("button", { name: "Inizia la partita" }).click();
  await expect(page.getByRole("region", { name: /^Tavolo con 3/ })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await schermata(page, "bot-tavolo");
  await controllaMobile(page);
});
