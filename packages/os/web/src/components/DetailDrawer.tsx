import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { SpecWithProject } from "../lib/kanbanObserved";
import { attentionReason, columnForSpec } from "../lib/kanbanObserved";
import { useFormat } from "../useFormat";
import { useDomainLabels } from "../i18n/useDomainLabels";
import { useStory } from "../useStory";
import { exportHref } from "../lib/exportUrl";
import { PhaseBar } from "./PhaseBar";
import { PhaseJourney } from "./PhaseJourney";
import { StatusBadge } from "./StatusBadge";
import { Timeline } from "./Timeline";
import { TaskItem } from "./TaskItem";
import { AttentionPanel } from "./AttentionPanel";
import { SpecJobIndicator } from "./SpecJobIndicator";
import { SpecSummaryBlock } from "./SpecSummaryBlock";
import { DeliveryReportBlock } from "./DeliveryReportBlock";
import { MarkdownViewer } from "./MarkdownViewer";
import { ObservedTimeline } from "./ObservedTimeline";
import { SessionNarrative } from "./SessionNarrative";
import { ProductSummary } from "./ProductSummary";

export function DetailDrawer({
  item,
  onClose,
}: {
  item: SpecWithProject | null;
  onClose: () => void;
}) {
  // Hooks ANTES de qualquer return condicional (Regras dos Hooks): a gaveta é
  // sempre montada e renderiza null quando item é null; chamar useState após o
  // early-return mudaria a contagem de hooks entre renders e quebraria o React.
  const [viewer, setViewer] = useState<{ path: string; title: string } | null>(null);
  const closeViewer = useCallback(() => setViewer(null), []);
  const { t } = useTranslation("drawer");
  const { t: tCommon } = useTranslation("common");
  const { fmtTokens, fmtUsd, fmtDate, fmtDurationBetween } = useFormat();
  const labels = useDomainLabels();
  const story = useStory(item?.spec ?? null);

  if (!item) return null;

  const { spec, projectId, projectName, projectPath } = item;
  const openFile = (path: string, title: string) => setViewer({ path, title });
  const reason = attentionReason(spec);
  const tok = spec.cost.tokens;
  const obs = spec.observed;
  const terminal = spec.status === "done" || spec.status === "abandoned";

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <aside
        className="drawer"
        role="dialog"
        aria-label={t("head.aria", { spec: spec.id })}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="drawer-head">
          <span className="drawer-id">{spec.id}</span>
          {obs ? (
            <span className="drawer-proj">
              {projectName} · <span className="obs-pill">{t("head.observed")}</span>
            </span>
          ) : (
            <span className="drawer-proj">
              {projectName} · {spec.squad.toUpperCase()}
            </span>
          )}
          <StatusBadge spec={spec} />
          <SpecJobIndicator projectId={projectId} specId={spec.id} />
          <a
            className="drawer-export"
            href={exportHref(projectId, spec.id)}
            target="_blank"
            rel="noopener noreferrer"
            title={t("head.fullscreenTitle")}
          >
            {t("head.fullscreen")}
          </a>
          <button
            type="button"
            className="drawer-close"
            aria-label={t("head.close")}
            onClick={onClose}
          >
            ✕
          </button>
        </header>

        <h2 className="drawer-title">{spec.title}</h2>

        <p className="drawer-story" data-testid="drawer-story">{story}</p>

        {reason && (
          <div className={`drawer-why why-${reason.kind}`}>{labels.attention(reason)}</div>
        )}

        {columnForSpec(spec) === "attention" && (
          <AttentionPanel projectId={projectId} specId={spec.id} />
        )}

        {/* ── Observed-only sections ─────────────────────────────────── */}
        {obs && (
          <>
            <section className="obs-facts" data-testid="obs-facts">
              <div className="obs-fact obs-fact-cost">
                <span className="obs-fact-value">
                  {spec.cost.totalCostUsd !== null
                    ? fmtUsd(spec.cost.totalCostUsd)
                    : tCommon("cost.tokens", { amount: fmtTokens(spec.cost.totalTokens) })}
                </span>
                {spec.cost.source === "partial" && (terminal ? (
                  <span className="cost-uncaptured" title={t("facts.uncapturedTitle")}>{tCommon("cost.uncaptured")}</span>
                ) : (
                  <span className="cost-preliminary" title={t("facts.preliminaryTitle")}>{t("facts.preliminary")}</span>
                ))}
              </div>
              {spec.cost.totalCostUsd !== null && (
                <div className="obs-fact">
                  <span className="obs-fact-label">{t("facts.tokens")}</span>
                  <span className="obs-fact-value mono">{fmtTokens(spec.cost.totalTokens)}</span>
                </div>
              )}
              <div className="obs-fact">
                <span className="obs-fact-label">{t("facts.openedAt")}</span>
                <span className="obs-fact-value mono">{fmtDate(obs.createdAt)}</span>
              </div>
              {obs.closedAt && (
                <div className="obs-fact">
                  <span className="obs-fact-label">{t("facts.closedAt")}</span>
                  <span className="obs-fact-value mono">{fmtDate(obs.closedAt)}</span>
                </div>
              )}
              {fmtDurationBetween(obs.createdAt, obs.closedAt) && (
                <div className="obs-fact">
                  <span className="obs-fact-label">{t("facts.duration")}</span>
                  <span className="obs-fact-value mono">{fmtDurationBetween(obs.createdAt, obs.closedAt)}</span>
                </div>
              )}
              {spec.cost.reportPath && (
                <a
                  className="obs-fact-report"
                  href={`/file?path=${encodeURIComponent(spec.cost.reportPath)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  report.html →
                </a>
              )}
            </section>

            {obs.driftFlags.length > 0 && (
              <p className="obs-drift">{t("facts.drift")}</p>
            )}

            <h4 className="drawer-section">{t("section.timeline")}</h4>
            <ObservedTimeline
              markers={obs.markers}
              workType={obs.workType}
              onOpenRef={(ref) => openFile(`${projectPath}/${ref}`, ref)}
            />
            {obs.workType === "product" ? (
              <>
                <h4 className="drawer-section">{t("section.productSummary")}</h4>
                <ProductSummary projectId={projectId} specId={spec.id} />
              </>
            ) : (
              <>
                <h4 className="drawer-section">{t("section.narrative")}</h4>
                <SessionNarrative projectId={projectId} specId={spec.id} observed={obs} />
              </>
            )}
          </>
        )}

        {/* ── SDD-only sections (hidden for observed) ────────────────── */}
        {!obs && (
          <>
            <SpecSummaryBlock
              projectId={projectId}
              specId={spec.id}
              specPath={spec.specPath ?? null}
            />

            <h4 className="drawer-section">{t("section.deliveryReport")}</h4>
            <DeliveryReportBlock report={spec.deliveryReport} onOpenFile={openFile} />

            <h4 className="drawer-section">{t("section.phases")}</h4>
            <PhaseBar spec={spec} />

            <h4 className="drawer-section">{t("section.costJourney")}</h4>
            <PhaseJourney cost={spec.cost} />

            {spec.cost.reportPath && (
              <a
                className="drawer-cost-report"
                href={`/file?path=${encodeURIComponent(spec.cost.reportPath)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                report.html →
              </a>
            )}

            <h4 className="drawer-section">{t("tasks.title")}</h4>
            <ul className="drawer-tasks">
              {spec.tasks.length === 0 && (
                <li className="drawer-tasks-empty">{t("tasks.empty")}</li>
              )}
              {spec.tasks.map((task) => (
                <TaskItem key={task.id} task={task} projectId={projectId} specId={spec.id} />
              ))}
            </ul>
          </>
        )}

        {/* ── Cost section — present in BOTH modes ──────────────────── */}
        <h4 className="drawer-section">{t("cost.title")}</h4>
        <div className="drawer-cost">
          <span className="drawer-cost-usd">{fmtUsd(spec.cost.totalCostUsd)}</span>
          <span className="mono drawer-cost-tok">
            {tCommon("cost.tokens", { amount: fmtTokens(spec.cost.totalTokens) })}
          </span>
          {spec.cost.partial && <span className="cost-partial">{t("cost.partial")}</span>}
          {spec.cost.source === "partial" && (
            <span className="cost-preliminary" title={t("facts.preliminaryTitle")}>
              {t("facts.preliminary")}
            </span>
          )}
        </div>
        <dl className="drawer-cost-breakdown mono">
          <div>
            <dt>{t("cost.input")}</dt>
            <dd>{fmtTokens(tok.input)}</dd>
          </div>
          <div>
            <dt>{t("cost.output")}</dt>
            <dd>{fmtTokens(tok.output)}</dd>
          </div>
          <div>
            <dt>{t("cost.cacheRead")}</dt>
            <dd>{fmtTokens(tok.cacheRead)}</dd>
          </div>
          <div>
            <dt>{t("cost.cacheCreation")}</dt>
            <dd>{fmtTokens(tok.cacheCreation)}</dd>
          </div>
        </dl>

        {spec.cost.source === "report" && spec.cost.byPhase && (
          <dl className="drawer-cost-phases mono">
            <div>
              <dt>planning</dt>
              <dd>{fmtUsd(spec.cost.byPhase.planning)}</dd>
            </div>
            <div>
              <dt>orchestration</dt>
              <dd>{fmtUsd(spec.cost.byPhase.orchestration)}</dd>
            </div>
            <div>
              <dt>implementation</dt>
              <dd>{fmtUsd(spec.cost.byPhase.implementation)}</dd>
            </div>
          </dl>
        )}

        {/* ── SDD-only: Timeline placed AFTER cost (legacy order) ─────── */}
        {!obs && (
          <>
            <h4 className="drawer-section">{t("section.timeline")}</h4>
            <Timeline spec={spec} projectPath={projectPath} onOpenFile={openFile} />
          </>
        )}

        {/* DeliveryReportBlock for observed sessions too (null-safe; chronicler is future work) */}
        {obs && spec.deliveryReport && (
          <>
            <h4 className="drawer-section">{t("section.deliveryReport")}</h4>
            <DeliveryReportBlock report={spec.deliveryReport} onOpenFile={openFile} />
          </>
        )}

        <MarkdownViewer
          path={viewer?.path ?? null}
          title={viewer?.title ?? ""}
          onClose={closeViewer}
        />
      </aside>
    </div>
  );
}
