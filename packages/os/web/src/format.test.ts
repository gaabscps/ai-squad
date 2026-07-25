import { describe, it, expect } from "vitest";
import { fmtTokens, fmtUsd, fmtDate, fmtRelativeTime, fmtDurationBetween } from "./format";

describe("fmtTokens", () => {
  it("milhões com 1 casa", () => {
    expect(fmtTokens(1_400_000)).toBe("1.4M");
  });
  it("milhares arredondados com K", () => {
    expect(fmtTokens(775_000)).toBe("775K");
  });
  it("abaixo de mil, número cru", () => {
    expect(fmtTokens(350)).toBe("350");
  });
});

describe("fmtUsd", () => {
  // O Intl separa símbolo e número com espaço NÃO-QUEBRÁVEL (U+00A0), para a
  // quebra de linha nunca cair entre "US$" e o valor. Escrever espaço comum
  // aqui produz strings visualmente idênticas que não são iguais.
  const NBSP = " ";

  it("pt-BR usa vírgula decimal", () => {
    expect(fmtUsd(0.5, "pt-BR")).toBe(`US$${NBSP}0,50`);
  });
  it("en-US usa ponto decimal e cifrão colado", () => {
    expect(fmtUsd(0.5, "en-US")).toBe("$0.50");
  });
  it("sem locale cai no idioma-fonte", () => {
    expect(fmtUsd(12.3)).toBe(`US$${NBSP}12,30`);
  });
  it("null vira travessão", () => {
    expect(fmtUsd(null)).toBe("—");
  });
});

describe("fmtDate", () => {
  const iso = "2026-06-12T10:00:00Z";
  it("pt-BR usa dia/mês/ano em 24h", () => {
    expect(fmtDate(iso, "pt-BR")).toMatch(/^12\/06\/2026, \d{2}:\d{2}$/);
  });
  it("en-US usa mês/dia/ano com AM/PM", () => {
    expect(fmtDate(iso, "en-US")).toMatch(/^06\/12\/2026, \d{2}:\d{2} (AM|PM)$/);
  });
  it("null vira travessão", () => {
    expect(fmtDate(null)).toBe("—");
  });
  it("string inválida vira travessão", () => {
    expect(fmtDate("nao-e-uma-data")).toBe("—");
  });
});

describe("fmtRelativeTime", () => {
  const now = Date.parse("2026-06-01T12:00:00Z");

  it.each([
    ["2026-06-01T11:59:30Z", "agora", "now"],
    ["2026-06-01T11:54:00Z", "há 6 min.", "6 min. ago"],
    ["2026-06-01T09:00:00Z", "há 3 h", "3 hr. ago"],
    ["2026-05-30T12:00:00Z", "há 2 dias", "2 days ago"],
    ["2026-05-31T12:00:00Z", "há 1 dia", "1 day ago"],
  ])("%s vira %s em pt-BR e %s em en-US", (iso, pt, en) => {
    expect(fmtRelativeTime(iso, "pt-BR", now)).toBe(pt);
    expect(fmtRelativeTime(iso, "en-US", now)).toBe(en);
  });

  it("o plural vem do Intl, não de código nosso", () => {
    // 1 dia no singular e 2 dias no plural sem nenhum if de plural em format.ts.
    expect(fmtRelativeTime("2026-05-31T12:00:00Z", "pt-BR", now)).toContain("1 dia");
    expect(fmtRelativeTime("2026-05-30T12:00:00Z", "pt-BR", now)).toContain("2 dias");
  });

  it("null vira travessão", () => {
    expect(fmtRelativeTime(null, "pt-BR", now)).toBe("—");
  });
  it("data inválida vira travessão", () => {
    expect(fmtRelativeTime("nao-e-data", "pt-BR", now)).toBe("—");
  });
});

describe("fmtDurationBetween", () => {
  it("formata horas e minutos", () => {
    expect(fmtDurationBetween("2026-06-20T14:00:00Z", "2026-06-20T16:14:00Z")).toBe("2h 14min");
  });
  it("null quando falta uma ponta", () => {
    expect(fmtDurationBetween("2026-06-20T14:00:00Z", null)).toBeNull();
  });
});
