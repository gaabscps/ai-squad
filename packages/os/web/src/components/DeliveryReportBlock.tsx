import { useTranslation } from "react-i18next";
import type { DeliveryReport } from "../../../src/store/types";
import { verdictClass, confidenceClass, classificationClass, acClassificationCounts } from "../lib/deliveryLabels";
import { useDomainLabels } from "../i18n/useDomainLabels";
import { firstSentence } from "../lib/markdownText";
import { Markdown } from "./Markdown";

// Keys que encabeçam a pirâmide — aparecem primeiro, abertas, com teaser.
const VITAL_KEYS = ["what_was_done", "why_this_way", "risks_and_pending"];

export function DeliveryReportBlock({
  report,
  onOpenFile,
}: {
  report: DeliveryReport | null | undefined;
  /** Se ausente, o botão "ver narrativa completa" é suprimido (sem fallback). */
  onOpenFile?: (path: string, title: string) => void;
}) {
  const { t } = useTranslation("drawer");
  const labels = useDomainLabels();

  if (!report) {
    return <p className="delivery-empty">{t("delivery.empty")}</p>;
  }

  // Separa as respostas em vitais (topo da pirâmide) e resto (colapsado).
  const vitals = VITAL_KEYS
    .map((k) => report.answers.find((a) => a.key === k))
    .filter((a): a is NonNullable<typeof a> => a != null);
  const rest = report.answers.filter((a) => !VITAL_KEYS.includes(a.key));

  // Renderiza um accordion de resposta — vital fica com teaser no summary.
  const renderAnswer = (a: (typeof report.answers)[number], open: boolean, vital: boolean) => {
    const confCls = confidenceClass(a.confidence);
    return (
      <details key={a.key} className="delivery-answer" open={open}
               data-testid={vital ? "delivery-vital" : undefined}>
        <summary className="delivery-answer-summary">
          <span className="delivery-answer-title">{labels.deliveryAnswer(a.key)}</span>
          {vital && <span className="delivery-answer-teaser">{firstSentence(a.answer)}</span>}
          <span className={`delivery-conf conf-${confCls}`}>{labels.confidence(a.confidence)}</span>
        </summary>
        <Markdown className="delivery-answer-text">{a.answer}</Markdown>
        {a.evidenceRefs.length > 0 && (
          <ul className="delivery-evidence">
            {a.evidenceRefs.map((ref) =>
              ref.endsWith(".md") && ref.startsWith("/") && onOpenFile ? (
                <li key={ref} className="delivery-evidence-ref">
                  <button type="button" className="delivery-ref-btn mono"
                          onClick={() => onOpenFile(ref, ref.split("/").pop()!)}>
                    {ref} →
                  </button>
                </li>
              ) : (
                <li key={ref} className="delivery-evidence-ref mono">{ref}</li>
              ),
            )}
          </ul>
        )}
      </details>
    );
  };

  return (
    <section className="delivery" data-testid="delivery-report">
      {report.verdict && (
        <div className={`delivery-verdict verdict-${verdictClass(report.verdict.value)}`}>
          <span className="delivery-verdict-label">{labels.verdict(report.verdict.value)}</span>
          {report.verdict.rationale && (
            <Markdown className="delivery-verdict-rationale">{report.verdict.rationale}</Markdown>
          )}
        </div>
      )}

      <div className="delivery-answers">
        {vitals.map((a, i) => renderAnswer(a, i === 0, true))}
        {rest.length > 0 && (
          <details className="delivery-more">
            <summary>{t("delivery.more", { count: rest.length })}</summary>
            {rest.map((a) => renderAnswer(a, false, false))}
          </details>
        )}
      </div>

      {report.acceptanceCriteria.length > 0 && (
        <details className="delivery-acs-wrap">
          <summary className="delivery-acs-summary">
            {t("delivery.acsSummary", {
              parts: acClassificationCounts(report.acceptanceCriteria)
                .map(([key, n]) => `${n} ${labels.acClassification(key, n)}`)
                .join(" · "),
            })}
          </summary>
          <table className="delivery-acs">
            <tbody>
              {report.acceptanceCriteria.map((ac) => {
                const classCls = classificationClass(ac.classification);
                return (
                  <tr key={ac.id} className="delivery-ac">
                    <td className="delivery-ac-id mono">{ac.id}</td>
                    <td className="delivery-ac-desc"><Markdown>{ac.description}</Markdown></td>
                    <td className={`delivery-ac-class class-${classCls}`}>{labels.acClassification(ac.classification)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </details>
      )}

      {report.mdPath && onOpenFile && (
        <button
          type="button"
          className="delivery-md-link"
          onClick={() => onOpenFile(report.mdPath!, "delivery-report.md")}
        >
          {t("delivery.fullNarrative")}
        </button>
      )}
    </section>
  );
}
