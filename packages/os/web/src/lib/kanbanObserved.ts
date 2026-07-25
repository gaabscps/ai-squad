import type { Spec } from "../../../src/store/types";
import type { SpecWithProject } from "./kanban";
// Rexporta helpers agnósticos de modo: componentes que precisam só de flattenSpecs
// ou matchesQuery não precisam saber de qual módulo vieram.
export { flattenSpecs, matchesQuery } from "./kanban";
export type { SpecWithProject } from "./kanban";

// ─── Colunas ──────────────────────────────────────────────────────────────────

export type ColumnKey = "attention" | "running" | "deploy" | "done";

/**
 * As 4 colunas do board observado, na ordem de exibição. Só a chave: o rótulo
 * é responsabilidade da camada de apresentação (board:column.<key>), porque
 * esta lib é pura e não conhece idioma.
 */
export const COLUMN_KEYS: ColumnKey[] = ["attention", "running", "deploy", "done"];

// ─── Mapeamento spec → coluna ──────────────────────────────────────────────────

/**
 * Coluna de um card observado. Regra de prioridade (primeira condição vence):
 * 1. Qualquer status que exige atenção humana → attention.
 * 2. Terminais (done + abandoned) → done.
 * 3. Qualquer outro → running.
 */
export function columnForSpec(spec: Spec): ColumnKey {
  const s = spec.status;
  if (
    s === "needs_attention" ||
    s === "unreadable"      ||
    s === "blocked"         ||
    s === "escalated"       ||
    s === "paused"
  ) return "attention";
  if (s === "done" || s === "abandoned") return "done";
  return "running";
}

// ─── Motivo de atenção ─────────────────────────────────────────────────────────

// kind usa string (não union literal fechada) para permitir passthrough de attentionKind
// desconhecidos sem quebrar o TypeScript — kinds conhecidos são os 5 listados, mas
// versões futuras do coletor podem emitir novos valores que o card exibe genericamente.
export interface AttentionReason {
  kind: string;      // known: "input" | "unreadable" | "blocked" | "escalated" | "paused"
  taskId?: string;   // só em blocked, quando dá pra apontar a task travada
}

/**
 * Motivo de a spec estar em "Precisa de você"; null se não estiver.
 * Devolve só o IDENTIFICADOR do motivo: o rótulo é responsabilidade da camada
 * de apresentação (domain:attention.<kind>), porque esta lib não conhece idioma.
 * Para needs_attention, lê spec.observed.attentionKind (fallback "input");
 * kinds desconhecidos passam adiante e a UI resolve no rótulo genérico.
 */
export function attentionReason(spec: Spec): AttentionReason | null {
  if (spec.status === "needs_attention") {
    return { kind: spec.observed?.attentionKind ?? "input" };
  }
  if (spec.status === "unreadable") return { kind: "unreadable" };
  // Mantém compatibilidade de STATUS com statuses SDD que também caem em attention (health.auditException não é consultado aqui)
  if (spec.status === "blocked") {
    const blocked = spec.tasks.find((t) => t.state === "blocked");
    return blocked ? { kind: "blocked", taskId: blocked.id } : { kind: "blocked" };
  }
  if (spec.status === "escalated") return { kind: "escalated" };
  if (spec.status === "paused")    return { kind: "paused" };
  return null;
}

// ─── Arquivamento ──────────────────────────────────────────────────────────────

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Sessão arquivada = done OU abandoned, com data conhecida, parada há mais que o limite.
 * `now` entra por parâmetro (testável sem mexer no relógio).
 * Sem lastActivityAt → conservador, NÃO arquiva.
 * Limite é exclusivo: idade == limite ainda aparece.
 */
export function isArchived(spec: Spec, now: number, archiveAfterDays: number): boolean {
  if (spec.status !== "done" && spec.status !== "abandoned") return false;
  if (spec.lastActivityAt == null) return false;
  const ageDays = (now - Date.parse(spec.lastActivityAt)) / DAY_MS;
  return ageDays > archiveAfterDays;
}

// ─── Dormência ────────────────────────────────────────────────────────────────

export const DORMANT_AFTER_DAYS = 3;

/**
 * Sessão dormente = não-terminal, parada há mais que o limite. Sai das colunas
 * ativas por gravidade (ninguém fecha sessão por disciplina); volta sozinha se
 * houver atividade nova. Terminais não dormem — isArchived cuida deles.
 * Estados de atenção também não dormem — o que espera o humano fica visível.
 * Sem lastActivityAt → conservador, NÃO dorme. Limite exclusivo, como isArchived.
 */
export function isDormant(spec: Spec, now: number, dormantAfterDays: number = DORMANT_AFTER_DAYS): boolean {
  if (spec.status === "done" || spec.status === "abandoned") return false;
  if (columnForSpec(spec) === "attention") return false; // dívida com humano não se esconde
  if (spec.lastActivityAt == null) return false;
  const ageDays = (now - Date.parse(spec.lastActivityAt)) / DAY_MS;
  return ageDays > dormantAfterDays;
}

// ─── Agrupamento por coluna ───────────────────────────────────────────────────

/**
 * Agrupa os itens em 4 baldes (attention / running / deploy / done),
 * preservando a ordem de entrada dentro de cada balde. O balde deploy fica
 * sempre vazio aqui: columnForSpec (Specs, modo SDD legado) nunca devolve
 * "deploy" — o estado de entrega manual só existe na camada de feature
 * (kanbanFeatures.ts). O balde existe só pra satisfazer o ColumnKey compartilhado.
 */
export function bucketByColumn(items: SpecWithProject[]): Record<ColumnKey, SpecWithProject[]> {
  const buckets: Record<ColumnKey, SpecWithProject[]> = {
    attention: [],
    running:   [],
    deploy:    [],
    done:      [],
  };
  for (const item of items) buckets[columnForSpec(item.spec)].push(item);
  return buckets;
}
