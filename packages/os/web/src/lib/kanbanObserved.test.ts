import { describe, it, expect } from "vitest";
import {
  columnForSpec,
  attentionReason,
  isArchived,
  isDormant,
  DORMANT_AFTER_DAYS,
  bucketByColumn,
  COLUMN_KEYS,
} from "./kanbanObserved";
import { flattenSpecs } from "./kanbanObserved";
import { makeSpec, makeProject, makeObservedSpec, makeTask, makeObservedMeta } from "../test-utils";

// ─── columnForSpec ─────────────────────────────────────────────────────────────

describe("columnForSpec (observed)", () => {
  it("needs_attention → attention", () => {
    expect(columnForSpec(makeSpec({ status: "needs_attention" }))).toBe("attention");
  });
  it("unreadable → attention", () => {
    expect(columnForSpec(makeSpec({ status: "unreadable" }))).toBe("attention");
  });
  it("blocked → attention (compatibilidade SDD)", () => {
    expect(columnForSpec(makeSpec({ status: "blocked" }))).toBe("attention");
  });
  it("escalated → attention (compatibilidade SDD)", () => {
    expect(columnForSpec(makeSpec({ status: "escalated" }))).toBe("attention");
  });
  it("paused → attention (compatibilidade SDD)", () => {
    expect(columnForSpec(makeSpec({ status: "paused" }))).toBe("attention");
  });
  it("running → running", () => {
    expect(columnForSpec(makeSpec({ status: "running" }))).toBe("running");
  });
  it("done → done", () => {
    expect(columnForSpec(makeSpec({ status: "done" }))).toBe("done");
  });
  it("abandoned → done", () => {
    expect(columnForSpec(makeSpec({ status: "abandoned" }))).toBe("done");
  });
});

// ─── attentionReason ───────────────────────────────────────────────────────────

describe("attentionReason (observed)", () => {
  // A lib devolve só o IDENTIFICADOR do motivo; o rótulo é da UI
  // (domain:attention.<kind>), testado via useDomainLabels/OverviewPage.
  it("needs_attention → kind=input", () => {
    const r = attentionReason(makeSpec({ status: "needs_attention" }));
    expect(r).toEqual({ kind: "input" });
  });
  it("unreadable → kind=unreadable", () => {
    const r = attentionReason(makeSpec({ status: "unreadable" }));
    expect(r).toEqual({ kind: "unreadable" });
  });
  it("running → null (sem motivo de atenção)", () => {
    expect(attentionReason(makeSpec({ status: "running" }))).toBeNull();
  });

  it("needs_attention com attentionKind='input' → kind=input", () => {
    const spec = makeObservedSpec({
      status: "needs_attention",
      observed: makeObservedMeta({ attentionKind: "input" }),
    });
    const r = attentionReason(spec);
    expect(r).toEqual({ kind: "input" });
  });

  it("needs_attention com attentionKind hipotético 'review' → passa o kind adiante", () => {
    const spec = makeObservedSpec({
      status: "needs_attention",
      observed: makeObservedMeta({ attentionKind: "review" }),
    });
    const r = attentionReason(spec);
    expect(r).toEqual({ kind: "review" });
  });

  it("needs_attention sem observed (spec SDD legada) → fallback kind=input", () => {
    const spec = makeSpec({ status: "needs_attention" });
    expect(attentionReason(spec)).toEqual({ kind: "input" });
  });

  it("blocked → kind=blocked com o id da task bloqueada", () => {
    const r = attentionReason(
      makeSpec({ status: "blocked", tasks: [makeTask({ id: "T-007", state: "blocked" })] }),
    );
    expect(r).toEqual({ kind: "blocked", taskId: "T-007" });
  });
});

// ─── isArchived ────────────────────────────────────────────────────────────────

describe("isArchived (observed)", () => {
  // "agora" fixo: 2026-06-10
  const NOW = Date.parse("2026-06-10T00:00:00Z");

  it("done + idade > limite → arquivada", () => {
    const spec = makeSpec({ status: "done", lastActivityAt: "2026-06-01T00:00:00Z" }); // 9 dias
    expect(isArchived(spec, NOW, 7)).toBe(true);
  });

  it("abandoned + idade > limite → arquivada (terminal observado)", () => {
    const spec = makeSpec({ status: "abandoned", lastActivityAt: "2026-06-01T00:00:00Z" }); // 9 dias
    expect(isArchived(spec, NOW, 7)).toBe(true);
  });

  it("done sem lastActivityAt → não arquivada (idade desconhecida)", () => {
    const spec = makeSpec({ status: "done", lastActivityAt: null });
    expect(isArchived(spec, NOW, 7)).toBe(false);
  });

  it("running + velha → não arquivada (só terminais arquivam)", () => {
    const spec = makeSpec({ status: "running", lastActivityAt: "2020-01-01T00:00:00Z" });
    expect(isArchived(spec, NOW, 7)).toBe(false);
  });

  it("done + idade == limite → NÃO arquivada (limite é exclusivo)", () => {
    // NOW=2026-06-10, limit=9 dias → 2026-06-01 = exatamente 9 dias → ainda aparece
    const spec = makeSpec({ status: "done", lastActivityAt: "2026-06-01T00:00:00Z" });
    expect(isArchived(spec, NOW, 9)).toBe(false);
  });
});

// ─── isDormant ─────────────────────────────────────────────────────────────────

describe("isDormant (observed)", () => {
  const NOW = Date.parse("2026-06-12T12:00:00Z");
  const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

  it("running parado há mais de 3 dias dorme", () => {
    expect(isDormant(makeSpec({ status: "running", lastActivityAt: daysAgo(4) }), NOW)).toBe(true);
  });
  it("running ativo recentemente não dorme", () => {
    expect(isDormant(makeSpec({ status: "running", lastActivityAt: daysAgo(1) }), NOW)).toBe(false);
  });
  it("limite exclusivo: exatamente N dias ainda não dorme", () => {
    expect(isDormant(makeSpec({ status: "running", lastActivityAt: daysAgo(DORMANT_AFTER_DAYS) }), NOW)).toBe(false);
  });
  it("terminais nunca dormem (regra de arquivo cuida deles)", () => {
    expect(isDormant(makeSpec({ status: "done", lastActivityAt: daysAgo(30) }), NOW)).toBe(false);
    expect(isDormant(makeSpec({ status: "abandoned", lastActivityAt: daysAgo(30) }), NOW)).toBe(false);
  });
  it("sem lastActivityAt: conservador, não dorme", () => {
    expect(isDormant(makeSpec({ status: "running", lastActivityAt: null }), NOW)).toBe(false);
  });
  it("estados de atenção nunca dormem — dívida com humano fica visível", () => {
    expect(isDormant(makeSpec({ status: "needs_attention", lastActivityAt: daysAgo(30) }), NOW)).toBe(false);
    expect(isDormant(makeSpec({ status: "blocked", lastActivityAt: daysAgo(30) }), NOW)).toBe(false);
  });
});

// ─── bucketByColumn ────────────────────────────────────────────────────────────

describe("bucketByColumn (observed)", () => {
  it("distribui specs nas 3 colunas certas e preserva a forma do objeto", () => {
    const items = flattenSpecs(
      [makeProject({ specs: [
        makeObservedSpec({ id: "OBS-001", status: "running" }),
        makeObservedSpec({ id: "OBS-002", status: "needs_attention" }),
        makeObservedSpec({ id: "OBS-003", status: "done" }),
        makeObservedSpec({ id: "OBS-004", status: "abandoned" }),
      ] })],
      false,
    );
    const buckets = bucketByColumn(items);
    expect(buckets.running.map((i) => i.spec.id)).toEqual(["OBS-001"]);
    expect(buckets.attention.map((i) => i.spec.id)).toEqual(["OBS-002"]);
    expect(buckets.done.map((i) => i.spec.id)).toEqual(["OBS-003", "OBS-004"]);
    expect(buckets.deploy).toEqual([]);
  });

  it("resultado tem exatamente as 4 chaves (attention, running, deploy, done)", () => {
    const buckets = bucketByColumn([]);
    expect(Object.keys(buckets).sort()).toEqual(["attention", "deploy", "done", "running"]);
  });
});

// ─── COLUMN_KEYS ───────────────────────────────────────────────────────────────

describe("COLUMN_KEYS (observed)", () => {
  it("tem 4 colunas na ordem certa", () => {
    expect(COLUMN_KEYS).toEqual(["attention", "running", "deploy", "done"]);
  });
  // Os rótulos saíram da lib e viraram board:column.<key>: a paridade e o
  // conteúdo deles são cobertos por i18n.test.ts e pelo teste do KanbanBoard.
});

describe("bucketByColumn", () => {
  it("balde deploy existe e fica vazio (Specs em modo SDD legado nunca caem em deploy)", () => {
    const buckets = bucketByColumn([]);
    expect(buckets.deploy).toEqual([]);
  });
});
