import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { FeatureWithProject } from "../lib/kanbanFeatures";
import type { SpecWithProject } from "../lib/kanban";
import { StatusBadge } from "./StatusBadge";
import { useFormat } from "../useFormat";

// Mensagem de correção manual enviada ao servidor via WS (Task 6: feature:*).
export interface FeatureActionMsg {
  type: "feature:assign" | "feature:markDone" | "feature:setDelivery" | "feature:rename";
  projectId: string;
  sessionId?: string;
  featureId?: string | null;
  done?: boolean;
  state?: "open" | "awaiting_deploy" | "done";
  name?: string;
}

// Linha de sessão expandida com o controle "mover para outra feature".
function SessionRow({
  s,
  projectId,
  knownFeatures,
  currentFeatureId,
  onSelectSession,
  onFeatureAction,
}: {
  s: SpecWithProject;
  projectId: string;
  knownFeatures: { id: string; name: string }[];
  currentFeatureId: string;
  onSelectSession: (s: SpecWithProject) => void;
  onFeatureAction?: (msg: FeatureActionMsg) => void;
}) {
  const { t } = useTranslation("board");
  const [moving, setMoving] = useState(false);
  const targets = knownFeatures.filter((kf) => kf.id !== currentFeatureId);

  return (
    <li>
      <button type="button" className="fcard-session" onClick={() => onSelectSession(s)}>
        <span className="fcard-session-id">{s.spec.id}</span>
        <span className="fcard-session-title">{s.spec.title}</span>
        <StatusBadge spec={s.spec} />
      </button>
      {onFeatureAction && (
        moving ? (
          <select
            aria-label={t("card.move.aria", { session: s.spec.id })}
            defaultValue=""
            onChange={(e) => {
              const value = e.target.value;
              const featureId = value === "__none__" ? null : value;
              onFeatureAction({ type: "feature:assign", projectId, sessionId: s.spec.id, featureId });
              setMoving(false);
            }}
          >
            <option value="" disabled>{t("card.move.placeholder")}</option>
            {targets.map((kf) => (
              <option key={kf.id} value={kf.id}>{kf.name}</option>
            ))}
            <option value="__none__">{t("card.move.none")}</option>
          </select>
        ) : (
          <button
            type="button"
            aria-label={t("card.actions.moveAria", { session: s.spec.id })}
            onClick={() => setMoving(true)}
          >
            {t("card.actions.move")}
          </button>
        )
      )}
    </li>
  );
}

/**
 * Card de feature no kanban: header (nome, key, tags), métricas agregadas
 * (sessões fechadas/total, custo somado, atenção) e lista expansível das
 * sessões-membro — clicar numa sessão abre o drawer existente.
 */
export function FeatureCard({
  item,
  onSelectSession,
  onFeatureAction,
  knownFeatures = [],
}: {
  item: FeatureWithProject;
  onSelectSession: (s: SpecWithProject) => void;
  onFeatureAction?: (msg: FeatureActionMsg) => void;
  knownFeatures?: { id: string; name: string }[];
}) {
  const { t } = useTranslation("board");
  const { t: tCommon } = useTranslation("common");
  const { fmtUsd, fmtTokens } = useFormat();
  const [open, setOpen] = useState(false);
  const f = item.feature;
  const cost =
    f.cost.totalCostUsd !== null ? fmtUsd(f.cost.totalCostUsd)
    : f.cost.totalTokens > 0 ? t("card.tokens", { amount: fmtTokens(f.cost.totalTokens) })
    : null;

  const draggableCard = Boolean(onFeatureAction) && f.status !== "needs_attention";

  return (
    <article
      className={`fcard${f.status === "needs_attention" ? " fcard-attention" : ""}${draggableCard ? " fcard-draggable" : ""}`}
      draggable={draggableCard}
      onDragStart={(e) => {
        e.dataTransfer.setData("application/json", JSON.stringify({ projectId: item.projectId, featureId: f.id }));
        e.dataTransfer.effectAllowed = "move";
      }}
    >
      <button type="button" className="fcard-head" onClick={() => setOpen((v) => !v)}
        aria-expanded={open}>
        <span className="fcard-name">{f.name}</span>
        {f.key && <span className="fcard-key">{f.key}</span>}
        {f.orphan && <span className="fcard-tag">{t("card.tag.orphan")}</span>}
        {f.jira?.status && <span className="fcard-jira">{f.jira.status}</span>}
        {f.status === "awaiting_deploy" && <span className="fcard-tag">{t("card.tag.awaitingDeploy")}</span>}
        {f.status === "done" && f.doneSource && (
          <span className="fcard-tag">
            {t("card.tag.delivered", {
              source: t(f.doneSource === "jira" ? "card.deliverySource.jira" : "card.deliverySource.manual"),
            })}
          </span>
        )}
      </button>
      <div className="fcard-meta">
        <span>
          {t("card.sessions", {
            closed: f.delivery.sessionsClosed,
            count: f.delivery.sessionsTotal,
          })}
        </span>
        {cost && <span>{cost}{f.cost.incomplete ? ` ${tCommon("value.partial")}` : ""}</span>}
        {f.attention.count > 0 && (
          <span className="fcard-attention-count">
            {t("card.attentionCount", { count: f.attention.count })}
          </span>
        )}
        {f.status === "idle" && <span className="fcard-hint">{t("card.hint.idle")}</span>}
        {onFeatureAction && f.status !== "awaiting_deploy" && f.status !== "done" && (
          <button type="button" className="fcard-action"
            onClick={() => onFeatureAction({ type: "feature:setDelivery", projectId: item.projectId, featureId: f.id, state: "awaiting_deploy" })}>
            {t("card.actions.markAwaitingDeploy")}
          </button>
        )}
        {onFeatureAction && f.status !== "done" && (
          <button type="button" className="fcard-action"
            onClick={() => onFeatureAction({ type: "feature:setDelivery", projectId: item.projectId, featureId: f.id, state: "done" })}>
            {t("card.actions.markDone")}
          </button>
        )}
        {onFeatureAction && (f.status === "awaiting_deploy" || f.status === "done") && (
          <button type="button" className="fcard-action"
            onClick={() => onFeatureAction({ type: "feature:setDelivery", projectId: item.projectId, featureId: f.id, state: "open" })}>
            {t("card.actions.reopen")}
          </button>
        )}
      </div>
      {open && (
        <ul className="fcard-sessions">
          {item.sessions.map((s) => (
            <SessionRow
              key={s.spec.id}
              s={s}
              projectId={item.projectId}
              knownFeatures={knownFeatures}
              currentFeatureId={f.id}
              onSelectSession={onSelectSession}
              onFeatureAction={onFeatureAction}
            />
          ))}
        </ul>
      )}
    </article>
  );
}
