import { expect, test, type Browser, type Page } from "@playwright/test";
import { fissaCaso, schermata, betaLetto } from "./aiuti";

// Le stanze veloci aperte sono condivise dal server: questi test girano uno alla volta
// (progetto «coda-*», vedi playwright.config.ts).
test.describe.configure({ mode: "serial" });
test.beforeEach(({ page }) => fissaCaso(page));

const telefono = { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true };
const MASCHERE = ["[role=timer]", ".sv-riepilogo"];

async function telefoni(browser: Browser, n: number) {
  const contesti = await Promise.all(Array.from({ length: n }, () => browser.newContext(telefono)));
  await Promise.all(contesti.map(betaLetto));
  const pagine = await Promise.all(contesti.map((c) => c.newPage()));
  return { pagine, chiudi: () => Promise.all(contesti.map((c) => c.close())) };
}

async function allaPartitaVeloce(p: Page, nome: string) {
  await p.goto("/impostore");
  await p.getByRole("button", { name: /Ognuno col suo telefono/ }).click();
  await p.getByRole("button", { name: "Partita veloce" }).click();
  await p.getByLabel("Il tuo nome").fill(nome);
}

/** Chiude la stanza d'attesa: le stanze aperte sono condivise dal server e non devono restare ai test dopo. */
async function chiudiSala(p: Page) {
  await p.getByRole("button", { name: "Chiudi la stanza" }).click();
  await p.getByRole("button", { name: "Sì, chiudi" }).click();
  await expect(p.getByRole("heading", { name: "Sala d'attesa" })).toHaveCount(0);
}

/** Con 8 valori di posti c'è il selettore con più/meno, che parte da 3. */
async function scegliPosti(p: Page, n: number) {
  for (let i = 3; i < n; i++) await p.getByRole("button", { name: "Un giocatore in più" }).click();
  await expect(p.getByText(`${n} giocatori`)).toBeVisible();
}

test("impostore veloce: Anna apre, Bruno e Carla entrano, Anna apre con 3 su 5 e ognuno vede la sua carta", async ({ browser }) => {
  const { pagine, chiudi } = await telefoni(browser, 3);
  const [anna, bruno, carla] = pagine as [Page, Page, Page];
  try {
    await allaPartitaVeloce(anna, "Anna");
    // Nessuna stanza aperta: impostazioni per aprirne una.
    await expect(anna.getByRole("button", { name: "Apri una partita veloce" })).toBeVisible();
    await schermata(anna, "veloce-apertura");
    await scegliPosti(anna, 5);
    await anna.getByRole("radio", { name: "1 min" }).check();
    await anna.getByRole("button", { name: "Apri una partita veloce" }).click();
    await expect(anna.getByRole("heading", { name: "Sala d'attesa" })).toBeVisible();
    await expect(anna.getByText("Aspetto altri 4 giocatori")).toBeVisible();
    await expect(anna).toHaveURL(/\/impostore\/[A-Z0-9]{5}$/);

    // Bruno vede l'anteprima della stanza di Anna ed entra.
    await allaPartitaVeloce(bruno, "Bruno");
    await expect(bruno.getByRole("heading", { name: "Stanza di Anna" })).toBeVisible();
    await expect(bruno.getByText("1 posto su 5")).toBeVisible();
    await schermata(bruno, "veloce-anteprima", { maschera: [...MASCHERE, ".sv-scheda p"] });
    await bruno.getByRole("button", { name: "Entra nella stanza" }).click();
    await expect(bruno.getByRole("heading", { name: "Sala d'attesa" })).toBeVisible();

    await allaPartitaVeloce(carla, "Carla");
    await carla.getByRole("button", { name: "Entra nella stanza" }).click();
    await expect(anna.getByText("Aspetto altri 2 giocatori")).toBeVisible();
    await schermata(anna, "veloce-sala-organizzatore", { maschera: MASCHERE });
    await schermata(bruno, "veloce-sala-ospite", { maschera: MASCHERE });

    // L'organizzatore apre prima che la stanza sia piena: con 3 giocatori c'è 1 impostore.
    await anna.getByRole("button", { name: "Apri adesso con 3 giocatori" }).click();
    for (const p of pagine) await expect(p.getByRole("button", { name: "Scopri", exact: true })).toBeVisible();
    for (const p of pagine) await p.getByRole("button", { name: "Scopri", exact: true }).click();
    const imp = await Promise.all(pagine.map((p) => p.getByText("Sei l'impostore", { exact: true }).count()));
    expect(imp.reduce((a, b) => a + b, 0)).toBe(1);
  } finally {
    await chiudi();
  }
});

test("impostore veloce: la partita parte da sola quando la stanza è piena", async ({ browser }) => {
  const { pagine, chiudi } = await telefoni(browser, 3);
  const [anna, bruno, carla] = pagine as [Page, Page, Page];
  try {
    await allaPartitaVeloce(anna, "Anna");
    await anna.getByRole("button", { name: "Apri una partita veloce" }).click();
    await expect(anna.getByText("Aspetto altri 2 giocatori")).toBeVisible();
    for (const [p, nome] of [[bruno, "Bruno"], [carla, "Carla"]] as const) {
      await allaPartitaVeloce(p, nome);
      await p.getByRole("button", { name: "Entra nella stanza" }).click();
    }
    for (const p of pagine) await expect(p.getByRole("button", { name: "Scopri", exact: true })).toBeVisible();
  } finally {
    await chiudi();
  }
});

test("impostore veloce: chi esce libera il posto subito e «Apri adesso» non c'è sotto i 3", async ({ browser }) => {
  const { pagine, chiudi } = await telefoni(browser, 2);
  const [anna, pippo] = pagine as [Page, Page];
  try {
    await allaPartitaVeloce(anna, "Anna");
    await scegliPosti(anna, 5);
    await anna.getByRole("button", { name: "Apri una partita veloce" }).click();
    await expect(anna.getByText("Aspetto altri 4 giocatori")).toBeVisible();
    await expect(anna.getByRole("button", { name: /Apri adesso con/ })).toHaveCount(0);

    await allaPartitaVeloce(pippo, "Pippo");
    await pippo.getByRole("button", { name: "Entra nella stanza" }).click();
    await expect(anna.getByText("Aspetto altri 3 giocatori")).toBeVisible();
    // Con 2 su 5 l'avvio anticipato è ancora spento (minimo 3).
    await expect(anna.getByRole("button", { name: /Apri adesso con/ })).toHaveCount(0);

    // Freccia «indietro» dell'app: Pippo lascia il gioco e il posto si libera subito.
    await pippo.getByRole("link", { name: "Indietro" }).click();
    await expect(anna.getByText("Aspetto altri 4 giocatori")).toBeVisible({ timeout: 5000 });
    await chiudiSala(anna);
  } finally {
    await chiudi();
  }
});
