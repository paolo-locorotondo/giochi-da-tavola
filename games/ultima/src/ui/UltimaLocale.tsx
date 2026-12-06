import { useEffect, useState, type FormEvent } from "react";
import { Minus, Plus } from "lucide-react";
import { MAX_CARATTERI_NOME } from "@gdt/engine";
import { CampoTesto } from "@gdt/collegamento";
import { usaT } from "@gdt/i18n";
import { EsciPartita, SceltaVelocita, caso, eVelocita, usaPartitaLocale, usaTurniBot } from "@gdt/bot";
import { dizionari } from "../locales";
import { testoMessaggio } from "../errori-ui";
import { LIVELLI, type Livello } from "../bot";
import { MAX_GIOCATORI, MIN_GIOCATORI, NOMI_VARIANTI, VARIANTI_BASE, type Varianti as DatiVarianti } from "../logica";
import { SOGLIA_MAX, SOGLIA_MIN, SOGLIA_PREDEFINITA, type ModoPunteggio } from "../online";
import {
  VELOCITA,
  VERSIONE_SALVATAGGIO,
  agisci,
  botDelTaglio,
  botDiTurno,
  muoviBot,
  ritardoTaglioBot,
  tagliaBot,
  eSalvataggio,
  nuovaPartitaLocale,
  pausaBot,
  riprendi,
  vistaLocale,
  type PartitaLocale,
  type Velocita,
} from "../offline";
import { Tavolo } from "./Tavolo";
import { Varianti } from "./Varianti";

const GIOCO = "ultima";
const CHIAVE = "gdt.ultima.offline";

/** Le ultime scelte sul telefono (nomi, livello, velocità): solo comodità, mai necessarie. */
function leggiSalvate(): Partial<{ nomi: string[]; livello: Livello; velocita: Velocita; varianti: DatiVarianti }> {
  try {
    const g = JSON.parse(localStorage.getItem(CHIAVE) ?? "{}") as Record<string, unknown>;
    return {
      nomi: Array.isArray(g.nomi) && g.nomi.every((n) => typeof n === "string") && g.nomi.length >= MIN_GIOCATORI && g.nomi.length <= MAX_GIOCATORI ? (g.nomi as string[]) : undefined,
      livello: LIVELLI.includes(g.livello as Livello) ? (g.livello as Livello) : undefined,
      velocita: eVelocita(g.velocita) ? g.velocita : undefined,
      varianti: leggiVarianti(g.varianti),
    };
  } catch {
    return {};
  }
}
/** Varianti salvate: solo i campi booleani noti, il resto spento. */
function leggiVarianti(g: unknown): DatiVarianti | undefined {
  if (typeof g !== "object" || g === null) return undefined;
  const r = { ...VARIANTI_BASE };
  for (const n of NOMI_VARIANTI) r[n] = (g as Record<string, unknown>)[n] === true;
  return r;
}
function salva(dati: { nomi: string[]; livello: Livello; velocita: Velocita; varianti: DatiVarianti }) {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(dati));
  } catch {
    /* niente memoria: si riparte dai valori di base */
  }
}

/** Ultima! su un solo telefono, contro i bot. */
export function UltimaLocale() {
  const { partita, setPartita, velocita, setVelocita } = usaPartitaLocale({
    gioco: GIOCO,
    versione: VERSIONE_SALVATAGGIO,
    eSalvataggio,
    riprendi,
    velocitaIniziale: leggiSalvate().velocita,
  });
  if (!partita) return <Crea velocita={velocita} onVelocita={setVelocita} onAvvia={setPartita} />;
  return <Partita partita={partita} onPartita={setPartita} velocita={velocita} onVelocita={setVelocita} onEsci={() => setPartita(null)} />;
}

function Crea({ velocita, onVelocita, onAvvia }: { velocita: Velocita; onVelocita: (v: Velocita) => void; onAvvia: (p: PartitaLocale) => void }) {
  const t = usaT(dizionari);
  const salvate = leggiSalvate();
  const [nomi, setNomi] = useState<string[]>(salvate.nomi ?? ["", "Bot 1"]);
  const [livello, setLivello] = useState<Livello>(salvate.livello ?? "medio");
  const [modo, setModo] = useState<ModoPunteggio>("singolo");
  const [soglia, setSoglia] = useState(SOGLIA_PREDEFINITA);
  const [varianti, setVarianti] = useState<DatiVarianti>(salvate.varianti ?? VARIANTI_BASE);
  const [errore, setErrore] = useState<string | null>(null);
  const puliti = nomi.map((n) => n.trim());
  const distinti = new Set(puliti.map((n) => n.toLowerCase())).size === puliti.length;
  const sogliaOk = Number.isInteger(soglia) && soglia >= SOGLIA_MIN && soglia <= SOGLIA_MAX;
  const validi = puliti.every(Boolean) && distinti && (modo === "singolo" || sogliaOk);
  const cambia = (i: number, v: string) => setNomi(nomi.map((n, k) => (k === i ? v : n)));
  const aggiungi = () => {
    const usati = new Set(nomi.map((n) => n.trim().toLowerCase()));
    let k = nomi.length;
    while (usati.has(t("nomeBot", { n: k }).toLowerCase())) k++;
    setNomi([...nomi, t("nomeBot", { n: k })]);
  };

  return (
    <form
      className="schermata allineata"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (!validi) return;
        try {
          salva({ nomi: puliti, livello, velocita, varianti });
          onAvvia(nuovaPartitaLocale({ nomi: puliti, livello, config: { modo, soglia, varianti } }, caso()));
        } catch (err) {
          setErrore(err instanceof Error ? err.message : "sconosciuto");
        }
      }}
    >
      <fieldset className="ul-nomi-crea ul-senza-bordo">
        <legend>{t("nomiGiocatoriBot")}</legend>
        {nomi.map((n, i) => (
          <div key={i} className="ul-riga-nome">
            <CampoTesto label={i === 0 ? t("tuoNome") : t("nomeBotCampo", { n: i })} value={n} maxLength={MAX_CARATTERI_NOME} autoComplete="off" spellCheck={false} onChange={(v) => cambia(i, v)} />
            {i > 0 && nomi.length > MIN_GIOCATORI && (
              <button type="button" className="btn" aria-label={t("togliBot", { n: i })} onClick={() => setNomi(nomi.filter((_, k) => k !== i))}>
                <Minus size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
        <span className="suggerimento">{t("botAiutoCrea")}</span>
        {nomi.length < MAX_GIOCATORI && (
          <button type="button" className="btn" onClick={aggiungi}>
            <Plus size={18} aria-hidden="true" /> {t("aggiungiBot")}
          </button>
        )}
      </fieldset>

      <Opzioni
        legenda={t("livelloBot")}
        nome="livello"
        valore={livello}
        onCambia={setLivello}
        voci={LIVELLI.map((l) => ({ valore: l, titolo: t(`livello_${l}`), desc: t(`livello_${l}Desc`) }))}
      />
      <Opzioni
        legenda={t("velocitaBot")}
        nome="velocita"
        valore={velocita}
        onCambia={onVelocita}
        voci={(Object.keys(VELOCITA) as Velocita[]).map((v) => ({ valore: v, titolo: t(`velocita_${v}`) }))}
      />

      <fieldset className="ul-nomi-crea ul-senza-bordo">
        <legend>{t("comeSiVince")}</legend>
        {(["singolo", "punti"] as const).map((m) => (
          <label key={m} className="ul-opzione">
            <input type="radio" name="modo" checked={modo === m} onChange={() => setModo(m)} />
            <span>
              <strong>{t(m === "singolo" ? "modoSingolo" : "modoPunti")}</strong>
              <br />
              <span className="muted">{t(m === "singolo" ? "modoSingoloDesc" : "modoPuntiDesc")}</span>
            </span>
          </label>
        ))}
        {modo === "punti" && (
          <label className="campo">
            {t("soglia")}
            <input type="number" inputMode="numeric" min={SOGLIA_MIN} max={SOGLIA_MAX} step={10} value={soglia} aria-invalid={!sogliaOk} onChange={(e) => setSoglia(Number(e.target.value))} />
            <span className="suggerimento">{t("sogliaAiuto", { min: SOGLIA_MIN, max: SOGLIA_MAX })}</span>
          </label>
        )}
      </fieldset>

      <Varianti valore={varianti} onCambia={setVarianti} />

      {errore && (
        <p className="errore" role="alert">
          {testoMessaggio(t, errore)}
        </p>
      )}
      <button className="btn primario" type="submit" disabled={!validi}>
        {t("iniziaControBot")}
      </button>
    </form>
  );
}

function Opzioni<V extends string>({
  legenda,
  nome,
  valore,
  onCambia,
  voci,
}: {
  legenda: string;
  nome: string;
  valore: V;
  onCambia: (v: V) => void;
  voci: { valore: V; titolo: string; desc?: string }[];
}) {
  return (
    <fieldset className="ul-nomi-crea ul-senza-bordo">
      <legend>{legenda}</legend>
      {voci.map((o) => (
        <label key={o.valore} className="ul-opzione">
          <input type="radio" name={nome} checked={valore === o.valore} onChange={() => onCambia(o.valore)} />
          <span>
            <strong>{o.titolo}</strong>
            {o.desc && (
              <>
                <br />
                <span className="muted">{o.desc}</span>
              </>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

const motore = { botDiTurno, pausaBot, muoviBot: (p: PartitaLocale) => muoviBot(p), agisci };

function Partita({
  partita,
  onPartita,
  velocita,
  onVelocita,
  onEsci,
}: {
  partita: PartitaLocale;
  onPartita: (p: PartitaLocale) => void;
  velocita: Velocita;
  onVelocita: (v: Velocita) => void;
  onEsci: () => void;
}) {
  const t = usaT(dizionari);
  const { corrente, errore, erroreBot, azione } = usaTurniBot(partita, onPartita, velocita, motore);

  // Taglio dei bot: se un bot ha la carta identica taglia dopo una pausa (mai prima di 1 s: il mio tocco ha il vantaggio).
  useEffect(() => {
    const taglio = botDelTaglio(partita);
    if (!taglio) return;
    const id = setTimeout(() => {
      try {
        onPartita(tagliaBot(corrente.current, taglio));
      } catch {
        /* finestra già chiusa: nessun taglio */
      }
    }, ritardoTaglioBot(velocita));
    return () => clearTimeout(id);
  }, [partita.stato, velocita]); // eslint-disable-line react-hooks/exhaustive-deps

  const v = vistaLocale(partita);
  const turnoBot = botDiTurno(partita);
  return (
    <>
      {(errore ?? erroreBot) && (
        <p className="errore" role="alert">
          {testoMessaggio(t, (errore ?? erroreBot)!)}
        </p>
      )}
      {turnoBot !== null && (
        <p className="avviso" role="status">
          {t("botPensa", { nome: v.nomi.find((n) => n.posto === turnoBot)?.nome ?? "" })}
        </p>
      )}
      <Tavolo v={v} comandi={{ azione }} />
      <SceltaVelocita valore={velocita} onCambia={onVelocita} />
      <EsciPartita onEsci={onEsci} />
    </>
  );
}
