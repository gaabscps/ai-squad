import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { OverviewPage } from "./OverviewPage";
import type { OverviewData } from "../lib/overview";

function make(over: Partial<OverviewData> = {}): OverviewData {
  return {
    window: "7d", attention: { count: 0, items: [] },
    delivery: { featuresDelivered: 0, sessionsClosed: 0, featuresTouched: 0, items: [] },
    efficiency: { avgCostPerSession: null, sessionsWithCost: 0, trendPct: null, p50: null, p95: null, spark: [] },
    spend: { totalUsd: null, incomplete: false, byProject: [], activeProjects: 0 },
    daily: { deliveredCount: 1, deliveredNames: ["Export"], closedCount: 0, closedProjects: [], spendUsd: null, attentionCount: 0 },
    featureRows: [{ projectId: "P", featureId: "F1", name: "Export de fatura", projectName: "p", key: "PAY-1", orphan: false, status: "running", doneSource: null, sessionsClosed: 0, sessionsTotal: 1, costUsd: 12, costIncomplete: false, lastActivityAt: null }],
    ...over,
  };
}

// A frase da daily é montada AQUI (não mais na lib), a partir dos fatos, com
// plural vindo do i18next. Os testes dos fatos vivem em lib/overview.daily.test.ts.
describe("OverviewPage — daily + janela + tabela", () => {
  it("mostra a frase da daily e a tabela de features", () => {
    render(<OverviewPage data={make()} window="7d" onWindow={() => {}} onDrill={{ attentionSession: () => {}, feature: () => {}, toTable: () => {} }} />);
    expect(screen.getByText(/entregou 1 feature/)).toBeInTheDocument();
    expect(screen.getByText("Export de fatura")).toBeInTheDocument();
  });

  it("frase honesta quando nada aconteceu na janela e nada trava", () => {
    const vazio = make({ daily: { deliveredCount: 0, deliveredNames: [], closedCount: 0, closedProjects: [], spendUsd: null, attentionCount: 0 } });
    render(<OverviewPage data={vazio} window="7d" onWindow={() => {}} onDrill={{ attentionSession: () => {}, feature: () => {}, toTable: () => {} }} />);
    expect(screen.getByText("Nada fechou nem travou nesta janela.")).toBeInTheDocument();
  });

  it("singular e plural das sessões fechadas vêm do i18next", () => {
    const um = make({ daily: { deliveredCount: 0, deliveredNames: [], closedCount: 1, closedProjects: ["p"], spendUsd: null, attentionCount: 0 } });
    const { unmount } = render(<OverviewPage data={um} window="7d" onWindow={() => {}} onDrill={{ attentionSession: () => {}, feature: () => {}, toTable: () => {} }} />);
    expect(screen.getByText(/fechou 1 sessão em p/)).toBeInTheDocument();
    unmount();

    const dois = make({ daily: { deliveredCount: 0, deliveredNames: [], closedCount: 2, closedProjects: ["p"], spendUsd: null, attentionCount: 0 } });
    render(<OverviewPage data={dois} window="7d" onWindow={() => {}} onDrill={{ attentionSession: () => {}, feature: () => {}, toTable: () => {} }} />);
    expect(screen.getByText(/fechou 2 sessões em p/)).toBeInTheDocument();
  });

  it("singular e plural das sessões em atenção vêm do i18next", () => {
    const um = make({ daily: { deliveredCount: 0, deliveredNames: [], closedCount: 0, closedProjects: [], spendUsd: null, attentionCount: 1 } });
    const { unmount } = render(<OverviewPage data={um} window="7d" onWindow={() => {}} onDrill={{ attentionSession: () => {}, feature: () => {}, toTable: () => {} }} />);
    expect(screen.getByText(/1 sessão espera você/)).toBeInTheDocument();
    unmount();

    const duas = make({ daily: { deliveredCount: 0, deliveredNames: [], closedCount: 0, closedProjects: [], spendUsd: null, attentionCount: 2 } });
    render(<OverviewPage data={duas} window="7d" onWindow={() => {}} onDrill={{ attentionSession: () => {}, feature: () => {}, toTable: () => {} }} />);
    expect(screen.getByText(/2 sessões esperam você/)).toBeInTheDocument();
  });

  it("seletor de janela chama onWindow", () => {
    const onWindow = vi.fn();
    render(<OverviewPage data={make()} window="7d" onWindow={onWindow} onDrill={{ attentionSession: () => {}, feature: () => {}, toTable: () => {} }} />);
    fireEvent.click(screen.getByText("30 dias"));
    expect(onWindow).toHaveBeenCalledWith("30d");
  });

  it("clique na linha da feature chama onDrill.feature", () => {
    const feature = vi.fn();
    render(<OverviewPage data={make()} window="7d" onWindow={() => {}} onDrill={{ attentionSession: () => {}, feature, toTable: () => {} }} />);
    fireEvent.click(screen.getByText("Export de fatura"));
    expect(feature).toHaveBeenCalled();
  });

  it("botão copiar da daily escreve no clipboard e mostra 'copiado' no sucesso", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const dailyLine = "Na janela: entregou 1 feature (Export).";
    render(<OverviewPage data={make()} window="7d" onWindow={() => {}} onDrill={{ attentionSession: () => {}, feature: () => {}, toTable: () => {} }} />);

    fireEvent.click(screen.getByRole("button", { name: /copiar/i }));
    expect(writeText).toHaveBeenCalledWith(dailyLine);
    expect(await screen.findByRole("button", { name: /copiado/i })).toBeTruthy();
  });

  it("botão copiar da daily não mostra 'copiado' se writeText rejeita", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("clipboard denied"));
    Object.assign(navigator, { clipboard: { writeText } });
    render(<OverviewPage data={make()} window="7d" onWindow={() => {}} onDrill={{ attentionSession: () => {}, feature: () => {}, toTable: () => {} }} />);

    fireEvent.click(screen.getByRole("button", { name: /copiar/i }));
    // Small tick to allow promise rejection to settle
    await new Promise((resolve) => setTimeout(resolve, 10));
    // Assert the success text is absent and button still shows "copiar"
    expect(screen.queryByRole("button", { name: /copiado/i })).toBeNull();
    expect(screen.getByRole("button", { name: /copiar/i })).toBeTruthy();
  });
});
