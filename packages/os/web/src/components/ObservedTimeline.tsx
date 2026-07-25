import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ObservedMarker, ObservedEditFile, ObservedDecision } from "../../../src/store/types";
import { useFormat } from "../useFormat";
import { DiffView } from "./DiffView";

// Na vista de produto, só os 4 marcos do MVP entram na timeline; run/edit/verify
// são jargão de execução e ficam de fora (o "Entregável" é Fase 2).
const PRODUCT_KINDS = new Set(["open", "decision", "block", "close"]);

// Notação idêntica nos dois idiomas ("15 min", "2h 3min"): não passa por tradução.
function fmtDuration(ms: number): string {
  const min = Math.round(ms / 60000);
  if (min < 1) return "<1 min";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}min` : `${h}h`;
}

function fmtClock(iso: string | null, locale: string): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return new Date(t).toLocaleString(locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function EditFiles({ files }: { files: ObservedEditFile[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ul className="tl-files">
      {files.map((f) => (
        <li key={f.path} className="tl-file">
          <button
            type="button"
            className="tl-file-row"
            onClick={() => setOpen(open === f.path ? null : f.path)}
          >
            <span className="tl-file-path">{f.path}</span>
            <span className="tl-file-stat mono">
              {f.added !== null && <span className="add">+{f.added}</span>}{" "}
              {f.removed !== null && <span className="del">−{f.removed}</span>}
            </span>
          </button>
          {open === f.path && f.patch && <DiffView patch={f.patch} path={f.path} />}
        </li>
      ))}
    </ul>
  );
}

// Corpo da decisão na vista de produto: o `what` aparece sempre; o critério
// (`why`) e a alternativa descartada (`rejected`) ficam atrás de "por quê?",
// para a timeline ficar limpa e a pessoa aprofundar sob demanda.
function ProductDecisionBody({
  decision,
  whyLabel,
  onOpenRef,
}: {
  decision: ObservedDecision;
  whyLabel: string;
  onOpenRef?: (ref: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const hasDetail = Boolean(decision.why || decision.rejected);
  return (
    <>
      <span className="tl-what">{decision.what}</span>
      {hasDetail && (
        <button
          type="button"
          className="tl-why-toggle"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {whyLabel}
        </button>
      )}
      {open && decision.rejected && (
        <span className="tl-rej">✕ {decision.rejected}</span>
      )}
      {open && decision.why && <span className="tl-why">{decision.why}</span>}
      {decision.ref && (
        <button
          type="button"
          className="tl-ref mono"
          onClick={() => onOpenRef?.(decision.ref!)}
        >
          {decision.ref}
        </button>
      )}
    </>
  );
}

/**
 * Os rótulos dos marcos ("Editou", "Decidiu") são MOLDURA do sistema e seguem o
 * idioma da interface. O conteúdo observado (what / why / rejected / result)
 * continua exatamente como a sessão gravou, no output_locale dela.
 */
export function ObservedTimeline({
  markers,
  onOpenRef,
  workType,
}: {
  markers: ObservedMarker[];
  onOpenRef?: (ref: string) => void;
  workType?: string | null;
}) {
  const { t } = useTranslation("drawer");
  const { locale } = useFormat();
  const isProduct = workType === "product";
  const voice = isProduct ? "product" : "dev";
  // Vista de produto: só os 4 marcos do MVP; run/edit/verify ficam de fora.
  const shown = isProduct ? markers.filter((m) => PRODUCT_KINDS.has(m.kind)) : markers;
  if (shown.length === 0) return <p className="drawer-empty">{t("timeline.empty")}</p>;
  return (
    <ol className="obs-timeline" data-testid="obs-timeline">
      {shown.map((m, i) => (
        <li key={i} className={`tl-item tl-${m.kind}`}>
          <span className="tl-dot" aria-hidden="true" />
          <div className="tl-body">
            <span className="tl-label">
              {t(`timeline.${voice}.${m.kind}` as never, { defaultValue: m.kind })}
              {m.kind === "block" && (
                <span className="tl-dur">
                  {" "}
                  {m.blockMs !== null ? fmtDuration(m.blockMs) : t("timeline.waiting")}
                </span>
              )}
              {!m.exact && (
                <span className="tl-loose" title={t("timeline.loose")}>
                  {" "}
                  ·
                </span>
              )}
              {fmtClock(m.at, locale) && <span className="tl-time mono"> · {fmtClock(m.at, locale)}</span>}
            </span>
            {m.decision &&
              (isProduct ? (
                <ProductDecisionBody
                  decision={m.decision}
                  whyLabel={t("timeline.product.why")}
                  onOpenRef={onOpenRef}
                />
              ) : (
                <>
                  <span className="tl-what">{m.decision.what}</span>
                  {m.decision.rejected && (
                    <span className="tl-rej">✕ {m.decision.rejected}</span>
                  )}
                  {m.decision.why && (
                    <span className="tl-why">{m.decision.why}</span>
                  )}
                  {m.decision.ref && (
                    <button
                      type="button"
                      className="tl-ref mono"
                      onClick={() => onOpenRef?.(m.decision!.ref!)}
                    >
                      {m.decision.ref}
                    </button>
                  )}
                </>
              ))}
            {m.evidence && (
              <span className="tl-verify">
                {m.evidence.cmd && <code>{m.evidence.cmd}</code>}
                {m.evidence.result && (
                  <span className="tl-result">→ {m.evidence.result}</span>
                )}
              </span>
            )}
            {m.editFiles && m.editFiles.length > 0 && (
              <EditFiles files={m.editFiles} />
            )}
            {m.kind === "run" && m.note && (
              <code className="tl-cmd mono">{m.note}</code>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
