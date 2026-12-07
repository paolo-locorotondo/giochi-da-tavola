/**
 * Misura ripetibile per il piano «carte a schermo intero» (docs/piano-carte-schermo-intero.md, passo 1).
 * Strumento di sviluppo: NON fa parte della suite e della build.
 *
 * Avvia una partita contro i bot (Scopa a 2, Ultima! a 6, Burraco a 4) e il caso «tanti tris» della pagina di prova,
 * poi stampa per ogni viewport l'altezza della pagina, l'eccedenza sullo schermo e l'altezza dei blocchi principali.
 *
 * Uso (dalla cartella apps/web, con il server di sviluppo acceso):
 *   pnpm exec vite --port 5399 --strictPort
 *   node scripts/misura-schermo-intero.mjs [--porta 5399] [--tema dark|light] [--solo scopa,ultima,burraco,tanti]
 */
import { chromium } from "@playwright/test";

const arg = (nome, base) => {
  const i = process.argv.indexOf(`--${nome}`);
  return i > 0 ? process.argv[i + 1] : base;
};
const PORTA = arg("porta", "5399");
const TEMA = arg("tema", "dark");
const SOLO = arg("solo", "scopa,ultima,burraco,tanti").split(",");
const BASE = `http://localhost:${PORTA}`;

const VIEWPORT = [
  { w: 375, h: 667 },
  { w: 375, h: 812 },
  { w: 768, h: 1024 },
  { w: 1280, h: 800 },
];

/** Blocchi da misurare (primo elemento visibile per selettore). */
const BLOCCHI = {
  "pagina (.app)": ".app",
  "testata": ".barra-gioco",
  "tavolo": ".cg-tavolo",
  "mano": ".cg-mano",
  "registro": ".cg-registro, details",
};

function inizializza(page) {
  return page.addInitScript(
    ([tema]) => {
      try {
        localStorage.setItem("gdt-tema", tema);
        sessionStorage.setItem("gdt-beta-letto", JSON.stringify(["scopa", "burraco", "ultima"]));
      } catch {
        /* niente storage */
      }
      let x = 12345;
      Math.random = () => {
        x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
        return x / 2 ** 32;
      };
    },
    [TEMA],
  );
}

async function avviaContro(page, gioco, preparazione) {
  await page.goto(`${BASE}/${gioco}`);
  await page.getByRole("button", { name: /Contro i bot/ }).click();
  await page.getByLabel("Il tuo nome").fill("Anna");
  await preparazione?.(page);
  await page.getByRole("button", { name: "Inizia la partita" }).click();
  await page.locator(".cg-mano").first().waitFor();
}

const SCENARI = {
  scopa: { titolo: "Scopa a 2", avvia: (p) => avviaContro(p, "scopa", (q) => q.getByRole("radio", { name: /Veloce/ }).check()) },
  ultima: {
    titolo: "Ultima! a 6",
    avvia: (p) =>
      avviaContro(p, "ultima", async (q) => {
        for (let i = 1; i < 5; i++) await q.getByRole("button", { name: "Aggiungi un bot" }).click();
        await q.getByRole("radio", { name: /Veloce/ }).check();
      }),
  },
  burraco: {
    titolo: "Burraco a 4",
    avvia: (p) =>
      avviaContro(p, "burraco", async (q) => {
        await q.getByRole("radio", { name: /In 4, a coppie/ }).check();
        await q.getByRole("radio", { name: /Veloce/ }).check();
      }),
  },
  tanti: {
    titolo: "Burraco a 4, «tanti tris» (pagina di prova)",
    avvia: async (p) => {
      await p.goto(`${BASE}/prova-carte.html?tema=${TEMA}`);
      await p.getByRole("button", { name: /Tanti tris/ }).click();
      await p.locator(".cg-tavolo").first().waitFor();
    },
  },
};

async function misura(page) {
  return page.evaluate((blocchi) => {
    const doc = document.documentElement;
    const altezze = {};
    for (const [nome, sel] of Object.entries(blocchi)) {
      const el = [...document.querySelectorAll(sel)].find((e) => e.offsetParent !== null || getComputedStyle(e).position === "fixed");
      altezze[nome] = el ? Math.round(el.getBoundingClientRect().height) : null;
    }
    return {
      pagina: Math.max(doc.scrollHeight, document.body.scrollHeight),
      schermo: window.innerHeight,
      orizzontale: doc.scrollWidth > window.innerWidth,
      altezze,
    };
  }, BLOCCHI);
}

const browser = await chromium.launch();
const righe = [];
try {
  for (const chiave of SOLO) {
    const scenario = SCENARI[chiave];
    if (!scenario) {
      console.error(`Scenario sconosciuto: ${chiave}`);
      continue;
    }
    for (const v of VIEWPORT) {
      const contesto = await browser.newContext({
        viewport: { width: v.w, height: v.h },
        deviceScaleFactor: 1,
        hasTouch: v.w < 700,
        isMobile: v.w < 700,
        locale: "it-IT",
        colorScheme: TEMA,
        serviceWorkers: "block",
      });
      const page = await contesto.newPage();
      await inizializza(page);
      try {
        await scenario.avvia(page);
        await page.waitForTimeout(400);
        const m = await misura(page);
        righe.push({ scenario: scenario.titolo, viewport: `${v.w}x${v.h}`, ...m });
      } catch (e) {
        righe.push({ scenario: scenario.titolo, viewport: `${v.w}x${v.h}`, errore: String(e.message).split("\n")[0] });
      }
      await contesto.close();
    }
  }
} finally {
  await browser.close();
}

console.log(`\nTema: ${TEMA} · server: ${BASE}\n`);
for (const r of righe) {
  if (r.errore) {
    console.log(`${r.scenario} @ ${r.viewport}: ERRORE ${r.errore}`);
    continue;
  }
  const ecc = r.pagina - r.schermo;
  const stato = ecc <= 0 ? "ok, sta" : `scorre di ${ecc}px`;
  const blocchi = Object.entries(r.altezze)
    .map(([k, val]) => `${k} ${val ?? "-"}`)
    .join(" · ");
  console.log(`${r.scenario} @ ${r.viewport}: pagina ${r.pagina} / schermo ${r.schermo} → ${stato}${r.orizzontale ? " · SCORRE IN ORIZZONTALE" : ""}\n    ${blocchi}`);
}
