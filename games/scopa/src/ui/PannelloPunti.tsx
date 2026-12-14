import { CartaGrafica, ordinaPerSeme } from "@gdt/carte";
import { usaT } from "@gdt/i18n";
import { dizionari } from "../locales";
import type { Vista } from "../online";
import { nomeSquadra } from "./Riepilogo";

/**
 * Il riepilogo dei punti durante il round, aperto dal pulsante «i». Una colonna per giocatore (io, il compagno, gli
 * avversari) con carte, denari, settebello, primiera provvisoria e scope: sono conteggi, non svelano quali carte sono.
 * Le carte prese si vedono solo con `config.preseVisibili` (allora il server manda `preseTutti`); altrimenti ognuno
 * vede soltanto le proprie (`miePrese`) e quelle degli altri si scoprono nel riepilogo di fine round.
 * Stesso schema della tabella di fine round (`Riepilogo`), stesse classi.
 */
export function PannelloPunti({ v }: { v: Vista }) {
  const t = usaT(dizionari);
  const io = v.nomi.find((n) => n.posto === v.io);
  if (!io) return null;
  const altri = v.nomi.filter((n) => n.posto !== v.io);
  const colonne = [io, ...altri.filter((n) => n.squadra === v.miaSquadra), ...altri.filter((n) => n.squadra !== v.miaSquadra)];
  const visibili = v.preseTutti !== null;
  const carteDi = (posto: number) => (posto === v.io ? v.miePrese : (v.preseTutti?.[posto - 1] ?? []));
  return (
    <div className="sc-pannello-punti">
      <p className="muted">{t(visibili ? "puntiProvvisoriAiutoVisibili" : "puntiProvvisoriAiuto")}</p>
      <table className="sc-tabella" aria-label={t("puntiProvvisoriAria")}>
        <thead>
          <tr>
            <th scope="col">{t("voce")}</th>
            {colonne.map((n) => (
              <th key={n.posto} scope="col">
                {n.posto === v.io ? t("tu") : n.nome}
                {n.posto !== v.io && n.squadra === v.miaSquadra && <span className="sc-pari">{t("compagno")}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t("voce_carte")}</th>
            {colonne.map((n) => (
              <td key={n.posto}>{n.prese}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">{t("voce_denari")}</th>
            {colonne.map((n) => (
              <td key={n.posto}>{n.denari}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">{t("voce_settebello")}</th>
            {colonne.map((n) => (
              <td key={n.posto}>{n.settebello ? t("si") : t("no")}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">{t("voce_primiera")}</th>
            {colonne.map((n) => (
              <td key={n.posto}>{n.primiera === null ? t("nulla") : n.primiera}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">{t("voce_scope")}</th>
            {colonne.map((n) => (
              <td key={n.posto}>{n.scope}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="sc-altro muted">
        {t("puntiPartitaRiga", { a: nomeSquadra(t, v, 0), pa: v.punti[0], b: nomeSquadra(t, v, 1), pb: v.punti[1], soglia: v.config.soglia })}
      </p>
      {(visibili ? colonne : [io]).map((n) => {
        const carte = carteDi(n.posto);
        return (
          <div key={n.posto} className="sc-prese-di">
            <h4>{n.posto === v.io ? t("miePreseTitolo", { n: carte.length }) : `${t("preseDi", { nome: n.nome })} (${carte.length})`}</h4>
            {carte.length === 0 ? (
              <p className="muted">{t(n.posto === v.io ? "nessunaPresaAncora" : "nessunaPresaAltro")}</p>
            ) : (
              <ul className="sc-prese-lista">
                {ordinaPerSeme(carte).map((c) => (
                  <li key={c.id}>
                    <CartaGrafica carta={c} dimensione="mini" />
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
