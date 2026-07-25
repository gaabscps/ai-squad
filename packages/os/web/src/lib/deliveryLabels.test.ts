import { describe, it, expect } from "vitest";
import { verdictClass, confidenceClass, classificationClass, acClassificationCounts } from "./deliveryLabels";

/**
 * A lib guarda só a variante de COR: os rótulos saíram daqui e viraram
 * domain:verdict / confidence / acClassification / deliveryAnswer, traduzidos
 * na UI. O texto é coberto por DeliveryReportBlock.test.tsx e i18n.test.ts.
 */
describe("classes de cor por valor canônico", () => {
  it("mapeia os enums conhecidos", () => {
    expect(verdictClass("approved_with_caveats")).toBe("caveats");
    expect(confidenceClass("not_recorded")).toBe("not-recorded");
    expect(classificationClass("partially_met")).toBe("partial");
  });

  it("fallback: enum desconhecido cai em 'unknown' em vez de sumir", () => {
    expect(verdictClass("shipped_to_mars")).toBe("unknown");
    expect(confidenceClass("")).toBe("unknown");
    expect(classificationClass("kinda_met")).toBe("unknown");
  });
});

describe("acClassificationCounts", () => {
  it("conta por classificação na ordem canônica", () => {
    const acs = [
      { classification: "met" }, { classification: "met" },
      { classification: "partially_met" }, { classification: "not_met" },
    ];
    expect(acClassificationCounts(acs)).toEqual([
      ["met", 2], ["partially_met", 1], ["not_met", 1],
    ]);
  });

  it("vazio → lista vazia", () => {
    expect(acClassificationCounts([])).toEqual([]);
  });

  it("classificação desconhecida entra após as canônicas", () => {
    const acs = [{ classification: "new_enum" }, { classification: "met" }];
    expect(acClassificationCounts(acs)).toEqual([["met", 1], ["new_enum", 1]]);
  });
});
