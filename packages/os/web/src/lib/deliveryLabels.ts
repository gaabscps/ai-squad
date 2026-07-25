// Apresentação do delivery-report. SEMPRE chaveado pelo valor inglês canônico
// (a UI nunca roteia sobre rótulo traduzido). Aqui vive só a VARIANTE DE COR;
// os rótulos são traduzidos na UI via domain:verdict / confidence /
// acClassification / deliveryAnswer. Valor desconhecido cai em "unknown", então
// um enum novo do chronicler ainda aparece na tela.

function classOf(map: Record<string, string>, value: string): string {
  return map[value] ?? "unknown";
}

const VERDICT_CLASS: Record<string, string> = {
  approved: "approved",
  approved_with_caveats: "caveats",
  needs_changes: "changes",
  blocked: "blocked",
  needs_human_review: "human",
};
export function verdictClass(value: string): string {
  return classOf(VERDICT_CLASS, value);
}

const CONFIDENCE_CLASS: Record<string, string> = {
  recorded: "recorded",
  inferred: "inferred",
  not_recorded: "not-recorded",
};
export function confidenceClass(value: string): string {
  return classOf(CONFIDENCE_CLASS, value);
}

const CLASSIFICATION_CLASS: Record<string, string> = {
  met: "met",
  partially_met: "partial",
  not_met: "not-met",
  not_validated: "not-validated",
};
export function classificationClass(value: string): string {
  return classOf(CLASSIFICATION_CLASS, value);
}

/**
 * Conta os ACs por classificação na ordem canônica
 * (met → partial → not_met → not_validated, depois os desconhecidos).
 * Devolve pares, não frase: quem renderiza monta o texto com plural traduzido.
 */
export function acClassificationCounts(acs: { classification: string }[]): [string, number][] {
  const order = ["met", "partially_met", "not_met", "not_validated"];
  const counts = new Map<string, number>();
  for (const ac of acs) counts.set(ac.classification, (counts.get(ac.classification) ?? 0) + 1);
  const keys = [
    ...order.filter((k) => counts.has(k)),
    ...[...counts.keys()].filter((k) => !order.includes(k)),
  ];
  return keys.map((k) => [k, counts.get(k)!]);
}
