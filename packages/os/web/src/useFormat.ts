import { useMemo } from "react";
import { useLocale } from "./i18n/useLocale";
import { fmtDate, fmtRelativeTime, fmtUsd, fmtTokens, fmtDurationBetween } from "./format";

/**
 * Os formatadores já amarrados ao locale ativo da interface, para o componente
 * não precisar passar locale à mão em cada chamada. As funções puras de
 * format.ts continuam disponíveis para uso fora de React (lib/).
 */
export function useFormat() {
  const { locale } = useLocale();
  return useMemo(
    () => ({
      locale,
      fmtDate: (iso: string | null) => fmtDate(iso, locale),
      fmtUsd: (v: number | null) => fmtUsd(v, locale),
      fmtRelativeTime: (iso: string | null, now?: number) => fmtRelativeTime(iso, locale, now),
      fmtTokens,
      fmtDurationBetween,
    }),
    [locale],
  );
}
