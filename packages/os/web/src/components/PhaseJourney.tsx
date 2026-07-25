import { useTranslation } from "react-i18next";
import type { CostRollup, CostPhaseBreakdown } from "../../../src/store/types";
import { useFormat } from "../useFormat";

const PHASES: (keyof CostPhaseBreakdown)[] = [
  "planning",
  "orchestration",
  "implementation",
];

function PhaseRow({
  name,
  value,
  isPartial,
}: {
  name: string;
  value: number | null | undefined;
  isPartial: boolean;
}) {
  const { t } = useTranslation("drawer");
  const { fmtUsd } = useFormat();
  let costLabel: string;
  if (value != null) {
    costLabel = fmtUsd(value);
  } else if (isPartial) {
    costLabel = t("phaseJourney.notRunYet");
  } else {
    costLabel = fmtUsd(null);
  }

  return (
    <li className="phase-journey-row">
      <span className="phase-journey-name">{name}</span>
      <span className="phase-journey-cost">{costLabel}</span>
    </li>
  );
}

export function PhaseJourney({ cost }: { cost: CostRollup }) {
  const { t } = useTranslation("drawer");
  const { fmtUsd } = useFormat();
  if (cost.source === "empty") {
    return (
      <div className="phase-journey phase-journey-empty">
        <span className="phase-journey-empty-label">{t("phaseJourney.empty")}</span>
      </div>
    );
  }

  const isPartial = cost.source === "partial";
  const isUnreliable = cost.source === "unreliable";
  const isReportWithoutPhases = cost.source === "report" && cost.byPhase === null;

  return (
    <div className="phase-journey">
      {isPartial && (
        <span className="phase-journey-badge phase-journey-partial">{t("phaseJourney.partial")}</span>
      )}
      {isUnreliable && (
        <span className="phase-journey-badge phase-journey-unreliable">{t("phaseJourney.unreliable")}</span>
      )}
      {isReportWithoutPhases && (
        <span className="phase-journey-badge phase-journey-no-phases">{t("phaseJourney.noPhases")}</span>
      )}
      <ol className="phase-journey-list">
        {PHASES.map((phase) => (
          <PhaseRow
            key={phase}
            name={phase}
            value={cost.byPhase?.[phase]}
            isPartial={isPartial}
          />
        ))}
      </ol>
      <div className="phase-journey-total">
        <span className="phase-journey-total-label">{t("phaseJourney.total")}</span>
        <span
          className="phase-journey-total-value"
          data-testid="phase-journey-total"
        >
          {fmtUsd(cost.totalCostUsd)}
        </span>
      </div>
    </div>
  );
}
