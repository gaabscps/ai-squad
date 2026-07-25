import { useTranslation } from "react-i18next";
import type { Spec } from "../../../src/store/types";
import { useDomainLabels } from "../i18n/useDomainLabels";

/**
 * Status colorido (a cor vem da classe status-<status> no CSS) + flag de
 * audit_exception, que pode coexistir com qualquer status. blocked/paused já
 * são status próprios; audit é a flag extra do §6.
 *
 * O rótulo é masculino (concorda com "o status"); a prosa narrativa usa a
 * variante feminina, que concorda com "a sessão".
 */
export function StatusBadge({ spec }: { spec: Spec }) {
  const { t } = useTranslation("domain");
  const labels = useDomainLabels();

  return (
    <div className="status-badge">
      <span className={`status status-${spec.status}`}>{labels.specStatus(spec.status)}</span>
      {spec.health.auditException && (
        <span className="flag flag-audit" title={t("flag.auditException")}>
          ⚠ audit
        </span>
      )}
    </div>
  );
}
