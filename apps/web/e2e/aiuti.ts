import { expect, type BrowserContext, type Page } from "@playwright/test";

/**
 * Il tema di base dell'app è scuro (non segue più il telefono): nei test il tema lo decide il progetto Playwright
 * (`colorScheme` scuro o chiaro), quindi lo si salva come scelta dell'utente prima che la pagina parta.
 */
function temaDelProgetto() {
  try {
    if (!localStorage.getItem("gdt-tema")) localStorage.setItem("gdt-tema", matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  } catch {
    /* niente storage: resta lo scuro di base */
  }
}

/** Nei telefoni extra (browser.newContext) l'avviso dei giochi in beta non deve coprire la schermata. */
export async function betaLetto(contesto: BrowserContext) {
  await contesto.addInitScript(temaDelProgetto);
  await contesto.addInitScript(() => sessionStorage.setItem("gdt-beta-letto", JSON.stringify(["scopa", "burraco", "ultima"])));
}

/** Rende deterministico Math.random: i semi delle partite (e quindi parole, ruoli, ordine) non cambiano tra le esecuzioni. */
export async function fissaCaso(page: Page, { avvisoBeta = false } = {}) {
  await page.addInitScript(temaDelProgetto);
  await page.addInitScript((mostraBeta) => {
    // L'avviso dei giochi in beta copre la schermata: di base si finge già letto.
    if (mostraBeta) sessionStorage.removeItem("gdt-beta-letto");
    else if (!sessionStorage.getItem("gdt-beta-letto")) sessionStorage.setItem("gdt-beta-letto", JSON.stringify(["scopa", "burraco", "ultima"]));
    let x = 12345;
    Math.random = () => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return x / 2 ** 32;
    };
  }, avvisoBeta);
}

/** Vale per ogni schermata: niente scorrimento orizzontale e bersagli toccabili di almeno 44 px d'altezza. */
export async function controllaMobile(page: Page) {
  const larghezze = await page.evaluate(() => ({
    contenuto: document.documentElement.scrollWidth,
    finestra: window.innerWidth,
  }));
  expect(larghezze.contenuto, "scorrimento orizzontale").toBeLessThanOrEqual(larghezze.finestra);

  const piccoli = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button:not(.piccolo), select")]
      .filter((e) => e.offsetParent !== null)
      .map((e) => ({ h: e.getBoundingClientRect().height, t: (e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30) }))
      .filter(({ h }) => h < 44)
      .map(({ t }) => t),
  );
  expect(piccoli, "bersagli sotto i 44 px").toEqual([]);
}

/** Controlli di consegna + confronto con lo screenshot di riferimento (uno per tema: vedi i progetti in playwright.config.ts). */
export async function schermata(page: Page, nome: string, opzioni: { maschera?: string[] } = {}) {
  await controllaMobile(page);
  await expect(page).toHaveScreenshot(`${nome}.png`, {
    fullPage: true,
    mask: (opzioni.maschera ?? []).map((s) => page.locator(s)),
  });
}

