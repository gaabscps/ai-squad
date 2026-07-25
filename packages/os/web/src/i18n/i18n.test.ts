import { describe, it, expect, beforeEach, afterEach } from "vitest";
import i18next from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { resources, NAMESPACES } from "./resources";
import {
  normalizeLocale,
  isLocale,
  detectionOptions,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  DEFAULT_LOCALE,
} from "./detect";

/**
 * Sufixos que o i18next resolve sozinho: as seis formas de plural do CLDR e os
 * contextos declarados pelo projeto. Cada idioma tem as suas (português usa
 * gênero gramatical que o inglês não tem), então a paridade compara a chave
 * BASE, e não a forma sufixada.
 */
const RESOLVED_SUFFIXES = [
  "_zero", "_one", "_two", "_few", "_many", "_other", // plural (Intl.PluralRules)
  "_feminine",                                        // contexto declarado do projeto
];

function baseKey(key: string): string {
  for (const suffix of RESOLVED_SUFFIXES) {
    if (key.endsWith(suffix)) return key.slice(0, -suffix.length);
  }
  return key;
}

/** Achata { a: { b: "x" } } em ["a.b"], que é o formato da chave no t(). */
function flatten(obj: unknown, prefix = ""): string[] {
  if (typeof obj !== "object" || obj === null) return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    flatten(v, prefix ? `${prefix}.${k}` : k),
  );
}

function leafValues(obj: unknown, prefix = ""): [string, string][] {
  if (typeof obj !== "object" || obj === null) return [[prefix, String(obj)]];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    leafValues(v, prefix ? `${prefix}.${k}` : k),
  );
}

function baseKeysOf(ns: string, locale: "pt-BR" | "en-US"): Set<string> {
  const bundle = resources[locale][ns as keyof (typeof resources)["pt-BR"]];
  return new Set(flatten(bundle).map(baseKey));
}

describe("paridade de chaves entre os idiomas", () => {
  for (const ns of NAMESPACES) {
    it(`${ns}: en-US cobre todas as chaves de pt-BR`, () => {
      const faltando = [...baseKeysOf(ns, "pt-BR")].filter((k) => !baseKeysOf(ns, "en-US").has(k));
      expect(faltando, `chaves sem tradução em en-US/${ns}.json`).toEqual([]);
    });

    it(`${ns}: pt-BR não tem buraco em relação a en-US`, () => {
      const sobrando = [...baseKeysOf(ns, "en-US")].filter((k) => !baseKeysOf(ns, "pt-BR").has(k));
      expect(sobrando, `chaves que existem só em en-US/${ns}.json`).toEqual([]);
    });
  }
});

describe("sanidade dos recursos", () => {
  for (const locale of SUPPORTED_LOCALES) {
    it(`${locale}: nenhum texto vazio`, () => {
      const vazios = NAMESPACES.flatMap((ns) =>
        leafValues(resources[locale][ns as keyof (typeof resources)["pt-BR"]])
          .filter(([, v]) => v.trim() === "")
          .map(([k]) => `${ns}:${k}`),
      );
      expect(vazios).toEqual([]);
    });
  }

  it("as variáveis de interpolação batem entre os dois idiomas", () => {
    const vars = (s: string) => [...s.matchAll(/\{\{(\w+)}}/g)].map((m) => m[1]).sort();
    const divergentes: string[] = [];
    for (const ns of NAMESPACES) {
      const pt = new Map(leafValues(resources["pt-BR"][ns as keyof (typeof resources)["pt-BR"]]));
      const en = new Map(leafValues(resources["en-US"][ns as keyof (typeof resources)["pt-BR"]]));
      for (const [key, ptValue] of pt) {
        const enValue = en.get(key);
        if (enValue === undefined) continue; // coberto pelo teste de paridade
        if (vars(ptValue).join() !== vars(enValue).join()) divergentes.push(`${ns}:${key}`);
      }
    }
    expect(divergentes, "mesma chave com variáveis diferentes nos dois idiomas").toEqual([]);
  });
});

describe("normalizeLocale", () => {
  it.each([
    ["pt", "pt-BR"],
    ["pt-BR", "pt-BR"],
    ["pt-br", "pt-BR"],
    ["pt-PT", "pt-BR"],
    ["en", "en-US"],
    ["en-GB", "en-US"],
    ["fr-FR", "en-US"],
  ])("%s vira %s", (raw, esperado) => {
    expect(normalizeLocale(raw)).toBe(esperado);
  });

  it("sem valor cai no idioma-fonte", () => {
    expect(normalizeLocale(null)).toBe(DEFAULT_LOCALE);
    expect(normalizeLocale(undefined)).toBe(DEFAULT_LOCALE);
    expect(normalizeLocale("")).toBe(DEFAULT_LOCALE);
  });

  it("isLocale só aceita os suportados", () => {
    expect(isLocale("pt-BR")).toBe(true);
    expect(isLocale("en-US")).toBe(true);
    expect(isLocale("pt")).toBe(false);
    expect(isLocale(42)).toBe(false);
  });
});

describe("detecção do idioma inicial", () => {
  const navegadorOriginal = navigator.language;

  // O detector lê navigator.languages (a lista ordenada de preferências do
  // usuário) antes de navigator.language, então o fake precisa cobrir as duas.
  function fingirNavegador(lang: string) {
    Object.defineProperty(navigator, "language", { value: lang, configurable: true });
    Object.defineProperty(navigator, "languages", { value: [lang], configurable: true });
  }

  async function detectar() {
    const inst = i18next.createInstance();
    await inst.use(LanguageDetector).init({
      resources,
      ns: NAMESPACES as unknown as string[],
      defaultNS: "common",
      fallbackLng: DEFAULT_LOCALE,
      supportedLngs: [...SUPPORTED_LOCALES],
      detection: detectionOptions,
      initImmediate: false,
    });
    return inst;
  }

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    fingirNavegador(navegadorOriginal);
    localStorage.clear();
  });

  it("sem escolha gravada, segue o idioma do navegador", async () => {
    fingirNavegador("pt-BR");
    expect((await detectar()).resolvedLanguage).toBe("pt-BR");
  });

  it("navegador em inglês cai em en-US", async () => {
    fingirNavegador("en-GB");
    expect((await detectar()).resolvedLanguage).toBe("en-US");
  });

  it("idioma não suportado cai em en-US", async () => {
    fingirNavegador("fr-FR");
    expect((await detectar()).resolvedLanguage).toBe("en-US");
  });

  it("escolha gravada vence o navegador", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "en-US");
    fingirNavegador("pt-BR");
    expect((await detectar()).resolvedLanguage).toBe("en-US");
  });

  it("trocar de idioma grava a escolha para a próxima visita", async () => {
    fingirNavegador("pt-BR");
    const inst = await detectar();
    await inst.changeLanguage("en-US");
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en-US");
  });
});

describe("tradução resolvida", () => {
  it("a mesma chave devolve textos diferentes por idioma", async () => {
    const inst = i18next.createInstance();
    await inst.init({
      resources,
      ns: NAMESPACES as unknown as string[],
      defaultNS: "common",
      lng: "pt-BR",
      fallbackLng: DEFAULT_LOCALE,
      initImmediate: false,
    });
    expect(inst.t("domain:verdict.approved_with_caveats")).toBe("Aprovado com ressalvas");
    await inst.changeLanguage("en-US");
    expect(inst.t("domain:verdict.approved_with_caveats")).toBe("Approved with caveats");
  });

  it("zero usa a forma _zero, não o singular que o CLDR daria em pt-BR", async () => {
    // Em português a categoria "one" do CLDR cobre 0 e 1, então sem a forma
    // _zero o card mostraria "0 feature". O uso corrente é "0 features".
    const inst = i18next.createInstance();
    await inst.init({
      resources,
      ns: NAMESPACES as unknown as string[],
      defaultNS: "common",
      lng: "pt-BR",
      fallbackLng: DEFAULT_LOCALE,
      initImmediate: false,
    });
    expect(inst.t("overview:delivery.features", { count: 0 })).toBe("features");
    expect(inst.t("overview:delivery.features", { count: 1 })).toBe("feature");
    expect(inst.t("overview:delivery.features", { count: 2 })).toBe("features");
  });

  it("o contexto de gênero existe em pt-BR e some em en-US", async () => {
    const inst = i18next.createInstance();
    await inst.init({
      resources,
      ns: NAMESPACES as unknown as string[],
      defaultNS: "common",
      lng: "pt-BR",
      fallbackLng: DEFAULT_LOCALE,
      initImmediate: false,
    });
    expect(inst.t("domain:specStatus.blocked")).toBe("bloqueado");
    expect(inst.t("domain:specStatus.blocked", { context: "feminine" })).toBe("bloqueada");
    // Em inglês não há gênero: o contexto não existe e o i18next cai na base.
    await inst.changeLanguage("en-US");
    expect(inst.t("domain:specStatus.blocked", { context: "feminine" })).toBe("blocked");
  });
});
