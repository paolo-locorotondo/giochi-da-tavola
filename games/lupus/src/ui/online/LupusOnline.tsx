import { useEffect, useState, type FormEvent } from "react";
import { Copy, Eye, EyeOff } from "lucide-react";
import QRCode from "qrcode";
import { ContoRighe } from "@gdt/collegamento";
import { MAX_CARATTERI_NOME, contaRighe, limitaRighe, superaRighe } from "@gdt/engine";
import { usaLingua, usaT, type Lingua, type Traduttore } from "@gdt/i18n";
import { dizionari } from "../../locales";
import { testoMessaggio } from "../../errori-ui";
import { SPECIALI, type Ruolo } from "../../logica";
import { descrizioneRuolo, nomeRuolo, pluraleRuolo } from "../../personaggi";
import { suonoFine } from "../../suoni";
import { MAX_GIOCATORI, MIN_GIOCATORI } from "../../validazione";
import { specialiPer, type AzioneNotte, type Vista, type VoceDiario } from "../../online";
import { leggiToken, useCollegamento, type Collegamento } from "./collegamento";
import "../lupus.css";
import "./online.css";

type T = Traduttore<typeof dizionari.it>;

/** Titolo e conferma di ogni ruolo che si sveglia di notte (le voci sono quelle della modalità a un telefono). */
const TESTI_NOTTE = {
  medium: { titolo: "titoloMedium", fine: "fineMedium" },
  massoni: { titolo: "titoloMassoni", fine: "fineMassoni" },
  gufo: { titolo: "titoloGufo", fine: "fineGufo" },
  mitomane: { titolo: "titoloMitomane", fine: "fineMitomane" },
  lupi: { titolo: "titoloLupi", fine: "fineLupi" },
  veggente: { titolo: "titoloVeggente", fine: "fineVeggente" },
  medico: { titolo: "titoloMedico", fine: "fineMedico" },
} as const;

export function LupusOnline({ codiceIniziale, onLocale }: { codiceIniziale: string | null; onLocale: () => void }) {
  const c = useCollegamento(codiceIniziale);
  const t = usaT(dizionari);
  const [inserisci, setInserisci] = useState(false);

  // Gli errori transitori spariscono dopo qualche secondo.
  useEffect(() => {
    if (!c.errore) return;
    const id = setTimeout(c.azzeraErrore, 4000);
    return () => clearTimeout(id);
  }, [c.errore]); // eslint-disable-line react-hooks/exhaustive-deps

  const stato = !c.connesso ? <p className="avviso">{t("connessione")}</p> : null;
  const err = c.errore ? (
    <p className="errore" role="alert">
      {testoMessaggio(t, c.errore)}
    </p>
  ) : null;

  if (!c.vista && !c.connesso && c.nonRaggiungibile && !c.chiusa) {
    return (
      <section className="schermata">
        <h2>{t("serverNonRaggiungibile")}</h2>
        <p className="muted">{t("serverNonRaggiungibileTesto")}</p>
        <button className="btn primario" onClick={onLocale}>
          {t("giocaUnTelefono")}
        </button>
      </section>
    );
  }

  if (c.chiusa) {
    return (
      <section className="schermata">
        <h2>{t("partitaChiusa")}</h2>
        <p className="muted">{t("partitaChiusaTesto")}</p>
        <button className="btn primario" onClick={() => window.location.assign("/lupus")}>
          {t("tornaAlGioco")}
        </button>
      </section>
    );
  }

  if (!c.vista) {
    if (codiceIniziale) {
      return (
        <section className="schermata">
          {stato}
          {err}
          <p className="muted">{t("entroNella", { codice: codiceIniziale })}</p>
        </section>
      );
    }
    if (inserisci) return <EntraConCodice c={c} onIndietro={() => setInserisci(false)} />;
    return (
      <>
        {stato}
        <Crea c={c} onEntra={() => setInserisci(true)} />
      </>
    );
  }

  const v = c.vista;
  return (
    <>
      {c.nonRaggiungibile && !c.connesso ? <p className="avviso">{t("connessionePersa")}</p> : stato}
      {c.sollecitato && <p className="avviso">{t("toccaATe")}</p>}
      {err}
      <Testata c={c} v={v} />
      <Fase c={c} v={v} />
      {v.fase !== "sala" && v.fase !== "carte" && v.fase !== "fine" && v.io !== null && <RuoloMio v={v} />}
      {v.host && <ChiudiPartita c={c} />}
    </>
  );
}

/** I nomi dei posti, per scriverli nelle frasi. */
function nomeDi(v: Vista, posto: number | null | undefined): string {
  return v.nomi.find((n) => n.posto === posto)?.nome ?? "";
}

const elencoNomi = (v: Vista, posti: readonly number[]) => posti.map((p) => nomeDi(v, p)).join(", ");

function Crea({ c, onEntra }: { c: Collegamento; onEntra: () => void }) {
  const t = usaT(dizionari);
  const lingua = usaLingua();
  const [testo, setTesto] = useState("");
  const [svela, setSvela] = useState(false);
  const [primaSenza, setPrimaSenza] = useState(true);
  // Speciali scelti a mano; finché non si tocca niente seguono il numero di giocatori (e si manda `null`).
  const [scelti, setScelti] = useState<Ruolo[] | null>(null);
  const nomi = testo
    .split("\n")
    .map((r) => r.trim())
    .filter(Boolean);
  const n = Math.max(nomi.length, MIN_GIOCATORI);
  const attivi = specialiPer(n, scelti);
  const pieno = contaRighe(testo) >= MAX_GIOCATORI;

  return (
    <form
      className="schermata allineata"
      onSubmit={(e) => {
        e.preventDefault();
        c.invia({ t: "crea", gioco: "lupus", nomi, config: { speciali: scelti, svelaRuoli: svela, primaNotteSenzaVittima: primaSenza } });
      }}
    >
      <button className="btn" type="button" onClick={onEntra}>
        {t("hoUnCodice")}
      </button>
      <p className="muted">{t("oppureCrea")}</p>
      <label className="campo">
        {t("giocatoriLabel", { min: MIN_GIOCATORI, max: MAX_GIOCATORI })}
        <textarea
          rows={8}
          value={testo}
          onChange={(e) => setTesto((prima) => (superaRighe(e.target.value, MAX_GIOCATORI) ? prima : limitaRighe(e.target.value, MAX_CARATTERI_NOME)))}
          placeholder={t("placeholderNomi")}
          aria-invalid={pieno || undefined}
          aria-describedby="lu-online-nomi-conto"
          className={pieno ? "campo-pieno" : undefined}
        />
        <span className="suggerimento">{t("ognunoSceglieNome")}</span>
      </label>
      <ContoRighe id="lu-online-nomi-conto" n={nomi.length} massimo={MAX_GIOCATORI} pieno={pieno} testo={t("massimoGiocatori", { max: MAX_GIOCATORI })} />
      <p className="suggerimento">{t("nomiOnlineAiuto", { min: MIN_GIOCATORI, max: MAX_GIOCATORI })}</p>
      <fieldset className="composizione">
        <legend>{t("creaSpeciali")}</legend>
        <p className="suggerimento">{t("creaSpecialiAiuto")}</p>
        {SPECIALI.map((x) => {
          const acceso = attivi.includes(x.ruolo);
          return (
            <label key={x.ruolo} className="spunta">
              <input
                type="checkbox"
                checked={acceso}
                onChange={(e) => setScelti(e.target.checked ? [...attivi, x.ruolo] : attivi.filter((r) => r !== x.ruolo))}
              />
              {t("conSpeciale", { ruolo: nomeRuolo(x.ruolo, lingua, n) })}
            </label>
          );
        })}
      </fieldset>
      <label className="spunta">
        <input type="checkbox" checked={primaSenza} onChange={(e) => setPrimaSenza(e.target.checked)} />
        {t("primaNotteSenzaVittima")}
      </label>
      <label className="spunta">
        <input type="checkbox" checked={svela} onChange={(e) => setSvela(e.target.checked)} />
        {t("svelaRuoliOnline")}
      </label>
      {c.errore && <p className="errore">{testoMessaggio(t, c.errore)}</p>}
      <button className="btn primario" type="submit" disabled={!c.connesso}>
        {t("creaPartita")}
      </button>
    </form>
  );
}

function EntraConCodice({ c, onIndietro }: { c: Collegamento; onIndietro: () => void }) {
  const t = usaT(dizionari);
  const [codice, setCodice] = useState("");
  function invia(e: FormEvent) {
    e.preventDefault();
    const c5 = codice.trim().toUpperCase();
    // Se questo telefono era già nella partita, si presenta con il suo token: rientra nel suo posto.
    c.invia({ t: "entra", codice: c5, token: leggiToken(c5) });
  }
  return (
    <form className="schermata allineata" onSubmit={invia}>
      <label className="campo">
        {t("codiceLabel")}
        <input autoFocus autoCapitalize="characters" autoComplete="off" spellCheck={false} value={codice} onChange={(e) => setCodice(e.target.value)} />
      </label>
      {c.errore && <p className="errore">{testoMessaggio(t, c.errore)}</p>}
      <button className="btn primario" type="submit">
        {t("entra")}
      </button>
      <button className="btn" type="button" onClick={onIndietro}>
        {t("indietro")}
      </button>
    </form>
  );
}

/** In cima a ogni schermata: chi sono io e, a richiesta, codice stanza, QR e chi è collegato. */
function Testata({ c, v }: { c: Collegamento; v: Vista }) {
  const t = usaT(dizionari);
  const io = v.nomi.find((n) => n.posto === v.io);
  const link = c.codice ? `${window.location.origin}/lupus/${c.codice}` : "";
  const collegati = v.nomi.filter((n) => n.collegato).length;
  const stato = (n: Vista["nomi"][number]) => {
    if (v.fase !== "sala" && !n.inGioco) return t("statoNonPartecipa");
    if (n.collegato) return t("statoCollegato");
    return n.occupato ? t("statoScollegato") : t("statoNonEntrato");
  };
  return (
    <div className="intestazione-partita">
      <p className="chi-sono">{io ? t(v.host ? "seiTuOrganizzatore" : "seiTu", { nome: io.nome }) : t("senzaNome")}</p>
      <details className="accordion">
        <summary>
          <span>{t("stanza", { codice: c.codice ?? "", n: collegati })}</span>
        </summary>
        <div className="accordion-corpo">
          <div className="codice-riga">
            <span className="muted">{t("codicePartita")}</span>
            <strong>{c.codice}</strong>
            <CopiaLink link={link} />
          </div>
          <QrInvito link={link} />
          <ul className="chip-elenco" aria-label={t("giocatoriNellaStanza")}>
            {v.nomi.map((n) => (
              <li key={n.posto} className={`chip${n.collegato ? "" : " assente"}`}>
                <span className={`pallino${n.collegato ? " on" : ""}`} aria-hidden="true" />
                {n.nome}
                {n.organizzatore ? " *" : ""}
                {n.posto === v.io ? ` ${t("tu")}` : ""}
                {v.fase !== "sala" && n.inGioco && !n.vivo ? ` ${t("mortoSuffisso")}` : ""} · {stato(n)}
              </li>
            ))}
          </ul>
          <p className="muted">{t("organizzatoreLegenda")}</p>
        </div>
      </details>
    </div>
  );
}

function CopiaLink({ link }: { link: string }) {
  const t = usaT(dizionari);
  const [copiato, setCopiato] = useState(false);
  if (!navigator.clipboard) return null;
  return (
    <button
      type="button"
      className="btn piccolo"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(link);
          setCopiato(true);
        } catch {
          /* permesso negato: resta il link scritto */
        }
      }}
    >
      <Copy size={16} aria-hidden="true" /> {copiato ? t("copiato") : t("copiaLink")}
    </button>
  );
}

/** QR code del link, disegnato nel telefono: funziona anche su HTTP locale, senza internet. */
function QrInvito({ link }: { link: string }) {
  const t = usaT(dizionari);
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let vivo = true;
    QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M" })
      .then((s) => vivo && setSvg(s))
      .catch(() => vivo && setSvg(""));
    return () => {
      vivo = false;
    };
  }, [link]);
  if (!svg) return null;
  // Lo SVG lo genera la nostra libreria a partire dal link: nessun contenuto esterno.
  return <div className="qr" role="img" aria-label={t("qrAria")} dangerouslySetInnerHTML={{ __html: svg }} />;
}

function Invito({ codice }: { codice: string }) {
  const t = usaT(dizionari);
  const link = `${window.location.origin}/lupus/${codice}`;
  const [copiato, setCopiato] = useState(false);
  // Su http://192.168… (non HTTPS) il browser non offre né Condividi né appunti.
  const puoCondividere = typeof navigator.share === "function" || !!navigator.clipboard;
  async function condividi() {
    try {
      if (navigator.share) await navigator.share({ title: t("condividiTitolo"), text: t("condividiTesto"), url: link });
      else {
        await navigator.clipboard.writeText(link);
        setCopiato(true);
      }
    } catch {
      /* annullato o non disponibile: resta il link scritto */
    }
  }
  return (
    <div className="invito">
      <p className="muted">{t("codicePartita")}</p>
      <p className="grande codice">{codice}</p>
      <p className="muted link-invito">{link}</p>
      <QrInvito link={link} />
      {puoCondividere ? (
        <button className="btn" onClick={condividi}>
          {copiato ? t("linkCopiato") : t("condividiLink")}
        </button>
      ) : (
        <p className="muted">{t("nessunCondividi")}</p>
      )}
    </div>
  );
}

function ChiudiPartita({ c }: { c: Collegamento }) {
  const t = usaT(dizionari);
  const [conferma, setConferma] = useState(false);
  return (
    <section className="schermata allineata chiudi">
      {conferma ? (
        <>
          <p>{t("chiudiPerTutti")}</p>
          <button className="btn pericolo" onClick={() => c.invia({ t: "chiudi" })}>
            {t("siChiudi")}
          </button>
          <button className="btn" onClick={() => setConferma(false)}>
            {t("noContinua")}
          </button>
        </>
      ) : (
        <button className="btn pericolo-contorno" onClick={() => setConferma(true)}>
          {t("chiudiPartita")}
        </button>
      )}
    </section>
  );
}

/** «Lupo, 2 massoni…»: le carte in gioco (si sa quali sono, non chi le ha). */
function elencoComposizione(v: Vista, lingua: Lingua): string {
  const n = v.composizione.reduce((a, x) => a + x.quanti, 0);
  return v.composizione
    .map((x) => (x.quanti > 1 ? `${x.quanti} ${pluraleRuolo(x.ruolo, lingua).toLowerCase()}` : `1 ${nomeRuolo(x.ruolo, lingua, n).toLowerCase()}`))
    .join(", ");
}

function Fase({ c, v }: { c: Collegamento; v: Vista }) {
  const t = usaT(dizionari);

  // Partita iniziata e telefono senza posto: si può riprendere il posto di un giocatore scollegato.
  if (v.io === null && v.fase !== "sala") {
    const liberi = v.nomi.filter((n) => n.inGioco && !n.collegato);
    return (
      <section className="schermata allineata">
        <h2>{t("partitaInCorso")}</h2>
        {liberi.length > 0 ? (
          <>
            <p>{t("eriGia")}</p>
            <div className="giocatori">
              {liberi.map((n) => (
                <button key={n.posto} className="btn" onClick={() => c.azione({ tipo: "riprendi", posto: n.posto })}>
                  {n.nome}
                </button>
              ))}
            </div>
            <p className="muted">{t("nonEriTraiGiocatori")}</p>
          </>
        ) : (
          <p className="muted">{t("linkATuttiCollegati")}</p>
        )}
        {c.errore && <p className="errore">{testoMessaggio(t, c.errore)}</p>}
      </section>
    );
  }

  switch (v.fase) {
    case "sala":
      return <Sala c={c} v={v} />;
    case "carte":
      return <Carta c={c} v={v} />;
    case "notte":
      return <Notte c={c} v={v} />;
    case "giorno":
      return <Giorno c={c} v={v} />;
    case "voto":
    case "voto2":
      return <Voto c={c} v={v} />;
    case "arringhe":
      return <Arringhe c={c} v={v} />;
    case "esito":
      return <Esito c={c} v={v} />;
    case "fine":
      return <Fine c={c} v={v} />;
  }
}

function Sala({ c, v }: { c: Collegamento; v: Vista }) {
  const t = usaT(dizionari);
  const lingua = usaLingua();
  const inSala = v.nomi.filter((n) => n.occupato).length;
  return (
    <section className="schermata allineata">
      {c.codice && v.host && <Invito codice={c.codice} />}
      {v.io === null ? (
        <>
          <h2>{t("chiSei")}</h2>
          <p className="muted">{t("toccaIlNome")}</p>
          <div className="giocatori">
            {v.nomi.map((n) => (
              <button key={n.posto} className="btn" disabled={n.occupato} onClick={() => c.azione({ tipo: "occupa", posto: n.posto })}>
                {n.nome}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <h2>{t("ciao", { nome: nomeDi(v, v.io) })}</h2>
          <p className="muted">{t("aspettaGliAltri")}</p>
        </>
      )}
      <p>{t("entrati", { dentro: inSala, totale: v.nomi.length })}</p>
      <ul className="elenco">
        {v.nomi.map((n) => (
          <li key={n.posto} className={n.occupato ? "" : "assente"}>
            <span>
              {n.nome}
              {n.organizzatore ? " *" : ""} {n.occupato ? "✓" : "…"}
            </span>
            {v.host && n.occupato && n.posto !== v.io && (
              <button className="btn piccolo" onClick={() => c.azione({ tipo: "libera", posto: n.posto })}>
                {t("libera")}
              </button>
            )}
          </li>
        ))}
      </ul>
      {inSala >= MIN_GIOCATORI ? (
        <p className="suggerimento">{t("composizioneProvvisoria", { elenco: elencoComposizione(v, lingua) })}</p>
      ) : (
        <p className="suggerimento">{t("servonoAlmeno", { min: MIN_GIOCATORI })}</p>
      )}
      {v.host && (
        <div className="azioni">
          <button className="btn primario" disabled={inSala < MIN_GIOCATORI} onClick={() => c.azione({ tipo: "avvia" })}>
            {t("avviaPartita", { n: inSala })}
          </button>
        </div>
      )}
    </section>
  );
}

/** Il ruolo di adesso, con cosa fa e (se ci sono) i compagni che conosco. */
function SchedaRuolo({ v }: { v: Vista }) {
  const t = usaT(dizionari);
  const lingua = usaLingua();
  const carta = v.carta;
  if (!carta) return null;
  const n = v.nomi.filter((x) => x.inGioco).length;
  return (
    <div className="carta lu-carta">
      <p className="grande">{nomeRuolo(carta.ruolo, lingua, n)}</p>
      <p>{descrizioneRuolo(carta.ruolo, lingua, n)}</p>
      {carta.ruolo !== carta.iniziale && <p className="muted">{t("ruoloAlInizio", { ruolo: nomeRuolo(carta.iniziale, lingua, n) })}</p>}
      {carta.compagni.length > 0 && <p className="muted">{t("compagniNoti", { nomi: elencoNomi(v, carta.compagni) })}</p>}
    </div>
  );
}

function Carta({ c, v }: { c: Collegamento; v: Vista }) {
  const t = usaT(dizionari);
  const [scoperta, setScoperta] = useState(false);
  if (!v.carta) return null;
  const totale = v.nomi.filter((n) => n.inGioco).length;
  const percentuale = totale > 0 ? Math.round((v.pronti.quanti / totale) * 100) : 0;
  // Scoprire il ruolo vale come «visto»: il server conta chi l'ha guardato.
  function scopri() {
    setScoperta(true);
    c.azione({ tipo: "pronto" });
  }
  return (
    <section className="schermata">
      <p className="muted">{t("cartaTua", { nome: nomeDi(v, v.io) })}</p>
      {scoperta ? (
        <SchedaRuolo v={v} />
      ) : (
        <div className="carta lu-carta">
          <button className="btn primario" onClick={scopri}>
            <Eye size={18} aria-hidden="true" /> {t("scopri")}
          </button>
        </div>
      )}
      {scoperta && (
        <button className="btn" onClick={() => setScoperta(false)}>
          <EyeOff size={18} aria-hidden="true" /> {t("nascondi")}
        </button>
      )}
      <div className="progresso">
        <p className="muted">{t("hannoVistoLaCarta", { viste: v.pronti.quanti, totale })}</p>
        <div className="progresso-barra" role="progressbar" aria-valuemin={0} aria-valuemax={totale} aria-valuenow={v.pronti.quanti}>
          <span style={{ width: `${percentuale}%` }} />
        </div>
      </div>
      <p className="suggerimento">{t("aspettaCarte")}</p>
      {v.host && v.pronti.quanti < totale && (
        <button className="btn" onClick={() => c.invia({ t: "sollecita" })}>
          {t("sollecita")}
        </button>
      )}
    </section>
  );
}

/** «Rivedi il mio ruolo», nascosto finché non lo tocchi, più quello che hai scoperto di notte. */
function RuoloMio({ v }: { v: Vista }) {
  const t = usaT(dizionari);
  const [aperto, setAperto] = useState(false);
  const morto = v.nomi.find((n) => n.posto === v.io)?.vivo === false;
  return (
    <div className="rivedi">
      {morto && <p className="muted">{t("seiMorto")}</p>}
      <button className="btn" onClick={() => setAperto(!aperto)} aria-expanded={aperto}>
        {aperto ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        {` ${aperto ? t("nascondiRuolo") : t("rivediRuolo")}`}
      </button>
      {aperto && <SchedaRuolo v={v} />}
      {v.diario.length > 0 && <Diario v={v} />}
    </div>
  );
}

/** La frase di una scoperta (veggente, medium, mitomane, compagni) con i nomi dei posti. */
function fraseEsito(t: T, v: Vista, voce: { esito: NonNullable<VoceDiario["esito"]>; posto: number | null; con?: readonly number[] }): string {
  const nome = nomeDi(v, voce.posto);
  switch (voce.esito) {
    case "lupo":
      return t(voce.posto !== null && v.carta?.ruolo === "medium" ? "diarioMediumLupo" : "diarioLupo", { nome });
    case "nonLupo":
      return t(v.carta?.ruolo === "medium" ? "diarioMediumNonLupo" : "diarioNonLupo", { nome });
    case "criceto":
      return t("diarioCriceto", { nome });
    case "diventaLupo":
      return t("diarioDiventaLupo", { nome });
    case "diventaVeggente":
      return t("diarioDiventaVeggente", { nome });
    case "restaUmano":
      return t("diarioRestaUmano", { nome });
    case "compagni":
      return voce.con && voce.con.length > 0 ? t("diarioCompagni", { nomi: elencoNomi(v, voce.con) }) : t("massoniUno");
  }
}

function Diario({ v }: { v: Vista }) {
  const t = usaT(dizionari);
  return (
    <details className="accordion lu-diario">
      <summary>{t("diarioTitolo")}</summary>
      <div className="accordion-corpo">
        {v.diario.map((d, i) => (
          <p key={i}>
            <strong>{t("diarioNotte", { n: d.notte })}</strong>{" "}
            {d.esito !== null ? fraseEsito(t, v, { esito: d.esito, posto: d.posto, con: d.con }) : d.posto !== null ? t("diarioScelta", { nome: nomeDi(v, d.posto) }) : ""}
          </p>
        ))}
      </div>
    </details>
  );
}

/** Di notte la schermata è la stessa per tutti finché non tocca al proprio ruolo: nessuno capisce chi è sveglio. */
function Notte({ c, v }: { c: Collegamento; v: Vista }) {
  const t = usaT(dizionari);
  const a = v.azione;
  if (!a) {
    return (
      <section className="schermata">
        <p className="muted">{t("notteOcchiChiusi", { notte: v.notte })}</p>
        <span className="transizione-luna" aria-hidden="true" />
        <h2>{t("notteDormi")}</h2>
        <p className="muted">{t("notteDormiTesto")}</p>
      </section>
    );
  }
  return <NotteAttiva c={c} v={v} a={a} />;
}

function NotteAttiva({ c, v, a }: { c: Collegamento; v: Vista; a: AzioneNotte }) {
  const t = usaT(dizionari);
  const testi = TESTI_NOTTE[a.fase];
  const insieme = a.svegli.length > 0;
  const totale = a.svegli.length + 1;
  const puoConfermare = !a.sceglie || a.scelta !== null;
  const risultato = a.risultato
    ? a.fase === "massoni"
      ? a.massoni.length > 1
        ? t("massoniSono", { nomi: elencoNomi(v, a.massoni) })
        : t("massoniUno")
      : a.fase === "veggente"
        ? t(a.risultato.esito === "lupo" ? "eUnLupo" : a.risultato.esito === "criceto" ? "eUnCriceto" : "nonELupo")
        : a.fase === "mitomane"
          ? t(a.risultato.esito === "diventaLupo" ? "mitomaneLupo" : a.risultato.esito === "diventaVeggente" ? "mitomaneVeggente" : "mitomaneUmano")
          : fraseEsito(t, v, { esito: a.risultato.esito, posto: a.risultato.posto })
    : null;
  return (
    <section className="schermata">
      <p className="muted">{t("notteOcchiChiusi", { notte: v.notte })}</p>
      <h2>{t(testi.titolo)}</h2>
      {a.fase === "lupi" && !a.sceglie && <p>{t("lupiSiRiconoscono")}</p>}
      {a.fase === "lupi" && insieme && <p className="muted">{t("compagniLupi", { nomi: elencoNomi(v, a.svegli) })}</p>}
      {a.fase === "mitomane" && <p>{t("mitomaneNota")}</p>}
      {a.fase === "gufo" && <p>{t(v.gufoLetale ? "gufoLetaleNota" : "gufoNota")}</p>}
      {a.sceglie && (
        <div className="giocatori">
          {a.candidati.map((p) => (
            <button
              key={p}
              className={`btn${a.mia === p ? " primario" : ""}`}
              disabled={a.confermato || (a.unaSolaScelta && a.scelta !== null && a.scelta !== p)}
              onClick={() => c.azione({ tipo: "scegli", posto: p })}
            >
              {nomeDi(v, p)}
            </button>
          ))}
        </div>
      )}
      {a.fase === "lupi" && a.sceglie && insieme && (
        <ul className="elenco">
          {[v.io as number, ...a.svegli].map((p) => {
            const scelta = a.proposte[p];
            return (
              <li key={p}>
                <span>{t("proposta", { nome: nomeDi(v, p), scelta: scelta !== undefined ? nomeDi(v, scelta) : t("nessunoScelto") })}</span>
              </li>
            );
          })}
        </ul>
      )}
      {a.fase === "lupi" && a.sceglie && insieme && a.scelta === null && Object.keys(a.proposte).length > 1 && <p className="muted">{t("proposteDiverse")}</p>}
      {risultato && <p className="grande">{risultato}</p>}
      {a.confermato ? (
        <p className="muted" role="status">
          {a.confermati < totale ? t("confermatoAspetta", { n: a.confermati, tot: totale }) : t("confermatoDorme")}
        </p>
      ) : (
        <button className="btn primario" disabled={!puoConfermare} onClick={() => c.azione({ tipo: "conferma" })}>
          {t(testi.fine)}
        </button>
      )}
    </section>
  );
}

function Giorno({ c, v }: { c: Collegamento; v: Vista }) {
  const t = usaT(dizionari);
  const lingua = usaLingua();
  const n = v.nomi.filter((x) => x.inGioco).length;
  const morti = v.mortiNotte;
  const ruoloDi = (p: number) => {
    const r = v.nomi.find((x) => x.posto === p)?.ruolo;
    return r ? ` ${t("eraRuolo", { ruolo: nomeRuolo(r, lingua, n) })}` : "";
  };
  return (
    <section className="schermata">
      <h2>{t("albaTitolo")}</h2>
      <p>
        {morti.length === 0
          ? t("albaNessuno")
          : morti.length === 1
            ? t("albaMorto", { nome: nomeDi(v, morti[0]) })
            : t("albaMorti", { nomi: elencoNomi(v, morti) })}
        {morti.map(ruoloDi).join("")}
      </p>
      <h3 className="lu-sottotitolo">{t("discussioneTitolo")}</h3>
      <p className="muted">{t("discussioneTesto")}</p>
      {v.host ? (
        <button className="btn primario" onClick={() => c.azione({ tipo: "avanti" })}>
          {t("vaiAlVoto")}
        </button>
      ) : (
        <p className="muted">{t("organizzatoreAvviaVoto")}</p>
      )}
    </section>
  );
}

function RiepilogoVoti({ v }: { v: Vista }) {
  const t = usaT(dizionari);
  const u = v.ultimoVoto;
  if (!u) return null;
  const elenco = Object.entries(u.conteggi)
    .sort((x, y) => y[1] - x[1])
    .map(([p, k]) => t("votiDi", { nome: nomeDi(v, Number(p)), voti: t("votoConteggio", { n: k }) }))
    .join(", ");
  return <p className="muted">{t("votiUltimoTurno", { elenco })}</p>;
}

function Voto({ c, v }: { c: Collegamento; v: Vista }) {
  const t = usaT(dizionari);
  const voto = v.voto;
  if (!voto) return null;
  const secondo = voto.turno === 2;
  const indiziato = v.io !== null && (v.indiziati ?? []).includes(v.io);
  return (
    <section className="schermata allineata">
      <h2>{secondo ? t("secondoTurno") : t("primoTurno")}</h2>
      {secondo && v.indiziati && <p>{t("arringheTesto", { nomi: elencoNomi(v, v.indiziati) }).split(".")[0]}.</p>}
      <p className="muted">{secondo ? t("votoSecondoTurnoNota") : t("votoPrimoTurnoNota")}</p>
      <p className="muted" role="status">
        {t("hannoVotato", { votato: voto.hannoVotato, totale: voto.totale })}
      </p>
      {voto.possoVotare ? (
        <div className="giocatori">
          {voto.candidati
            .filter((p) => p !== v.io)
            .map((p) => (
              <button
                key={p}
                className={`btn voto${voto.mioVoto === p ? " primario" : ""}`}
                aria-pressed={voto.mioVoto === p}
                onClick={() => c.azione({ tipo: "vota", posto: p })}
              >
                {nomeDi(v, p)}
              </button>
            ))}
        </div>
      ) : (
        <p className="muted">{indiziato && secondo ? t("nonVoti") : t("nonPartecipi")}</p>
      )}
      {voto.possoVotare && voto.mioVoto !== null && <p className="muted">{t("haiVotato", { nome: nomeDi(v, voto.mioVoto) })}</p>}
      {v.host && voto.mancanti && voto.mancanti.length > 0 && (
        <div className="mancanti">
          <p>{t("mancano")}</p>
          <ul className="elenco">
            {voto.mancanti.map((p) => (
              <li key={p}>
                <span>
                  {nomeDi(v, p)} {v.nomi.find((n) => n.posto === p)?.collegato ? "" : t("scollegatoSuffisso")}
                </span>
              </li>
            ))}
          </ul>
          <button className="btn" onClick={() => c.invia({ t: "sollecita" })}>
            {t("sollecita")}
          </button>
        </div>
      )}
    </section>
  );
}

function Arringhe({ c, v }: { c: Collegamento; v: Vista }) {
  const t = usaT(dizionari);
  const indiziati = v.indiziati ?? [];
  return (
    <section className="schermata">
      <h2>{t("arringheTitolo")}</h2>
      <p>{indiziati.length < 2 ? t("arringheUno", { a: nomeDi(v, indiziati[0]) }) : t("arringheTesto", { nomi: elencoNomi(v, indiziati) })}</p>
      {v.gufato !== null && <p className="muted">{t("arringheGufato", { nome: nomeDi(v, v.gufato) })}</p>}
      <RiepilogoVoti v={v} />
      {v.host ? (
        <button className="btn primario" onClick={() => c.azione({ tipo: "avanti" })}>
          {t("vaiSecondoTurno")}
        </button>
      ) : (
        <p className="muted">{t("organizzatoreSecondoTurno")}</p>
      )}
    </section>
  );
}

function Esito({ c, v }: { c: Collegamento; v: Vista }) {
  const t = usaT(dizionari);
  const lingua = usaLingua();
  const n = v.nomi.filter((x) => x.inGioco).length;
  const ruolo = v.nomi.find((x) => x.posto === v.eliminato)?.ruolo;
  return (
    <section className="schermata">
      <h2>{t("eliminatoTitolo", { nome: nomeDi(v, v.eliminato) })}</h2>
      {ruolo && <p>{t("eraRuolo", { ruolo: nomeRuolo(ruolo, lingua, n) })}</p>}
      <RiepilogoVoti v={v} />
      {v.host ? (
        <button className="btn primario" onClick={() => c.azione({ tipo: "avanti" })}>
          {v.prossima === "fine" ? t("vediRisultato") : t("scendeNotte")}
        </button>
      ) : (
        <p className="muted">{t("organizzatoreProsegue")}</p>
      )}
    </section>
  );
}

function Fine({ c, v }: { c: Collegamento; v: Vista }) {
  const t = usaT(dizionari);
  const lingua = usaLingua();
  const n = v.nomi.filter((x) => x.inGioco).length;
  const vincitore = v.vincitore;
  useEffect(() => {
    if (vincitore) suonoFine(vincitore === "lupi" ? "lupi" : "villaggio");
  }, [vincitore]);
  return (
    <section className="schermata">
      <h2>{vincitore === "villaggio" ? t("vinceVillaggio") : vincitore === "criceto" ? t("vinceCriceto") : t("vinconoLupi")}</h2>
      {/* Com'è finita: il linciato dell'ultimo voto, oppure i morti dell'ultima notte. */}
      {v.eliminato !== null ? (
        <p className="muted">{t("eliminatoOnline", { nome: nomeDi(v, v.eliminato) })}</p>
      ) : (
        v.mortiNotte.length > 0 && (
          <p className="muted">{v.mortiNotte.length === 1 ? t("albaMorto", { nome: nomeDi(v, v.mortiNotte[0]) }) : t("albaMorti", { nomi: elencoNomi(v, v.mortiNotte) })}</p>
        )
      )}
      <p>{t("vincitoriElenco", { nomi: elencoNomi(v, v.vincitori) })}</p>
      <h3 className="lu-sottotitolo">{t("ruoliFinali")}</h3>
      <ul className="elenco-ruoli">
        {v.nomi
          .filter((x) => x.inGioco)
          .map((x) => (
            <li key={x.posto} className={x.vivo ? "" : "morto"}>
              {t("ruoloDi", { nome: x.nome, ruolo: x.ruolo ? nomeRuolo(x.ruolo, lingua, n) : "" })}
            </li>
          ))}
      </ul>
      {v.host ? (
        <button className="btn primario" onClick={() => c.azione({ tipo: "nuova" })}>
          {t("nuovaStessaSala")}
        </button>
      ) : (
        <p className="muted">{t("altraPartita")}</p>
      )}
    </section>
  );
}
