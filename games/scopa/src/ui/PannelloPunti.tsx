import { CartaGrafica, ordinaPerSeme } from "@gdt/carte";
import { usaT } from "@gdt/i18n";
import { dizionari } from "../locales";
import { primiera } from "../punti";
import { SETTEBELLO, SEME_DENARI } from "../regole";
import type { Vista } from "../online";
import { nomeSquadra } from "./Riepilogo";

/**
 * Il riepilogo dei punti durante il round, aperto dal pulsante «i». Mostra solo ciò che si può sapere: le MIE prese
 * (carte, denari, settebello, primiera, scope) e dell'altro, a lato, quante carte ha preso e le scope. Le prese altrui
 * restano coperte fino al riepilogo di fine round, come al tavolo; per questo non c'è il confronto «chi prende il punto».
 * Stesso schema della tabella di fine round (`Riepilogo`), stesse classi.
 */
export function PannelloPunti({ v }: { v: Vista }) {
  const t = usaT(dizionari);
  const io = v.nomi.find((n) => n.posto === v.io);
  if (!io) return null;
  const mie = v.miePrese;
  const denari = mie.filter((c) => c.seme === SEME_DENARI).length;
  const settebello = mie.some((c) => c.seme === SETTEBELLO.seme && c.valore === SETTEBELLO.valore);
  const prim = primiera(mie);
  const altri = v.nomi.filter((n) => n.posto !== v.io && n.squadra !== v.miaSquadra);
  const compagni = v.nomi.filter((n) => n.posto !== v.io && n.squadra === v.miaSquadra);
  return (
    <div className="sc-pannello-punti">
      <p className="muted">{t("puntiProvvisoriAiuto")}</p>
      <table className="sc-tabella" aria-label={t("puntiProvvisoriAria")}>
        <thead>
          <tr>
            <th scope="col">{t("voce")}</th>
            <th scope="col">{t("tu")}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t("voce_carte")}</th>
            <td>{mie.length}</td>
          </tr>
          <tr>
            <th scope="row">{t("voce_denari")}</th>
            <td>{denari}</td>
          </tr>
          <tr>
            <th scope="row">{t("voce_settebello")}</th>
            <td>{settebello ? t("si") : t("no")}</td>
          </tr>
          <tr>
            <th scope="row">{t("voce_primiera")}</th>
            <td>{prim === null ? t("nulla") : prim}</td>
          </tr>
          <tr>
            <th scope="row">{t("voce_scope")}</th>
            <td>{io.scope}</td>
          </tr>
        </tbody>
      </table>
      {[...compagni, ...altri].map((n) => (
        <p key={n.posto} className="sc-altro">
          <strong>{n.nome}</strong>
          {n.squadra === v.miaSquadra ? ` (${t("compagno")})` : ""}: {t("preseN", { n: n.prese })} · {t("scopeN", { n: n.scope })}
        </p>
      ))}
      <p className="sc-altro muted">
        {t("puntiPartitaRiga", { a: nomeSquadra(t, v, 0), pa: v.punti[0], b: nomeSquadra(t, v, 1), pb: v.punti[1], soglia: v.config.soglia })}
      </p>
      <h4>{t("miePreseTitolo", { n: mie.length })}</h4>
      {mie.length === 0 ? (
        <p className="muted">{t("nessunaPresaAncora")}</p>
      ) : (
        <ul className="sc-prese-lista">
          {ordinaPerSeme(mie).map((c) => (
            <li key={c.id}>
              <CartaGrafica carta={c} dimensione="mini" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
