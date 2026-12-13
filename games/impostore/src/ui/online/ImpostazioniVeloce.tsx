import { NOME_LINGUA, leggiLingua, usaT, type Lingua } from "@gdt/i18n";
import type { ImpostazioniVeloce } from "@gdt/collegamento";
import { dizionari } from "../../locales";
import { categorie, lingueParole, nomeCategoria, impostoriMassimi, POSTI_VELOCE, type Categoria } from "../../online";

/** Cosa sceglie chi apre una stanza veloce; senza impostori scelti (`null`) li decide l'avvio in base a quanti partono. */
export interface ConfigApertura {
  categoria: Categoria | "casuale";
  /** null = automatico. */
  numImpostori: number | null;
  lingua: Lingua;
  votiVisibili: boolean;
  indiziScritti: boolean;
}

function Campi({ config, cambia }: { config: ConfigApertura; cambia: (c: ConfigApertura) => void }) {
  const t = usaT(dizionari);
  return (
    <>
      <label className="campo">
        {t("numImpostori")}
        <select
          value={config.numImpostori ?? ""}
          onChange={(e) => cambia({ ...config, numImpostori: e.target.value === "" ? null : Number(e.target.value) })}
        >
          <option value="">{t("impostoriAutomatico")}</option>
          {Array.from({ length: impostoriMassimi(POSTI_VELOCE.max) }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <span className="suggerimento">{t("impostoriAutomatici")}</span>
      </label>
      <label className="campo">
        {t("linguaParole")}
        <select value={config.lingua} onChange={(e) => cambia({ ...config, lingua: e.target.value as Lingua })}>
          {lingueParole.map((l) => (
            <option key={l} value={l}>
              {NOME_LINGUA[l]}
            </option>
          ))}
        </select>
      </label>
      <label className="campo">
        {t("categoria")}
        <select value={config.categoria} onChange={(e) => cambia({ ...config, categoria: e.target.value as Categoria | "casuale" })}>
          <option value="casuale">{t("categoriaCasuale")}</option>
          {categorie.map((k) => (
            <option key={k} value={k}>
              {nomeCategoria(k, config.lingua)}
            </option>
          ))}
        </select>
      </label>
      <label className="spunta">
        <input type="checkbox" checked={config.votiVisibili} onChange={(e) => cambia({ ...config, votiVisibili: e.target.checked })} />
        {t("votiInDiretta")}
      </label>
      <label className="spunta">
        <input type="checkbox" checked={config.indiziScritti} onChange={(e) => cambia({ ...config, indiziScritti: e.target.checked })} />
        {t("indiziScritti")}
      </label>
    </>
  );
}

/** Le stesse impostazioni di «Crea la partita». */
export const impostazioniVeloce: ImpostazioniVeloce<ConfigApertura> = {
  iniziale: { categoria: "casuale", numImpostori: null, lingua: leggiLingua(), votiVisibili: true, indiziScritti: true },
  disegna: (config, cambia) => <Campi config={config} cambia={cambia} />,
};
