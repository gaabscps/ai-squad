import { describe, it, expect, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { i18n } from "../i18n";
import { TopBar } from "./TopBar";

/**
 * Troca de idioma de ponta a ponta: clicar no seletor re-renderiza a TopBar
 * inteira no outro idioma. O setup global deixa o i18n em pt-BR, então cada
 * teste devolve o idioma ao final para não vazar nos outros 27 arquivos.
 */
function setup() {
  render(
    <TopBar
      connected
      query=""
      onQuery={() => {}}
      view="kanban"
      onView={() => {}}
      onOpenFolderManager={() => {}}
    />,
  );
}

describe("LocaleSwitcher", () => {
  // Devolve o idioma ao default para não vazar nos outros arquivos de teste.
  // Dentro de act() porque changeLanguage re-renderiza quem ainda está montado.
  afterEach(async () => {
    await act(async () => {
      await i18n.changeLanguage("pt-BR");
    });
  });

  it("marca o idioma ativo como pressionado", () => {
    setup();
    expect(screen.getByRole("button", { name: "Português" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "false");
  });

  it("o nome de cada idioma aparece no próprio idioma", () => {
    setup();
    expect(screen.getByRole("button", { name: "Português" })).toHaveTextContent("PT");
    expect(screen.getByRole("button", { name: "English" })).toHaveTextContent("EN");
  });

  it("clicar em EN traduz a barra inteira", async () => {
    setup();
    expect(screen.getByRole("button", { name: /tabela/i })).toBeInTheDocument();
    expect(screen.getByText("ao vivo")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "English" }));

    expect(screen.getByRole("button", { name: "Table" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Folders" })).toBeInTheDocument();
    expect(screen.getByText("live")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("search spec, project…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /tabela/i })).not.toBeInTheDocument();
  });

  it("voltar para PT restaura os textos em português", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "English" }));
    await userEvent.click(screen.getByRole("button", { name: "Português" }));
    expect(screen.getByRole("button", { name: /arquivadas/i })).toBeInTheDocument();
  });

  // A persistência da escolha NÃO é testada aqui: o setup global trava o idioma
  // em pt-BR e com isso pula o LanguageDetector, que é justamente quem grava no
  // localStorage. Quem cobre isso é i18n.test.ts, numa instância com detector
  // ("trocar de idioma grava a escolha para a próxima visita").
});
