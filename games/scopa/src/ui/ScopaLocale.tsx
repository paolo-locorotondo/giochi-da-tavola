import { useState, type FormEvent } from "react";
import { CampoTesto } from "@gdt/collegamento";
import { MAX_CARATTERI_NOME } from "@gdt/engine";
import { usaT } from "@gdt/i18n";
import { EsciPartita, SceltaVelocita, caso, eVelocita, usaPartitaLocale, usaTurniBot } from "@gdt/bot";
import { dizionari } from "../locales";
import { testoMessaggio } from "../errori-ui";
import { LIVELLI, type Livello } from "../bot";
import { SOGLIE, SOGLIA_PREDEFINITA, type Posti, type Soglia } from "../regole";
import {
  VELOCITA,
  VERSIONE_SALVATAGGIO,
  agisci,
  botDiTurno,
  muoviBot,
  eSalvataggio,
  nuovaPartitaLocale,
  pausaBot,
  riprendi,
  vistaLocale,
  type PartitaLocale,
  type Velocita,
} from "../offline";
import { Tavolo } from "./Tavolo";

const GIOCO = "scopa";
const CHIAVE = "gdt.scopa.offline";

interface Salvate {
  nome: string;
  livello: Livello;
  velocita: Velocita;
  posti: Posti;
  soglia: Soglia;
  preseVisibili: boolean;
}

/** Le ultime scelte sul telefono: solo comodità, mai necessarie. */
function leggiSalvate(): Partial<Salvate> {
  try {
    const g = JSON.parse(localStorage.getItem(CHIAVE) ?? "{}") as Record<string, unknown>;
    return {
      nome: typeof g.nome === "string" ? g.nome : undefined,
      livello: LIVELLI.includes(g.livello as Livello) ? (g.livello as Livello) : undefined,
      velocita: eVelocita(g.velocita) ? g.velocita : undefined,
      posti: g.posti === 2 || g.posti === 4 ? g.posti : undefined,
      soglia: (SOGLIE as readonly unknown[]).includes(g.soglia) ? (g.soglia as Soglia) : undefined,
      preseVisibili: typeof g.preseVisibili === "boolean" ? g.preseVisibili : undefined,
    };
  } catch {
    return {};
  }
}
function salva(dati: Salvate) {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(dati));
  } catch {
    /* niente memoria: si riparte dai valori di base */
  }
}

/** La Scopa su un solo telefono, contro i bot. */
export function ScopaLocale() {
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
  const [nome, setNome] = useState(salvate.nome ?? "");
  const [posti, setPosti] = useState<Posti>(salvate.posti ?? 2);
  // Bot 1 è l'avversario, Bot 2 il compagno (a 4), Bot 3 il secondo avversario.
  const [bot, setBot] = useState<string[]>([t("nomeBot", { n: 1 }), t("nomeBot", { n: 2 }), t("nomeBot", { n: 3 })]);
  const [livello, setLivello] = useState<Livello>(salvate.livello ?? "medio");
  const [soglia, setSoglia] = useState<Soglia>(salvate.soglia ?? SOGLIA_PREDEFINITA);
  const [preseVisibili, setPreseVisibili] = useState(salvate.preseVisibili ?? false);
  const [errore, setErrore] = useState<string | null>(null);
  const nomi = [nome.trim(), ...bot.slice(0, posti - 1).map((n) => n.trim())];
  const distinti = new Set(nomi.map((n) => n.toLowerCase())).size === nomi.length;
  const validi = nomi.every(Boolean) && distinti;
  const cambiaBot = (i: number, v: string) => setBot(bot.map((n, k) => (k === i ? v : n)));

  return (
    <form
      className="schermata allineata"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (!validi) return;
        try {
          salva({ nome: nome.trim(), livello, velocita, posti, soglia, preseVisibili });
          onAvvia(nuovaPartitaLocale({ nomi, livello, config: { posti, soglia, preseVisibili } }, caso()));
        } catch (err) {
          setErrore(err instanceof Error ? err.message : "sconosciuto");
        }
      }}
    >
      <Opzioni
        legenda={t("quantiGiocatori")}
        nome="posti"
        valore={posti}
        onCambia={setPosti}
        voci={([2, 4] as const).map((p) => ({ valore: p, titolo: t(`posti_${p}Bot`), desc: t(`posti_${p}BotDesc`) }))}
      />

      <fieldset className="sc-gruppo sc-senza-bordo">
        <legend>{t("nomiGiocatoriBot")}</legend>
        <CampoTesto label={t("tuoNome")} value={nome} maxLength={MAX_CARATTERI_NOME} autoComplete="off" spellCheck={false} onChange={setNome} />
        {bot.slice(0, posti - 1).map((n, i) => (
          <CampoTesto key={i} label={posti === 4 && i === 1 ? t("nomeBotCompagno") : t("nomeBotCampo", { n: i + 1 })} value={n} maxLength={MAX_CARATTERI_NOME} autoComplete="off" spellCheck={false} onChange={(v) => cambiaBot(i, v)} />
        ))}
        <span className="suggerimento">{t("botAiutoCrea")}</span>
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
      <Opzioni
        legenda={t("sogliaTitolo")}
        nome="soglia"
        valore={soglia}
        onCambia={setSoglia}
        voci={SOGLIE.map((s) => ({ valore: s, titolo: t(`soglia_${s}`), desc: t(`soglia_${s}Desc`) }))}
      />
      <SpuntaPrese valore={preseVisibili} onCambia={setPreseVisibili} />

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

/** «Prese avversarie visibili»: spenta di base; la scelta vale per tutta la partita. */
export function SpuntaPrese({ valore, onCambia }: { valore: boolean; onCambia: (v: boolean) => void }) {
  const t = usaT(dizionari);
  return (
    <fieldset className="sc-gruppo sc-senza-bordo">
      <legend>{t("preseVisibiliTitolo")}</legend>
      <label className="sc-opzione">
        <input type="checkbox" checked={valore} onChange={(e) => onCambia(e.target.checked)} />
        <span>
          <strong>{t("preseVisibiliSpunta")}</strong>
          <br />
          <span className="muted">{t("preseVisibiliDesc")}</span>
        </span>
      </label>
    </fieldset>
  );
}

export function Opzioni<V extends string | number>({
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
    <fieldset className="sc-gruppo sc-senza-bordo">
      <legend>{legenda}</legend>
      {voci.map((o) => (
        <label key={o.valore} className="sc-opzione">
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

const motore = { botDiTurno, pausaBot, muoviBot, agisci };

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
  const { errore, erroreBot, azione } = usaTurniBot(partita, onPartita, velocita, motore);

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
