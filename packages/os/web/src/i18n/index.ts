/**
 * Monta a instância do i18next usada pelo front do aiOS.
 *
 * Em produção o idioma inicial vem do detector (localStorage → navigator).
 * Em teste, `initI18n({ lng: "pt-BR" })` trava o idioma e pula o detector,
 * para as asserções por texto continuarem determinísticas.
 */
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { DEFAULT_LOCALE, detectionOptions, type Locale } from "./detect";
import { NAMESPACES, resources } from "./resources";

const isDev = Boolean(import.meta.env?.DEV);

export function initI18n(options: { lng?: Locale } = {}) {
  if (i18n.isInitialized) return i18n;

  const chain = i18n.use(initReactI18next);
  if (!options.lng) chain.use(LanguageDetector);

  chain.init({
    resources,
    ns: NAMESPACES as unknown as string[],
    defaultNS: "common",
    // Fallback no idioma-fonte: se uma chave sumir em runtime o usuário vê
    // português, e não a chave crua. O teste de paridade é quem garante que
    // isso não aconteça; o missingKeyHandler abaixo denuncia em dev.
    fallbackLng: DEFAULT_LOCALE,
    supportedLngs: ["pt-BR", "en-US"],
    lng: options.lng,
    detection: options.lng ? undefined : detectionOptions,
    interpolation: { escapeValue: false }, // React já escapa
    saveMissing: isDev,
    missingKeyHandler: isDev
      ? (lngs, ns, key) => {
          console.warn(`[i18n] chave ausente: ${ns}:${key} (${lngs.join(", ")})`);
        }
      : undefined,
    returnNull: false,
  });

  return i18n;
}

export { i18n };
export * from "./detect";
export { NAMESPACES, resources, type Namespace } from "./resources";
