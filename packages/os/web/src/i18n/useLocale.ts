/**
 * Locale ativo da interface + troca. A escolha manual é persistida pelo
 * detector (caches: ["localStorage"]) e passa a ter prioridade sobre o
 * idioma do navegador nas próximas visitas.
 */
import { useTranslation } from "react-i18next";
import { normalizeLocale, type Locale } from "./detect";

export function useLocale(): { locale: Locale; setLocale: (next: Locale) => void } {
  const { i18n } = useTranslation();
  return {
    locale: normalizeLocale(i18n.resolvedLanguage ?? i18n.language),
    setLocale: (next: Locale) => {
      void i18n.changeLanguage(next);
    },
  };
}
