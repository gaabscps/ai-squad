/**
 * Os seis namespaces de tradução, agrupados por idioma.
 *
 * pt-BR é a FONTE DA VERDADE das chaves: elas nascem lá e en-US é derivado.
 * O teste de paridade (i18n.test.ts) usa pt-BR como referência.
 */
import ptCommon from "./locales/pt-BR/common.json";
import ptDomain from "./locales/pt-BR/domain.json";
import ptBoard from "./locales/pt-BR/board.json";
import ptOverview from "./locales/pt-BR/overview.json";
import ptDrawer from "./locales/pt-BR/drawer.json";
import ptFolders from "./locales/pt-BR/folders.json";

import enCommon from "./locales/en-US/common.json";
import enDomain from "./locales/en-US/domain.json";
import enBoard from "./locales/en-US/board.json";
import enOverview from "./locales/en-US/overview.json";
import enDrawer from "./locales/en-US/drawer.json";
import enFolders from "./locales/en-US/folders.json";

export const NAMESPACES = ["common", "domain", "board", "overview", "drawer", "folders"] as const;

export type Namespace = (typeof NAMESPACES)[number];

export const resources = {
  "pt-BR": {
    common: ptCommon,
    domain: ptDomain,
    board: ptBoard,
    overview: ptOverview,
    drawer: ptDrawer,
    folders: ptFolders,
  },
  "en-US": {
    common: enCommon,
    domain: enDomain,
    board: enBoard,
    overview: enOverview,
    drawer: enDrawer,
    folders: enFolders,
  },
} as const;
