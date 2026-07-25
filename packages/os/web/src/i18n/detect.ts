/**
 * Idiomas suportados pela interface do aiOS e a regra de normalização.
 *
 * Só trata do CHROME (moldura da UI). O conteúdo observado — narrativa,
 * resumo de produto, parecer, trail — segue o `output_locale` gravado no
 * session.yml daquela sessão e nunca passa por aqui.
 */
export const SUPPORTED_LOCALES = ["pt-BR", "en-US"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** Idioma-fonte: é onde as chaves nascem e para onde o fallback cai. */
export const DEFAULT_LOCALE: Locale = "pt-BR";

/** Chave do localStorage onde a escolha manual do usuário fica gravada. */
export const LOCALE_STORAGE_KEY = "aios.locale";

/**
 * Reduz qualquer tag de idioma ao par suportado: tudo que começa com `pt`
 * (pt, pt-BR, pt-br, pt-PT) vira "pt-BR"; qualquer outra coisa vira "en-US".
 */
export function normalizeLocale(raw: string | null | undefined): Locale {
  if (!raw) return DEFAULT_LOCALE;
  return raw.toLowerCase().startsWith("pt") ? "pt-BR" : "en-US";
}

/**
 * Nome de cada idioma escrito NO PRÓPRIO idioma (endônimo) e a sigla curta do
 * seletor. Não são tradução e por isso não vivem nos arquivos de locale: um
 * falante de inglês precisa reconhecer "Português" mesmo com a interface em
 * inglês, e vice-versa.
 */
export const LOCALE_ENDONYM: Record<Locale, string> = {
  "pt-BR": "Português",
  "en-US": "English",
};

export const LOCALE_SHORT: Record<Locale, string> = {
  "pt-BR": "PT",
  "en-US": "EN",
};

/** True quando o valor já é um locale suportado exatamente como escrito. */
export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/**
 * Configuração do i18next-browser-languagedetector: a escolha manual gravada
 * no localStorage tem prioridade sobre o idioma do navegador/sistema, e toda
 * detecção passa pela normalização acima.
 */
export const detectionOptions = {
  order: ["localStorage", "navigator"],
  lookupLocalStorage: LOCALE_STORAGE_KEY,
  caches: ["localStorage"],
  convertDetectedLanguage: normalizeLocale,
};
