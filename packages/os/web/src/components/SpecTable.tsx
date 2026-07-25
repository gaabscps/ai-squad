import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { SpecWithProject } from "../lib/kanbanObserved";
import { isDormant, DORMANT_AFTER_DAYS } from "../lib/kanbanObserved";
import { useFormat } from "../useFormat";
import { SpecJobIndicator } from "./SpecJobIndicator";
import { useDomainLabels } from "../i18n/useDomainLabels";

type SortKey = "project" | "id" | "status" | "phase" | "cost" | "activity";

function valueFor(item: SpecWithProject, key: SortKey): string | number {
  const s = item.spec;
  switch (key) {
    case "project":
      return item.projectName;
    case "id":
      return s.id;
    case "status":
      return s.status;
    case "phase":
      return s.phase;
    case "cost":
      return s.cost.totalCostUsd ?? -1; // sem dado vai pro fim no asc
    case "activity":
      return s.lastActivityAt ?? "";
  }
}

export function SpecTable({
  items,
  onSelect,
  featureNameBySession,
}: {
  items: SpecWithProject[];
  onSelect: (item: SpecWithProject) => void;
  featureNameBySession?: Map<string, string>;
}) {
  const { t } = useTranslation("board");
  const { t: tCommon } = useTranslation("common");
  const { fmtUsd, fmtTokens, fmtRelativeTime } = useFormat();
  const labels = useDomainLabels();
  const [sortKey, setSortKey] = useState<SortKey>("activity");
  const [asc, setAsc] = useState(false);

  const sorted = [...items].sort((a, b) => {
    const va = valueFor(a, sortKey);
    const vb = valueFor(b, sortKey);
    const cmp = va < vb ? -1 : va > vb ? 1 : 0;
    return asc ? cmp : -cmp;
  });

  const toggle = (key: SortKey) => {
    if (key === sortKey) setAsc((v) => !v);
    else {
      setSortKey(key);
      setAsc(true);
    }
  };

  // A ordenação usa a chave da coluna; o rótulo vem do namespace board.
  const cols: { key: SortKey; labelKey: string }[] = [
    { key: "project", labelKey: "table.col.project" },
    { key: "id", labelKey: "table.col.id" },
    { key: "status", labelKey: "table.col.status" },
    { key: "phase", labelKey: "table.col.mode" },
    { key: "cost", labelKey: "table.col.cost" },
    { key: "activity", labelKey: "table.col.activity" },
  ];

  const now = Date.now();

  return (
    <table className="spec-table">
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c.key}>
              <button type="button" onClick={() => toggle(c.key)}>
                {t(c.labelKey as never)}
                {sortKey === c.key ? (asc ? " ▲" : " ▼") : ""}
              </button>
            </th>
          ))}
          <th>{t("table.col.feature")}</th>
          <th>{t("table.col.title")}</th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((it) => (
          <tr
            key={`${it.projectId}/${it.spec.id}`}
            onClick={() => onSelect(it)}
            data-status={it.spec.status}
          >
            <td>{it.projectName}</td>
            <td className="mono">{it.spec.id}</td>
            <td>
              <span className={`status status-${it.spec.status}`}>
                {labels.specStatus(it.spec.status)}
              </span>
              {isDormant(it.spec, now) && (
                <span className="status-dormant" title={t("table.dormant.title", { count: DORMANT_AFTER_DAYS })}>
                  {t("table.dormant.label")}
                </span>
              )}
            </td>
            <td>{it.spec.observed ? t("table.mode.observed") : it.spec.phase}</td>
            <td className="mono">
              {it.spec.cost.totalCostUsd === null && it.spec.cost.source === "cost_report" ? (
                <span className="cost-unpriced">{tCommon("cost.unavailable")}</span>
              ) : (
                <>
                  {fmtUsd(it.spec.cost.totalCostUsd)} · {fmtTokens(it.spec.cost.totalTokens)}
                  {it.spec.cost.source === "partial" && (() => {
                    const rowTerminal = it.spec.status === "done" || it.spec.status === "abandoned";
                    return rowTerminal
                      ? <span className="cost-uncaptured"> · {tCommon("cost.uncaptured")}</span>
                      : <span className="cost-preliminary"> · {tCommon("cost.collecting")}</span>;
                  })()}
                </>
              )}
            </td>
            <td>{fmtRelativeTime(it.spec.lastActivityAt)}</td>
            <td className="feature-cell">
              {featureNameBySession?.get(`${it.projectId}/${it.spec.id}`) ?? "—"}
            </td>
            <td>
              {it.spec.title}
              <SpecJobIndicator projectId={it.projectId} specId={it.spec.id} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
