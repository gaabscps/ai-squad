import { describe, it, expect } from "vitest";
import { computeOverview, WINDOWS } from "./overview";
import { spec, project } from "./overview.testutil";

const NOW = Date.parse("2026-07-07T12:00:00Z");

/**
 * A lib apura os FATOS da daily (contagens e nomes); a frase em si é montada
 * pelo componente, porque depende de idioma e plural. Os testes da frase vivem
 * em components/OverviewPage.daily.test.tsx.
 */
describe("computeOverview — featureRows + fatos da daily", () => {
  it("featureRows lista features com atividade na janela", () => {
    const s = spec({ id: "A", closedAt: "2026-07-06T00:00:00Z", featureId: "F1", featureName: "Export" });
    const d = computeOverview([project("p", [s])], WINDOWS["7d"], NOW);
    const row = d.featureRows.find((r) => r.featureId === "F1");
    expect(row?.name).toBe("Export");
    expect(row?.projectName).toBe("p");
  });

  it("conta entrega e atenção quando existem", () => {
    const done = spec({ id: "A", status: "done", closedAt: "2026-07-06T00:00:00Z", featureId: "F1", featureName: "Export", costUsd: 5 });
    const attn = spec({ id: "B", status: "needs_attention", featureId: "F2", featureName: "Login" });
    const d = computeOverview([project("p", [done, attn])], WINDOWS["7d"], NOW);
    expect(d.daily.closedCount).toBe(1);
    expect(d.daily.attentionCount).toBe(1);
  });

  it("tudo zerado quando nada aconteceu na janela e nada trava", () => {
    const old = spec({ id: "A", status: "done", closedAt: "2026-01-01T00:00:00Z" });
    const d = computeOverview([project("p", [old])], WINDOWS["7d"], NOW);
    expect(d.daily.closedCount).toBe(0);
    expect(d.daily.deliveredCount).toBe(0);
    expect(d.daily.attentionCount).toBe(0);
    expect(d.daily.spendUsd).toBeNull();
  });

  it("lista os projetos onde as sessões fecharam", () => {
    const done = spec({ id: "A", status: "done", closedAt: "2026-07-06T00:00:00Z", featureId: "F1", featureName: "Export", costUsd: 5 });
    const d = computeOverview([project("p", [done])], WINDOWS["7d"], NOW);
    expect(d.daily.closedProjects).toEqual(["p"]);
  });

  it("corta a lista de projetos em 2, para a frase não crescer sem limite", () => {
    const mk = (id: string) => spec({ id, status: "done", closedAt: "2026-07-06T00:00:00Z", featureId: `F${id}`, featureName: id, costUsd: 1 });
    const d = computeOverview(
      [project("p1", [mk("A")]), project("p2", [mk("B")]), project("p3", [mk("C")])],
      WINDOWS["7d"],
      NOW,
    );
    expect(d.daily.closedCount).toBe(3);
    expect(d.daily.closedProjects).toHaveLength(2);
  });
});
