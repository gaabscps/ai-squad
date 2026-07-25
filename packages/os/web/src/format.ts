import { DEFAULT_LOCALE, type Locale } from "./i18n/detect";

/**
 * Formatadores de apresentação. Funções puras: recebem o locale por parâmetro
 * em vez de ler do React, para seguirem testáveis fora de componente (lib/
 * overview.ts e lib/buildStory.ts também as usam). Dentro de componente,
 * prefira o hook useFormat(), que já injeta o locale ativo.
 *
 * O locale é opcional durante a migração para i18n: quem ainda não passa cai
 * no idioma-fonte. Quando todos os call sites estiverem migrados, o parâmetro
 * vira obrigatório e o TypeScript aponta os que sobraram.
 */

/**
 * Formata tokens compactos: 1_400_000 → "1.4M", 775_000 → "775K", 350 → "350".
 * Espelha o fmt_tokens do report do ai-squad. NÃO recalcula nada — só formata
 * um número que já existe no CostRollup. Notação técnica: não varia por idioma,
 * de propósito, para manter a paridade visual com o report.
 */
export function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

/** Formata $ na convenção do locale; null (sem dados de custo) vira "—". */
export function fmtUsd(v: number | null, locale: Locale = DEFAULT_LOCALE): string {
  if (v === null) return "—";
  return new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(v);
}

/**
 * Formata um instante ISO como data/hora local do locale:
 * "12/06/2026, 07:00" em pt-BR, "06/12/2026, 07:00 AM" em en-US.
 * null ou data inválida viram "—".
 */
export function fmtDate(iso: string | null, locale: Locale = DEFAULT_LOCALE): string {
  if (!iso) return "—";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "—";
  return new Date(t).toLocaleString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Duração entre dois ISO; null se faltar uma ponta ou forem inválidos.
 * A notação ("2h 14min") é idêntica nos dois idiomas, então não passa por
 * tradução — criar chave para texto que nunca varia seria overhead sem retorno.
 */
export function fmtDurationBetween(startIso: string | null, endIso: string | null): string | null {
  if (!startIso || !endIso) return null;
  const a = Date.parse(startIso), b = Date.parse(endIso);
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return null;
  const min = Math.round((b - a) / 60000);
  if (min < 1) return "<1min";
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h}h ${m}min` : `${h}h`;
}

/**
 * Tempo relativo ao agora via Intl.RelativeTimeFormat, que já conhece as regras
 * de plural e a ordem das palavras de cada idioma: "há 6 min." / "6 min. ago".
 * `now` é injetável para teste. null ou data inválida viram "—".
 *
 * Menos de um minuto usa numeric:"auto" para render "agora"/"now"; o resto usa
 * numeric:"always" para não virar "ontem"/"anteontem", que perde precisão num
 * painel de observabilidade.
 */
export function fmtRelativeTime(
  iso: string | null,
  locale: Locale = DEFAULT_LOCALE,
  now: number = Date.now(),
): string {
  if (!iso) return "—";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "—";

  const secs = Math.max(0, Math.round((now - t) / 1000));
  if (secs < 60) {
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" })
      .format(0, "second");
  }

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "always", style: "short" });
  const mins = Math.floor(secs / 60);
  if (mins < 60) return rtf.format(-mins, "minute");
  const hours = Math.floor(mins / 60);
  if (hours < 24) return rtf.format(-hours, "hour");
  return rtf.format(-Math.floor(hours / 24), "day");
}
