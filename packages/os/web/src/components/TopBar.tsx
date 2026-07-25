import { useTranslation } from "react-i18next";
import { LocaleSwitcher } from "./LocaleSwitcher";

/**
 * Barra superior: marca + pílula de conexão + busca + toggle Overview|Kanban|Tabela|Arquivadas
 * + botão Pastas + seletor de idioma. Sem estado próprio; recebe tudo via props/callbacks.
 */
export type ViewMode = "overview" | "kanban" | "table" | "archived";

export function TopBar({
  connected,
  query,
  onQuery,
  view,
  onView,
  onOpenFolderManager,
}: {
  connected: boolean;
  query: string;
  onQuery: (q: string) => void;
  view: ViewMode;
  onView: (v: ViewMode) => void;
  onOpenFolderManager?: () => void;
}) {
  const { t } = useTranslation("board");

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" />
        ai-squad-os
      </div>
      <span className={`conn conn-${connected ? "up" : "down"}`}>
        {connected ? t("topbar.connection.up") : t("topbar.connection.down")}
      </span>
      <input
        className="search"
        type="search"
        placeholder={t("topbar.search.placeholder")}
        value={query}
        onChange={(e) => onQuery(e.target.value)}
      />
      <button
        type="button"
        className="topbar-folders-btn"
        onClick={() => onOpenFolderManager?.()}
      >
        {t("topbar.folders.cta")}
      </button>
      <div className="seg" role="group" aria-label={t("topbar.view.aria")}>
        <button
          type="button"
          className={view === "overview" ? "on" : ""}
          onClick={() => onView("overview")}
        >
          {t("topbar.view.overview")}
        </button>
        <button
          type="button"
          className={view === "kanban" ? "on" : ""}
          onClick={() => onView("kanban")}
        >
          {t("topbar.view.kanban")}
        </button>
        <button
          type="button"
          className={view === "table" ? "on" : ""}
          onClick={() => onView("table")}
        >
          {t("topbar.view.table")}
        </button>
        <button
          type="button"
          className={view === "archived" ? "on" : ""}
          onClick={() => onView("archived")}
        >
          {t("topbar.view.archived")}
        </button>
      </div>
      <LocaleSwitcher />
    </header>
  );
}
