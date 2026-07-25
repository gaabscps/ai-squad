// Registra os matchers de DOM (toBeInTheDocument, etc.). Só estende o expect —
// seguro de importar mesmo nos testes de backend (ambiente node), pois os
// matchers só rodam quando chamados, dentro dos testes jsdom.
import "@testing-library/jest-dom/vitest";

// Inicializa o i18n do front travado em pt-BR, com os recursos reais. Trava o
// idioma (e pula o detector) para as asserções por texto seguirem
// determinísticas; como o i18next tem instância global, isto vale para os 27
// arquivos de teste de componente sem que nenhum precise de provider.
// Chave errada faz o i18next devolver a chave crua, o getByText falha e denuncia.
import { initI18n } from "./web/src/i18n";
initI18n({ lng: "pt-BR" });
