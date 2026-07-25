import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Markdown } from "./Markdown";
import { ModelSelector } from "./ModelSelector";
import { modelLabel } from "../lib/modelLabel";
import type { ModelAlias } from "../lib/modelLabel";
import { useSpecSummary } from "../state/useSpecSummary";
import { useFormat } from "../useFormat";
import { specSummaryClient, type SpecSummaryClient } from "../state/specSummaryClient";

interface SpecSummaryBlockProps {
  projectId: string;
  specId: string;
  specPath: string | null | undefined;
  client?: SpecSummaryClient;
}

export function SpecSummaryBlock({
  projectId,
  specId,
  specPath,
  client = specSummaryClient,
}: SpecSummaryBlockProps) {
  const { t } = useTranslation("drawer");
  const { locale } = useFormat();
  const [model, setModel] = useState<ModelAlias>("haiku");
  const hasSpec = specPath != null;
  const s = useSpecSummary(projectId, specId, client);
  const label = modelLabel(s.modelId);

  useEffect(() => {
    if (hasSpec) s.fetch();
  // s.fetch is stable (useCallback), projectId/specId/hasSpec drive re-fetch
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, specId, hasSpec]);

  const isEmpty = s.state === "idle" || s.state === "error";

  return (
    <section className="spec-summary" data-state={s.state}>
      <header className="spec-summary-head">
        <span className="spec-summary-label">{t("specSummary.label")}</span>
        {s.state === "ready" && s.generatedAt && (
          <span className="spec-summary-meta">
            {t("specSummary.generatedAt", { time: new Date(s.generatedAt).toLocaleTimeString(locale) })}
            {label && <> · {label}</>}
          </span>
        )}
        {(s.state === "ready" || s.state === "stale") && hasSpec && (
          <button
            type="button"
            className="spec-summary-btn"
            onClick={() => s.generate(model)}
          >
            {t("specSummary.regenerate")}
          </button>
        )}
        {isEmpty && (
          <>
            <ModelSelector
              storageKey="aios-model-spec"
              defaultValue="haiku"
              onChange={setModel}
            />
            <button
              type="button"
              className="spec-summary-btn primary"
              onClick={() => s.generate(model)}
              disabled={!hasSpec}
            >
              {t("specSummary.generate")}
            </button>
          </>
        )}
      </header>

      {!hasSpec && (
        <p className="spec-summary-hint">{t("specSummary.noSpec")}</p>
      )}
      {hasSpec && s.state === "idle" && (
        <p className="spec-summary-hint">{t("specSummary.hint")}</p>
      )}
      {hasSpec && s.state === "loading" && (
        <p className="spec-summary-hint">{t("specSummary.loading")}</p>
      )}
      {hasSpec && s.state === "stale" && (
        <p className="spec-summary-warn">{t("specSummary.stale")}</p>
      )}
      {hasSpec && s.state === "error" && (
        <p className="spec-summary-warn">{s.error}</p>
      )}
      {(s.state === "streaming" || s.state === "ready" || s.state === "stale") && s.text && (
        <Markdown className="spec-summary-text">{s.text}</Markdown>
      )}
    </section>
  );
}
