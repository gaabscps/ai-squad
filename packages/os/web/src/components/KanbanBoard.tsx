import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { FeatureWithProject } from "../lib/kanbanFeatures";
import { bucketFeaturesByColumn } from "../lib/kanbanFeatures";
import type { SpecWithProject } from "../lib/kanban";
import { COLUMN_KEYS, type ColumnKey } from "../lib/kanbanObserved";
import { FeatureCard, type FeatureActionMsg } from "./FeatureCard";

// Mapa de coluna → state que soltar um card ali dispara (mesma mensagem que os
// botões do FeatureCard emitem). "attention" fica de fora de propósito: essa
// coluna é derivada de atenção, não é um estado que se possa arrastar pra dentro.
const DROP_STATE: Partial<Record<ColumnKey, "open" | "awaiting_deploy" | "done">> = {
  running: "open",
  deploy: "awaiting_deploy",
  done: "done",
};

/**
 * O kanban: agrupa os itens (já filtrados pelo Board) por coluna e renderiza as 3
 * colunas na ordem de COLUMN_DEFS. Não conhece filtro/busca — recebe a lista
 * pronta. onSelectSession sobe pro Board abrir o drawer; onFeatureAction desce
 * até o FeatureCard pra correção manual (mover sessão, marcar entregue) e também
 * é chamada quando um card é arrastado e solto numa coluna que aceita drop.
 */
export function KanbanBoard({
  items,
  onSelectSession,
  onFeatureAction,
  knownFeaturesByProject,
}: {
  items: FeatureWithProject[];
  onSelectSession: (s: SpecWithProject) => void;
  onFeatureAction?: (msg: FeatureActionMsg) => void;
  knownFeaturesByProject?: Map<string, { id: string; name: string }[]>;
}) {
  const { t } = useTranslation("board");
  const buckets = bucketFeaturesByColumn(items);
  const [dragOverCol, setDragOverCol] = useState<ColumnKey | null>(null);

  return (
    <div className="kboard">
      {COLUMN_KEYS.map((col) => {
        const dropState = DROP_STATE[col];
        return (
          <section
            className={`kcol${dragOverCol === col ? " kcol-dragover" : ""}`}
            data-col={col}
            key={col}
            onDragOver={dropState ? (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } : undefined}
            onDragEnter={dropState ? (e) => { e.preventDefault(); setDragOverCol(col); } : undefined}
            onDragLeave={dropState ? () => setDragOverCol((cur) => (cur === col ? null : cur)) : undefined}
            onDrop={dropState ? (e) => {
              e.preventDefault();
              setDragOverCol(null);
              if (!onFeatureAction) return;
              const raw = e.dataTransfer.getData("application/json");
              if (!raw) return;
              try {
                const { projectId, featureId } = JSON.parse(raw) as { projectId: string; featureId: string };
                onFeatureAction({ type: "feature:setDelivery", projectId, featureId, state: dropState });
              } catch {
                // payload malformado (drag de fora do board, ex.: texto arrastado) — ignora
              }
            } : undefined}
          >
            <header className="kcol-head">
              <span className="kcol-dot" />
              <span className="kcol-label">{t(`column.${col}` as const)}</span>
              <span className="kcol-count">{buckets[col].length}</span>
            </header>
            {buckets[col].length === 0 ? (
              <p className="kcol-empty">{t("column.empty")}</p>
            ) : (
              buckets[col].map((it) => (
                <FeatureCard
                  key={`${it.projectId}/${it.feature.id}`}
                  item={it}
                  onSelectSession={onSelectSession}
                  onFeatureAction={onFeatureAction}
                  knownFeatures={knownFeaturesByProject?.get(it.projectId) ?? []}
                />
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}
