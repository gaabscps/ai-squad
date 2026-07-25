import { useTranslation } from "react-i18next";
import type { Spec, CostPhaseBreakdown } from "../../src/store/types";
import { useFormat } from "./useFormat";
import { useDomainLabels } from "./i18n/useDomainLabels";
import { visibleDecisions, visibleEvidence } from "./lib/observedTrail";

/**
 * A manchete do topo do drawer: uma frase de partes separadas por "·".
 *
 * Vive na camada de apresentação (e não em lib/) porque 100% do que faz é
 * formatar texto, e por isso precisa do idioma ativo. O status aparece no
 * FEMININO, concordando com "a sessão" (o badge usa o masculino, que concorda
 * com "o status") — dualidade intencional resolvida pelo contexto do i18next.
 */

const PHASE_PRIORITY: Array<keyof CostPhaseBreakdown> = [
  "planning",
  "orchestration",
  "implementation",
];

function dominantPhase(byPhase: CostPhaseBreakdown): string | null {
  let best: keyof CostPhaseBreakdown | null = null;
  let bestValue = -Infinity;

  for (const phase of PHASE_PRIORITY) {
    const v = byPhase[phase] ?? -Infinity;
    // strictly greater preserves priority order on ties (earlier phase wins)
    if (v > bestValue) {
      bestValue = v;
      best = phase;
    }
  }

  return best;
}

/**
 * Aceita null porque o drawer chama este hook ANTES do early-return de gaveta
 * fechada (Regras dos Hooks): sem spec não há manchete, e devolver "" evita
 * espalhar condicional pelo componente.
 */
export function useStory(spec: Spec | null, now: number = Date.now()): string {
  const { t } = useTranslation("drawer");
  const { t: tCommon } = useTranslation("common");
  const { fmtUsd, fmtTokens, fmtRelativeTime } = useFormat();
  const labels = useDomainLabels();

  if (!spec) return "";

  const { cost, tasks, status } = spec;

  // Sessão observada: manchete narrada — janela + contagens da trilha + custo.
  // O intent NÃO entra (o título do drawer/card já é o intent).
  if (spec.observed) {
    const obs = spec.observed;
    const terminal = status === "done" || status === "abandoned";
    const parts: string[] = [labels.specStatus(status)];

    if (!terminal && obs.createdAt && !Number.isNaN(Date.parse(obs.createdAt))) {
      parts.push(t("story.openedAgo", { when: fmtRelativeTime(obs.createdAt, now) }));
    }
    const nd = visibleDecisions(obs).length;
    if (nd > 0) parts.push(t("story.decisions", { count: nd }));
    const ne = visibleEvidence(obs).length;
    if (ne > 0) parts.push(t("story.verifications", { count: ne }));

    const tokens = tCommon("cost.tokens", { amount: fmtTokens(cost.totalTokens) });
    if (cost.totalCostUsd !== null) {
      parts.push(fmtUsd(cost.totalCostUsd));
      if (cost.source === "partial" && terminal) {
        parts.push(tCommon("cost.uncaptured"));
      }
    } else if (cost.source === "cost_report") {
      parts.push(`${tokens} · ${tCommon("cost.unavailable")}`);
    } else if (cost.totalTokens > 0) {
      parts.push(terminal
        ? `${tokens} · ${tCommon("cost.uncaptured")}`
        : `${tokens} ${tCommon("cost.collecting")}`);
    } else {
      parts.push(t("story.noCostYet"));
    }
    return parts.join(" · ");
  }

  // Sessão SDD (legado): status feminino + tarefas + custo.
  const statusLabel = labels.specStatus(status, "feminine");

  if (cost.source === "empty") {
    return `${statusLabel} · ${t("story.noCostRecorded")}`;
  }

  const parts: string[] = [statusLabel];

  parts.push(t("story.tasks", { count: tasks.length }));

  const blocked = tasks.filter((task) => task.state === "blocked").length;
  if (blocked > 0) {
    parts.push(t("story.blocked", { count: blocked }));
  }

  if (cost.source === "unreliable") {
    parts.push(t("story.lowConfidenceCost"));
  } else if (cost.source === "partial") {
    parts.push(
      cost.totalCostUsd !== null
        ? `${fmtUsd(cost.totalCostUsd)} ${tCommon("value.partial")}`
        : tCommon("value.partial"),
    );
  } else if (cost.totalCostUsd !== null) {
    parts.push(fmtUsd(cost.totalCostUsd));
  }

  if (cost.byPhase !== null) {
    const dom = dominantPhase(cost.byPhase);
    if (dom !== null) {
      parts.push(t("story.dominantPhase", { phase: dom }));
    }
  }

  return parts.join(" · ");
}
