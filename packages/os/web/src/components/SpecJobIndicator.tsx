import { useTranslation } from "react-i18next";
import { useDiagnosisJobs } from "../state/diagnosisJobs";

const ACTIVE_STATES = new Set(["queued", "generating", "streaming"]);

interface Props {
  projectId: string;
  specId: string;
}

export function SpecJobIndicator({ projectId, specId }: Props) {
  const { getJob } = useDiagnosisJobs();
  const { t } = useTranslation("drawer");
  const job = getJob(projectId, specId);

  if (!job) return null;

  if (ACTIVE_STATES.has(job.state)) {
    const stepLabel = t(`job.${job.state}` as never, { defaultValue: job.state });
    return (
      <div className="spec-job-indicator" aria-label={t("job.aria")}>
        <div className="spec-job-bar" role="progressbar" aria-valuetext={stepLabel}>
          <div className="spec-job-bar-fill" />
        </div>
        <span className="spec-job-label">{stepLabel}</span>
      </div>
    );
  }

  if (job.state === "ready" && !job.seen) {
    return (
      <div className="spec-job-indicator">
        <span className="spec-job-badge spec-job-badge--success" aria-label={t("job.readyAria")}>
          {t("job.ready")}
        </span>
      </div>
    );
  }

  if (job.state === "error" && !job.seen) {
    return (
      <div className="spec-job-indicator">
        <span className="spec-job-badge spec-job-badge--error" aria-label={t("job.errorAria")}>
          {t("job.error")}
        </span>
      </div>
    );
  }

  return null;
}
