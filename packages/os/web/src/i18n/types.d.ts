/**
 * Ensina ao TypeScript as chaves reais de tradução (declaration merging na
 * tipagem do próprio i18next). A partir daqui, `t("board:topbar.view.kanbn")`
 * é erro de compilação e o editor autocompleta as chaves.
 *
 * A referência é pt-BR, a fonte da verdade das chaves.
 */
import "i18next";
import type { resources } from "./resources";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: (typeof resources)["pt-BR"];
    returnNull: false;
  }
}
