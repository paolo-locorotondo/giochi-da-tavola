import { expect, test } from "@playwright/test";
import { fissaCaso } from "./aiuti";

// Schermo largo (1280x800): progetti largo-scuro e largo-chiaro. Pochi screenshot, uno per tipo di schermata.
// Gli snapshot li genera chi prova il branch: pnpm --filter @gdt/web exec playwright test --project=largo-scuro --project=largo-chiaro --update-snapshots

test.beforeEach(({ page }) => fissaCaso(page));

/** Nessuno scorrimento orizzontale a questa larghezza. */
async function senzaScorrimentoOrizzontale(page: import("@playwright/test").Page) {
  const l = await page.evaluate(() => ({ contenuto: document.documentElement.scrollWidth, finestra: window.innerWidth }));
  expect(l.contenuto, "scorrimento orizzontale").toBeLessThanOrEqual(l.finestra);
}

test("largo: la lista dei giochi ha tre colonne", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("a.gioco")).toHaveCount(9);
  const sinistre = await page.locator("a.gioco").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size);
  expect(sinistre).toBe(3);
  await senzaScorrimentoOrizzontale(page);
  await expect(page).toHaveScreenshot("home.png", { fullPage: true });
});

test("largo: un form resta a larghezza di lettura, al centro", async ({ page }) => {
  await page.goto("/scopa");
  await page.getByRole("button", { name: /Contro i bot/ }).click();
  const larghezza = await page.getByLabel("Il tuo nome").evaluate((e) => e.getBoundingClientRect().width);
  expect(larghezza).toBeLessThanOrEqual(512);
  await senzaScorrimentoOrizzontale(page);
  await expect(page).toHaveScreenshot("form.png", { fullPage: true });
});

test("largo: un tavolo di carte usa tutta la larghezza", async ({ page }) => {
  await page.goto("/burraco");
  await page.getByRole("button", { name: /Contro i bot/ }).click();
  await page.getByLabel("Il tuo nome").fill("Anna");
  await page.getByRole("button", { name: "Inizia la partita" }).click();
  await expect(page.getByText(/La tua mano.*: 11 carte/)).toBeVisible();
  await senzaScorrimentoOrizzontale(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page).toHaveScreenshot("tavolo-burraco.png", { fullPage: true, maxDiffPixelRatio: 0.02 });
});
