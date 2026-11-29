/**
 * Controllo a mano degli aggiornamenti (pulsante «Verifica aggiornamenti» nelle impostazioni). Funziona anche quando la
 * versione nuova è già scaricata ma resta in attesa (`registerType: "prompt"`): la attiva e ricarica la pagina.
 * Tocca solo i file dell'app (service worker e cache): impostazioni, lingua, tema e partite salvate restano.
 */

export type EsitoControllo =
  /** C'è una versione nuova: la pagina si sta ricaricando con quella. */
  | "aggiorno"
  /** Il server ha la stessa versione che sto usando. */
  | "aggiornato"
  /** Niente service worker (sviluppo, http senza https, browser vecchio): non c'è nulla da aggiornare qui. */
  | "nonDisponibile"
  /** Rete assente o server non raggiungibile. */
  | "offline";

/** Aspetta che il worker in installazione finisca (installed o redundant), al massimo `ms`. */
function finisceInstallazione(w: ServiceWorker, ms: number): Promise<void> {
  return new Promise((fatto) => {
    if (w.state !== "installing") return fatto();
    const timer = setTimeout(fatto, ms);
    w.addEventListener("statechange", () => {
      if (w.state !== "installing") {
        clearTimeout(timer);
        fatto();
      }
    });
  });
}

/** Attiva il worker in attesa e ricarica quando prende il controllo (o comunque dopo qualche secondo). */
function attivaERicarica(attesa: ServiceWorker): void {
  let ricaricata = false;
  const ricarica = () => {
    if (ricaricata) return;
    ricaricata = true;
    window.location.reload();
  };
  navigator.serviceWorker.addEventListener("controllerchange", ricarica);
  // Il worker generato da vite-plugin-pwa si attiva con questo messaggio (skipWaiting).
  attesa.postMessage({ type: "SKIP_WAITING" });
  setTimeout(ricarica, 4000);
}

/**
 * «Aggiorna» dell'avviso: attiva la versione in attesa e ricarica. Non si affida all'evento di Workbox (che non arriva
 * quando la versione nuova era già in attesa da prima, come capita nell'app installata): se non c'è un worker in
 * attesa ricarica comunque, così la pagina prende i file nuovi.
 */
export async function attivaVersioneNuova(): Promise<void> {
  const reg = typeof navigator !== "undefined" && "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  if (reg?.installing) await finisceInstallazione(reg.installing, 15000);
  if (reg?.waiting) attivaERicarica(reg.waiting);
  else window.location.reload();
}

export async function verificaAggiornamenti(): Promise<EsitoControllo> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return "nonDisponibile";
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return "nonDisponibile";
  if (!navigator.onLine) return "offline";
  try {
    await reg.update();
  } catch {
    return "offline";
  }
  if (reg.installing) await finisceInstallazione(reg.installing, 15000);
  if (reg.waiting) {
    attivaERicarica(reg.waiting);
    return "aggiorno";
  }
  return "aggiornato";
}

/**
 * Ultima risorsa, se l'app sembra bloccata su una versione vecchia: toglie il service worker e svuota la cache dei file
 * dell'app, poi ricarica (la versione pubblicata si scarica da zero). localStorage e sessionStorage non si toccano.
 */
export async function ripartiDaZero(): Promise<void> {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
    await Promise.all(regs.map((r) => r.unregister()));
  } catch {
    /* niente service worker: va bene lo stesso */
  }
  try {
    const chiavi = typeof caches !== "undefined" ? await caches.keys() : [];
    await Promise.all(chiavi.map((k) => caches.delete(k)));
  } catch {
    /* cache non disponibile */
  }
  window.location.reload();
}
