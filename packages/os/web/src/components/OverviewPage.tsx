import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { OverviewData, AttentionItem, FeatureRow, WindowKey, DailyFacts } from "../lib/overview";
import { WINDOWS } from "../lib/overview";
import { useFormat } from "../useFormat";
import { useDomainLabels } from "../i18n/useDomainLabels";

/** Callbacks de drill-down: cada número/linha clicável desce pro recorte que o compõe. */
export interface OverviewDrill {
  attentionSession: (item: AttentionItem) => void;
  // aceita qualquer linha com projeto+nome (FeatureRow da tabela ou DeliveryItem do card Entrega)
  feature: (f: { projectId: string; name: string }) => void;
  toTable: () => void;
}

/** Sparkline de 1 série (custo por período na janela); endpoint enfatizado, sem legenda (série única). */
function Sparkline({ points }: { points: { at: string; costUsd: number }[] }) {
  const { t } = useTranslation("overview");
  if (points.length === 0) return <span className="ov-spark-empty">{t("efficiency.sparkEmpty")}</span>;
  const W = 200, Hh = 56, pad = 4;
  const max = Math.max(...points.map((p) => p.costUsd), 1);
  const step = points.length > 1 ? (W - pad * 2) / (points.length - 1) : 0;
  const xy = points.map((p, i) => [pad + i * step, Hh - pad - (p.costUsd / max) * (Hh - pad * 2)] as const);
  const d = xy.map(([x, y]) => `${x},${y}`).join(" ");
  const [ex, ey] = xy[xy.length - 1];
  return (
    <svg className="ov-spark" width={W} height={Hh} viewBox={`0 0 ${W} ${Hh}`} role="img"
      aria-label={t("efficiency.sparkAria", { count: points.length })}>
      <polyline points={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
      <circle cx={ex} cy={ey} r="3.5" fill="var(--accent)" />
    </svg>
  );
}

/** Card "Precisa de você": contagem + fila clicável (uma linha por sessão travada). */
function AttentionCard({ attention, onDrill }: { attention: OverviewData["attention"]; onDrill: OverviewDrill }) {
  const { t } = useTranslation("overview");
  const { fmtRelativeTime } = useFormat();
  const labels = useDomainLabels();
  return (
    <div className="ov-card">
      <h2><span className="ov-dot ov-dot-blocked" />{t("attention.title")}</h2>
      <div className="ov-kpi ov-kpi-blocked">{attention.count}</div>
      <div className="ov-kpi-sub">{t("attention.sub")}</div>
      <div className="ov-queue">
        {attention.items.map((item) => (
          <button
            key={item.sessionId}
            type="button"
            className="ov-qrow"
            onClick={() => onDrill.attentionSession(item)}
          >
            <span className="ov-qrow-id">{item.sessionId}</span>
            <span className="ov-qrow-what">{item.what}</span>
            <span className="ov-qrow-why">{labels.attention(item.why)}</span>
            <span className="ov-qrow-age">{fmtRelativeTime(item.since)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// O card Entrega é um RESUMO: mostra só as N mais recentes; a lista completa é a tabela do rodapé.
const DELIVERY_PREVIEW = 4;

/** Card "Entrega": placar features/sessões fechadas + resumo das features mais recentes na janela. */
function DeliveryCard({ delivery, onDrill }: { delivery: OverviewData["delivery"]; onDrill: OverviewDrill }) {
  const { t } = useTranslation("overview");
  const { t: tCommon } = useTranslation("common");
  const { fmtUsd } = useFormat();
  return (
    <div className="ov-card">
      <h2><span className="ov-dot ov-dot-done" />{t("delivery.title")}</h2>
      <div className="ov-kpi">
        <span className="ov-drill">{delivery.featuresDelivered}</span>{" "}
        <small>{t("delivery.features", { count: delivery.featuresDelivered })}</small>{" "}
        <span className="ov-kpi-sep">·</span>{" "}
        <span className="ov-drill">{delivery.sessionsClosed}</span> <small>{t("delivery.sessionsClosed")}</small>
      </div>
      <div className="ov-kpi-sub">{t("delivery.sub", { count: delivery.featuresTouched })}</div>
      <div className="ov-ship-list">
        {/* resumo: só as mais recentes; a lista completa vive na tabela do rodapé */}
        {delivery.items.slice(0, DELIVERY_PREVIEW).map((item) => (
          <button key={item.featureId} type="button" className="ov-srow" onClick={() => onDrill.feature(item)}>
            <span className="ov-srow-check">{item.status === "done" ? "✓" : "◔"}</span>
            <span className="ov-srow-name">{item.name}</span>
            <span className="ov-srow-meta">
              {t("delivery.rowMeta", {
                closed: item.sessionsClosed,
                count: item.sessionsTotal,
                cost: fmtUsd(item.costUsd) + (item.costIncomplete && item.costUsd !== null ? ` ${tCommon("value.partial")}` : ""),
              })}
            </span>
          </button>
        ))}
        {delivery.items.length > DELIVERY_PREVIEW && (
          <button type="button" className="ov-srow-more ov-drill-btn" onClick={onDrill.toTable}>
            {t("delivery.more", { count: delivery.items.length - DELIVERY_PREVIEW })}
          </button>
        )}
      </div>
    </div>
  );
}

/** Card "Eficiência": custo médio por sessão + seta de tendência + sparkline + P50/P95. */
function EfficiencyCard({ efficiency, onDrill }: { efficiency: OverviewData["efficiency"]; onDrill: OverviewDrill }) {
  const { t } = useTranslation("overview");
  const { fmtUsd } = useFormat();
  const trendDown = efficiency.trendPct !== null && efficiency.trendPct < 0;
  const trendUp = efficiency.trendPct !== null && efficiency.trendPct > 0;
  return (
    <div className="ov-card">
      <h2><span className="ov-dot ov-dot-accent" />{t("efficiency.title")}</h2>
      <div className="ov-trend">
        <div>
          <div className="ov-kpi ov-kpi-sm">
            {fmtUsd(efficiency.avgCostPerSession)} <small>{t("efficiency.perSession")}</small>
          </div>
          <div className="ov-kpi-sub">
            {t("efficiency.avg")}
            {efficiency.trendPct !== null && efficiency.trendPct !== 0 && (
              <span className={`ov-delta ${trendUp ? "ov-delta-up" : ""}`}>
                {" "}· {t("efficiency.trend", {
                  arrow: trendDown ? "▼" : "▲",
                  pct: Math.abs(efficiency.trendPct * 100).toFixed(0),
                })}
              </span>
            )}
          </div>
        </div>
        <Sparkline points={efficiency.spark} />
      </div>
      <button
        type="button"
        className="ov-kpi-sub ov-p50p95 ov-drill-btn"
        onClick={onDrill.toTable}
        style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: 0, padding: 0, font: "inherit", color: "inherit", cursor: "pointer" }}
      >
        P50 <b className="ov-drill">{fmtUsd(efficiency.p50)}</b> · P95 <b className="ov-drill">{fmtUsd(efficiency.p95)}</b>
      </button>
    </div>
  );
}

/** Card "Gasto": total (honesto — "(parcial)" se incompleto) + barras por projeto. */
function SpendCard({ spend, onDrill }: { spend: OverviewData["spend"]; onDrill: OverviewDrill }) {
  const { t } = useTranslation("overview");
  const { t: tCommon } = useTranslation("common");
  const { fmtUsd } = useFormat();
  const max = Math.max(...spend.byProject.map((p) => p.costUsd), 1);
  return (
    <div className="ov-card">
      <h2><span className="ov-dot ov-dot-amber" />{t("spend.title")}</h2>
      <button
        type="button"
        className="ov-kpi ov-kpi-sm ov-drill ov-drill-btn"
        onClick={onDrill.toTable}
        style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: 0, padding: 0, font: "inherit", color: "inherit", cursor: "pointer" }}
      >
        {fmtUsd(spend.totalUsd)}{spend.incomplete && spend.totalUsd !== null ? ` ${tCommon("value.partial")}` : ""}
      </button>
      <div className="ov-kpi-sub">{t("spend.activeProjects", { count: spend.activeProjects })}</div>
      <div className="ov-bars">
        {spend.byProject.map((p) => (
          <div className="ov-brow" key={p.projectName}>
            <span className="ov-brow-lbl">{p.projectName}</span>
            <span className="ov-brow-bar" style={{ width: `${(p.costUsd / max) * 100}%` }} />
            <span className="ov-brow-val">{fmtUsd(p.costUsd)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Monta a frase da daily a partir dos fatos que a lib apurou. A composição vive
 * aqui (e não em lib/overview.ts) porque depende de idioma: cada trecho some
 * quando a contagem é zero, e o plural sai do i18next em vez de um if.
 */
function useDailyLine(facts: DailyFacts): string {
  const { t } = useTranslation("overview");
  const { fmtUsd } = useFormat();

  const parts: string[] = [];
  if (facts.deliveredCount > 0) {
    parts.push(t("daily.delivered", {
      count: facts.deliveredCount,
      names: facts.deliveredNames.join(", "),
    }));
  }
  if (facts.closedCount > 0) {
    parts.push(t("daily.closed", {
      count: facts.closedCount,
      where: facts.closedProjects.length
        ? t("daily.closedWhere", { projects: facts.closedProjects.join(", ") })
        : "",
    }));
  }
  if (facts.spendUsd !== null) {
    parts.push(t("daily.spent", { amount: fmtUsd(facts.spendUsd) }));
  }

  if (parts.length === 0 && facts.attentionCount === 0) return t("daily.nothing");

  const head = parts.length ? t("daily.head", { parts: parts.join(", ") }) : "";
  const tail = facts.attentionCount
    ? t("daily.attention", { count: facts.attentionCount })
    : "";
  return [head, tail].filter(Boolean).join(" ");
}

/** Faixa "pra daily": frase determinística da janela + botão que copia pro clipboard. */
function DailyBand({ facts }: { facts: DailyFacts }) {
  const { t } = useTranslation("overview");
  const dailyLine = useDailyLine(facts);
  const [copied, setCopied] = useState(false);

  // Volta o rótulo "copiado" ao normal após 2s; limpa o timer ao desmontar/mudar.
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  // Escreve no clipboard e só marca "copiado" se a escrita teve sucesso (mesmo padrão do CopyJiraPanel).
  const copy = () => {
    navigator.clipboard.writeText(dailyLine).then(
      () => setCopied(true),
      () => {},
    );
  };

  return (
    <div className="ov-daily">
      <span className="ov-daily-tag">{t("daily.tag")}</span>
      <p className="ov-daily-line">{dailyLine}</p>
      <button type="button" className="ov-daily-copy" onClick={copy}>
        {copied ? t("daily.copied") : t("daily.copy")}
      </button>
    </div>
  );
}

/** Variante de cor da pill por FeatureStatus; o rótulo vem de overview:features.status.<key>. */
const FEATURE_STATUS_VARIANT: Record<FeatureRow["status"], "blocked" | "done" | "amber" | "accent" | "deploy"> = {
  needs_attention: "blocked",
  done: "done",
  idle: "amber",
  running: "accent",
  awaiting_deploy: "deploy",
};

/** Tabela de features tocadas na janela — cada linha clicável desce pro drill da feature. */
function FeaturesTable({ rows, onDrill }: { rows: FeatureRow[]; onDrill: OverviewDrill }) {
  const { t } = useTranslation("overview");
  const { t: tCommon } = useTranslation("common");
  const { fmtUsd, fmtDate } = useFormat();
  return (
    <div className="ov-feats-wrap">
    <table className="ov-feats">
      <thead>
        <tr>
          <th>{t("features.col.feature")}</th>
          <th>{t("features.col.project")}</th>
          <th>{t("features.col.sessions")}</th>
          <th>{t("features.col.cost")}</th>
          <th>{t("features.col.status")}</th>
          <th>{t("features.col.lastActivity")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const variant = FEATURE_STATUS_VARIANT[row.status];
          return (
            <tr
              key={row.featureId}
              className="ov-rowlink"
              onClick={() => onDrill.feature(row)}
            >
              <td>{row.name}</td>
              <td>{row.projectName}</td>
              <td>{row.sessionsClosed}/{row.sessionsTotal}</td>
              <td>{fmtUsd(row.costUsd)}{row.costIncomplete && row.costUsd !== null ? ` ${tCommon("value.partial")}` : ""}</td>
              <td>
                <span className={`ov-status ov-status-${variant}`}>
                  {t(`features.status.${row.status}` as const)}
                </span>
              </td>
              <td>{fmtDate(row.lastActivityAt)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
    </div>
  );
}

/**
 * Overview: cabeçalho com seletor de janela + faixa daily + grid primário
 * (Atenção, Entrega) + grid secundário (Eficiência, Gasto) + tabela de features.
 */
export function OverviewPage({ data, window: timeWindow, onWindow, onDrill }: {
  data: OverviewData;
  window: WindowKey;
  onWindow: (w: WindowKey) => void;
  onDrill: OverviewDrill;
}) {
  const { t } = useTranslation("overview");
  return (
    <div className="ov-page">
      <div className="ov-range">
        {Object.values(WINDOWS).map((w) => (
          <button
            key={w.key}
            type="button"
            className={w.key === timeWindow ? "on" : ""}
            onClick={() => onWindow(w.key)}
          >
            {t(`window.${w.key}` as const)}
          </button>
        ))}
      </div>

      <DailyBand facts={data.daily} />

      <div className="ov-grid ov-grid-primary">
        <AttentionCard attention={data.attention} onDrill={onDrill} />
        <DeliveryCard delivery={data.delivery} onDrill={onDrill} />
      </div>

      <div className="ov-grid ov-grid-secondary">
        <EfficiencyCard efficiency={data.efficiency} onDrill={onDrill} />
        <SpendCard spend={data.spend} onDrill={onDrill} />
      </div>

      <FeaturesTable rows={data.featureRows} onDrill={onDrill} />
    </div>
  );
}
