import { useTranslation } from "react-i18next";
import { useLocale } from "../i18n/useLocale";
import { SUPPORTED_LOCALES, LOCALE_ENDONYM, LOCALE_SHORT } from "../i18n/detect";

/**
 * Seletor PT | EN da interface. Mostra a sigla curta e usa o nome do idioma no
 * próprio idioma como rótulo acessível. A escolha é persistida pelo detector do
 * i18next e passa a ter prioridade sobre o idioma do navegador.
 */
export function LocaleSwitcher() {
  const { t } = useTranslation("board");
  const { locale, setLocale } = useLocale();

  return (
    <div className="seg-locale" role="group" aria-label={t("topbar.locale.aria")}>
      {SUPPORTED_LOCALES.map((l) => {
        return (
          <button
            key={l}
            type="button"
            lang={l}
            className={locale === l ? "on" : ""}
            aria-pressed={locale === l}
            aria-label={LOCALE_ENDONYM[l]}
            onClick={() => setLocale(l)}
          >
            {LOCALE_SHORT[l]}
          </button>
        );
      })}
    </div>
  );
}
