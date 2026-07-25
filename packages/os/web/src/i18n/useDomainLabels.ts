import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { SpecStatus, TaskState } from "../../../src/store/types";

/**
 * Tradução dos VALORES do domínio (status, estado de task, veredito…).
 *
 * Existe porque essas chaves são montadas em runtime a partir do dado que vem
 * do backend — `domain:specStatus.${spec.status}` —, e chave montada escapa da
 * checagem estática do TypeScript. Tipar cada helper pelo union do store
 * devolve a garantia: o TS exige que o valor passado seja um dos casos
 * conhecidos, e um valor novo do coletor cai no fallback em vez de sumir.
 */

/** Gênero gramatical do sujeito da frase: "bloqueado" (badge) vs "bloqueada" (a sessão). */
export type Gender = "masculine" | "feminine";

export function useDomainLabels() {
  const { t } = useTranslation("domain");

  return useMemo(() => {
    const ctx = (gender: Gender) => {
      return gender === "feminine" ? { context: "feminine" } : {};
    };

    return {
      specStatus: (status: SpecStatus, gender: Gender = "masculine"): string => {
        return t(`specStatus.${status}` as never, ctx(gender));
      },
      taskState: (state: TaskState): string => {
        return t(`taskState.${state}` as never);
      },
      verdict: (value: string): string => {
        return t(`verdict.${value}` as never, { defaultValue: value });
      },
      confidence: (value: string): string => {
        return t(`confidence.${value}` as never, { defaultValue: value });
      },
      acClassification: (value: string, count = 1): string => {
        return t(`acClassification.${value}` as never, { count, defaultValue: value });
      },
      deliveryAnswer: (key: string): string => {
        return t(`deliveryAnswer.${key}` as never, { defaultValue: key });
      },
      /**
       * Motivo de atenção. `blocked` com task identificada ganha a variante que
       * nomeia a task; kind desconhecido (coletor mais novo que a UI) cai no
       * genérico em vez de sumir da tela.
       */
      attention: (reason: { kind: string; taskId?: string }): string => {
        if (reason.kind === "blocked" && reason.taskId) {
          return t("attention.blocked_task", { task: reason.taskId });
        }
        return t(`attention.${reason.kind}` as never, { defaultValue: t("attention.unknown") });
      },
      /** Erro do backend: traduz pelo código canônico, nunca pela mensagem. */
      error: (code: string | null | undefined): string => {
        return t(`error.${code ?? "unknown"}` as never, { defaultValue: t("error.unknown") });
      },
    };
  }, [t]);
}
