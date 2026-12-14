import { expect, test, type Page } from "@playwright/test";
import { fissaCaso, schermata } from "./aiuti";

test.beforeEach(({ page }) => fissaCaso(page));

/** Porta uno dei selettori − / + al valore voluto, un tocco alla volta. */
async function imposta(page: Page, etichetta: string, da: number, a: number, passo: number) {
  const gruppo = page.getByRole("group", { name: etichetta });
  const tasto = gruppo.getByRole("button", { name: a > da ? /^Più/ : /^Meno/ });
  for (let n = Math.abs(a - da) / passo; n > 0; n--) await tasto.click();
  await expect(gruppo.locator("output")).toHaveText(String(a));
}

async function avvia(page: Page, turni = 3, secondi = 30) {
  await page.goto("/tabu");
  await page.getByLabel("Prima squadra").fill("Rossi");
  await page.getByLabel("Seconda squadra").fill("Blu");
  await imposta(page, "Giri completi", 5, turni, 1);
  await imposta(page, "Secondi per turno", 60, secondi, 5);
  await page.getByRole("button", { name: "Inizia" }).click();
}

test("configurazione: valori di partenza e nomi vuoti", async ({ page }) => {
  await page.goto("/tabu");
  await expect(page.getByLabel("Prima squadra")).toHaveValue("Squadra 1");
  await expect(page.getByLabel("Seconda squadra")).toHaveValue("Squadra 2");
  await expect(page.getByRole("group", { name: "Giri completi" }).locator("output")).toHaveText("5");
  await expect(page.getByRole("group", { name: "Secondi per turno" }).locator("output")).toHaveText("60");
  await expect(page.getByText("2 squadre × 5 giri = 10 mani")).toBeVisible();
  await schermata(page, "configurazione");

  // Limiti: i tasti si fermano al minimo e al massimo.
  const turni = page.getByRole("group", { name: "Giri completi" });
  await imposta(page, "Giri completi", 5, 1, 1);
  await expect(turni.getByRole("button", { name: /^Meno/ })).toBeDisabled();
  await imposta(page, "Giri completi", 1, 5, 1);

  await page.getByLabel("Prima squadra").fill("   ");
  await page.getByLabel("Seconda squadra").fill("");
  await page.getByRole("button", { name: "Inizia" }).click();
  await expect(page.getByRole("heading", { name: "Squadra 1" })).toBeVisible();
});

test("tocca alla prima squadra", async ({ page }) => {
  await avvia(page);
  await expect(page.getByRole("heading", { name: "Rossi" })).toBeVisible();
  await schermata(page, "pronti");
});

test("turno: i pulsanti cambiano carta e il tempo scade", async ({ page }) => {
  await page.clock.install();
  await avvia(page, "3", "30");
  await page.getByRole("button", { name: "Via!" }).click();
  await expect(page.getByText("30s")).toBeVisible();
  await expect(page.locator("p.vietata")).toHaveCount(5);
  await schermata(page, "gioco");

  await page.getByRole("button", { name: "Indovinata (+1)" }).click();
  await page.getByRole("button", { name: "Vietata detta (−1)" }).click();
  await page.getByRole("button", { name: "Passa", exact: true }).click();

  await page.clock.fastForward(31_000);
  await expect(page.getByRole("heading", { name: "Tempo scaduto!" })).toBeVisible();
  await expect(page.getByText("1 indovinate, 1 errori")).toBeVisible();
  await schermata(page, "riepilogo");

  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(page.getByRole("heading", { name: "Blu" })).toBeVisible();
  await expect(page.getByText("Rossi 0 – 0 Blu")).toBeVisible();
});

test("partita completa fino alla fine", async ({ page }) => {
  await page.clock.install();
  await avvia(page, "3", "30");
  // 3 turni a testa: Rossi indovina una parola a turno, Blu nessuna.
  for (let i = 0; i < 6; i++) {
    await page.getByRole("button", { name: "Via!" }).click();
    if (i % 2 === 0) await page.getByRole("button", { name: "Indovinata (+1)" }).click();
    await page.clock.fastForward(31_000);
    await page.getByRole("button", { name: "Avanti" }).click();
  }
  await expect(page.getByRole("heading", { name: "Vince Rossi!" })).toBeVisible();
  await expect(page.getByText("Rossi 3 – 0 Blu")).toBeVisible();
  await schermata(page, "fine");

  await page.getByRole("button", { name: "Nuova partita" }).click();
  await expect(page.getByLabel("Prima squadra")).toBeVisible();
});

test("la partita sopravvive al refresh e si può chiudere", async ({ page }) => {
  await avvia(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Rossi" })).toBeVisible();

  await page.getByRole("button", { name: "Chiudi la partita" }).click();
  await page.getByRole("button", { name: "No, continua" }).click();
  await expect(page.getByRole("heading", { name: "Rossi" })).toBeVisible();
  await page.getByRole("button", { name: "Chiudi la partita" }).click();
  await page.getByRole("button", { name: "Sì, chiudi" }).click();
  await expect(page.getByLabel("Prima squadra")).toBeVisible();
});

/** Squadre Blu (4 membri) e Rossi (3), 2 giri = 14 mani; tempo fermo, ogni mano si chiude con «Avanti». */
async function avviaConMembri(page: Page) {
  await page.goto("/tabu");
  await page.getByLabel("Prima squadra").fill("Blu");
  await page.getByLabel("Seconda squadra").fill("Rossi");
  await page.getByLabel(/^Membri di Blu/).fill("B1\nB2\nB3\nB4");
  await page.getByLabel(/^Membri di Rossi/).fill("R1\nR2\nR3");
  await imposta(page, "Giri completi", 5, 2, 1);
}

test("membri: 4 contro 3, chi descrive ruota come deciso e il refresh lo mantiene", async ({ page }) => {
  await page.clock.install();
  await avviaConMembri(page);
  await expect(page.getByText("7 giocatori × 2 giri = 14 mani")).toBeVisible();
  await schermata(page, "configurazione-membri");
  await page.getByRole("button", { name: "Inizia" }).click();

  await expect(page.getByRole("heading", { name: "B1 (Blu)" })).toBeVisible();
  await expect(page.getByText("Mano 1 di 14 · giro 1 di 2")).toBeVisible();
  await expect(page.getByText("Dopo: R1 (Rossi)")).toBeVisible();
  await schermata(page, "pronti-membri");

  // Prime mani del giro 1: B1 R1 B2 R2 B3 R3 B4, poi il giro 2 apre con R1.
  const attesi = ["B1 (Blu)", "R1 (Rossi)", "B2 (Blu)", "R2 (Rossi)", "B3 (Blu)", "R3 (Rossi)", "B4 (Blu)", "R1 (Rossi)"];
  for (let i = 0; i < attesi.length; i++) {
    await expect(page.getByRole("heading", { name: attesi[i]! })).toBeVisible();
    if (i === 2) {
      // Refresh a metà partita: chi descrive resta lo stesso.
      await page.reload();
      await expect(page.getByRole("heading", { name: attesi[i]! })).toBeVisible();
      await expect(page.getByText("Mano 3 di 14 · giro 1 di 2")).toBeVisible();
    }
    await page.getByRole("button", { name: "Via!" }).click();
    if (i % 2 === 0) await page.getByRole("button", { name: "Indovinata (+1)" }).click();
    await page.clock.fastForward(61_000);
    if (i === 1) await schermata(page, "riepilogo-membri", { maschera: [".riepilogo-carte"] });
    await page.getByRole("button", { name: "Avanti" }).click();
  }
  await expect(page.getByText("Mano 9 di 14 · giro 2 di 2")).toBeVisible();
});

test("membri: partita finita mostra chi ha descritto ogni mano", async ({ page }) => {
  await page.clock.install();
  await page.goto("/tabu");
  await page.getByLabel("Prima squadra").fill("Blu");
  await page.getByLabel("Seconda squadra").fill("Rossi");
  await page.getByLabel(/^Membri di Blu/).fill("Ada");
  await page.getByLabel(/^Membri di Rossi/).fill("Bea");
  await imposta(page, "Giri completi", 5, 1, 1);
  await expect(page.getByText("2 giocatori × 1 giro = 2 mani")).toBeVisible();
  await page.getByRole("button", { name: "Inizia" }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Via!" }).click();
    if (i === 0) await page.getByRole("button", { name: "Indovinata (+1)" }).click();
    await page.clock.fastForward(61_000);
    await page.getByRole("button", { name: "Avanti" }).click();
  }
  await expect(page.getByRole("heading", { name: "Vince Blu!" })).toBeVisible();
  await expect(page.getByText("Mano 1 · Ada (Blu) (+1)")).toBeVisible();
  await expect(page.getByText("Mano 2 · Bea (Rossi) (+0)")).toBeVisible();
  await schermata(page, "fine-membri", { maschera: [".riepilogo-carte"] });
});

test("membri di una sola squadra: errore chiaro sotto il campo, niente partita", async ({ page }) => {
  await page.goto("/tabu");
  await page.getByLabel(/^Membri di Squadra 1/).fill("Ada\nBea");
  await page.getByRole("button", { name: "Inizia" }).click();
  await expect(page.getByRole("alert")).toContainText("Mancano i membri di Squadra 2");
  await expect(page.getByLabel("Prima squadra")).toBeVisible();
  await schermata(page, "errore-membri");

  // Un doppione (anche tra le squadre, senza badare alle maiuscole) è un errore.
  await page.getByLabel(/^Membri di Squadra 2/).fill("ADA");
  await expect(page.getByRole("alert")).toContainText("«ADA» c'è due volte");

  // Corretto l'errore si parte.
  await page.getByLabel(/^Membri di Squadra 2/).fill("Carlo");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Inizia" }).click();
  await expect(page.getByRole("heading", { name: "Ada (Squadra 1)" })).toBeVisible();
});

test("un salvataggio del formato vecchio si riprende dopo l'aggiornamento", async ({ page }) => {
  await page.goto("/tabu");
  await page.getByRole("button", { name: "Inizia" }).click();
  await page.evaluate(() => {
    // Riporta il salvataggio al formato 1: turni per squadra, niente membri, niente versione.
    const s = JSON.parse(localStorage.getItem("gdt-tabu-partita")!);
    const { membri: _m, giri, ...resto } = s.partita;
    void _m;
    localStorage.setItem("gdt-tabu-partita", JSON.stringify({ ...s, versione: undefined, partita: { ...resto, turniPerSquadra: giri } }));
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Squadra 1" })).toBeVisible();
  await expect(page.getByText("Mano 1 di 10 · giro 1 di 5")).toBeVisible();
});

test("membri: alla partita successiva i campi sono già compilati", async ({ page }) => {
  await page.clock.install();
  await page.goto("/tabu");
  await page.getByLabel(/^Membri di Squadra 1/).fill("Ada\nBea");
  await page.getByLabel(/^Membri di Squadra 2/).fill("Carlo");
  await page.getByRole("button", { name: "Inizia" }).click();
  await expect(page.getByRole("heading", { name: "Ada (Squadra 1)" })).toBeVisible();
  // Si esce dalla partita (anche con refresh) e si riapre il form: i nomi ci sono ancora.
  await page.evaluate(() => localStorage.removeItem("gdt-tabu-partita"));
  await page.goto("/tabu");
  await expect(page.getByLabel(/^Membri di Squadra 1/)).toHaveValue("Ada\nBea");
  await expect(page.getByLabel(/^Membri di Squadra 2/)).toHaveValue("Carlo");
});
