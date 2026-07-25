# Design: i18n bilíngue do aiOS (pt-BR / en-US)

**Sessão observada:** OBS-014 · **Feature:** `ft-i18n-aios` · **Data:** 2026-07-25

## Problema

Todo o front do aiOS (`packages/os/web`) tem texto em português cravado no JSX.
Não existe nenhuma camada de i18n. O objetivo é tornar a interface bilíngue
(pt-BR e en-US), escolhendo o idioma inicial pelo navegador/sistema do usuário,
com um padrão de chaves escalável e registrado no steering do projeto.

## Levantamento (estado antes da mudança)

| O que | Número |
|---|---|
| Componentes em `web/src/components` | 27 |
| LOC de front sem testes | ~4.5k |
| Asserções de teste por texto visível (`getByText` e cia.) | 450 |
| Locale cravado | `format.ts:25` usa `toLocaleString("pt-BR")` |
| Erros do servidor | `src/ui/app.ts` já devolve código canônico (`OUTSIDE_HOME`) + mensagem pt |

## Decisões

### D1. Motor: `react-i18next`

Escolhido sobre `react-intl`/FormatJS e sobre uma solução caseira com Context.

- **Critério:** padrão de facto do ecossistema React e transferível para outros
  projetos; traz detecção de idioma, plural via `Intl.PluralRules`, interpolação
  e namespaces prontos.
- **Rejeitado `react-intl`:** ICU MessageFormat completo só compensa com pipeline
  de tradutor externo (Crowdin/Lokalise); custa API verbosa e plugin de build.
- **Rejeitado caseiro:** ~80 linhas e tipagem exaustiva de graça, mas plural e
  interpolação viram código próprio e o padrão não é transferível.
- **Trade-off aceito:** ~30 kB de dependência num app local (peso irrelevante
  aqui) e um setup de tipagem que o caseiro daria sem esforço.

### D2. Idioma da interface ≠ idioma do conteúdo observado

Duas coisas distintas que não podem se misturar:

- **Chrome** (moldura da UI: botões, colunas, rótulos) segue o locale escolhido
  pelo usuário. É o que passa pelo `t()`.
- **Conteúdo observado** (narrativa da sessão, resumo de produto, parecer,
  trail, delivery report) segue o `output_locale` gravado no `session.yml`
  daquela sessão. É dado histórico e **nunca** passa pelo `t()`.

### D3. Escopo: só o front

Backend, CLI e agentes ficam de fora. O servidor continua devolvendo código de
erro canônico; quem traduz é o front.

### D4. Testes rodam em pt-BR real

O i18n é inicializado uma vez em `vitest.setup.ts` (arquivo já compartilhado
pelos 27 testes via `setupFiles`) travado em `pt-BR` com os recursos reais.

- As 450 asserções continuam intactas.
- Efeito colateral desejado: chave errada faz o i18next devolver a chave crua,
  o `getByText` falha e denuncia o erro.
- **Rejeitado `cimode`** (asserções migram para chaves): custa reescrever 450
  linhas e piora o teste, porque assertar chave prova que o componente chamou o
  i18n, não que o usuário lê a frase certa.

### D5. Detecção com override persistido

`localStorage` (chave `aios.locale`) tem prioridade sobre `navigator.language`.
Qualquer coisa começando com `pt` cai em `pt-BR`; o resto cai em `en-US`.
Seletor `PT | EN` discreto na `TopBar`.

- **Rejeitado só-detectar:** para ver o app em inglês seria preciso mudar o
  idioma do sistema inteiro, o que inviabiliza testar a tradução no dia a dia.

## Arquitetura

```
packages/os/web/src/i18n/
  index.ts          initI18n(): monta e configura a instância
  detect.ts         resolveInitialLocale(): localStorage → navigator → fallback
  useLocale.ts      hook: locale atual + setLocale()
  types.d.ts        declaration merging: tipa t() com as chaves reais
  locales/
    pt-BR/  common.json  board.json  overview.json  drawer.json  folders.json  domain.json
    en-US/  (os mesmos seis)
```

**JSON e não TS:** formato nativo do i18next e consumível por ferramenta de
tradução sem conversão. Preço: JSON não aceita comentário.

**`pt-BR` é a fonte da verdade** das chaves; `en-US` é derivado. O teste de
paridade usa pt-BR como referência.

### Namespaces (seis, por área de produto)

Corte por área e não por componente: componente é volátil (renomeia, quebra em
dois, muda de pasta), área de produto é estável.

| Namespace | Cobre |
|---|---|
| `common` | ações, estados, vazios, erros genéricos, unidades de duração |
| `board` | TopBar, Kanban, SpecTable, FeatureCard, filtros |
| `overview` | a home agregada |
| `drawer` | DetailDrawer, Timeline, narrativa, diff, delivery report, export, produto |
| `folders` | FolderManager |
| `domain` | status, fases, papéis, veredito, códigos de erro (tradução de valor) |

`product` e `export` foram absorvidos por `drawer`: o `ExportPage` reproduz o
drawer em tela cheia e o `ProductSummary` é um bloco dele, então namespaces
separados criariam strings duplicadas.

**Regra de reuso:** string usada por duas áreas sobe para `common`. Uma área
nunca importa chave de outra.

### Nomeação das chaves

1. **Semântica, nunca o texto.** `board:column.awaitingDeploy`, não
   `board:aguardandoDeploy`. O texto muda; a chave não.
2. **Dois ou três níveis** dentro do namespace: `<superfície>.<elemento>.<variante>`.
3. **camelCase** nos segmentos.
4. **Sufixo de papel na UI:** `.label`, `.title`, `.placeholder`, `.tooltip`,
   `.aria`, `.empty`, `.error`, `.cta`.
5. **Plural pelo sufixo nativo** do i18next (`_one`, `_other`), resolvido por
   `Intl.PluralRules`.
6. **Interpolação nomeada:** `{{count}}`, `{{project}}`; nunca posicional.
7. **Exceção deliberada:** chave de domínio termina no valor cru do backend
   (`domain:specStatus.in_progress`), porque é montada como
   `` t(`domain:specStatus.${spec.status}`) `` e o backend usa `snake_case`.
   Camelizar exigiria uma tabela de conversão a mais para quebrar.

### Tipagem (fecha o silêncio do i18next)

- **Compilação:** `types.d.ts` faz declaration merging em `CustomTypeOptions`,
  então chave inexistente é erro de TS e o editor autocompleta.
- **Runtime dinâmico:** helpers tipados pelo union do store
  (`tSpecStatus(status: SpecStatus)`) garantem cobertura exaustiva.
- **Teste:** paridade de chaves pt-BR × en-US falha listando o que faltou.
- **Fallback:** `fallbackLng: "pt-BR"` para não mostrar chave crua ao usuário,
  compensado por `missingKeyHandler` que loga no console só em desenvolvimento.

### Formatação

| Função | Depois | Por quê |
|---|---|---|
| `fmtDate` | recebe locale ativo | `25/07/2026, 21:33` vira `07/25/2026, 09:33 PM` |
| `fmtRelativeTime` | `Intl.RelativeTimeFormat` | nativo, mata o plural manual `dia/dias` |
| `fmtUsd` | `Intl.NumberFormat` currency | `US$ 12,34` vs `$12.34` |
| `fmtDurationBetween` | unidades em `common:duration.*` | |
| `fmtTokens` | **não muda** | notação técnica que espelha o `fmt_tokens` do report do ai-squad, fonte de verdade de custo |

As funções seguem puras (recebem locale por argumento, testáveis sem React);
o hook `useFormat()` devolve as mesmas funções já amarradas ao locale ativo.

### Fronteira: o que nunca passa pelo `t()`

1. Conteúdo observado (segue `output_locale` da sessão).
2. Identificadores: `FEAT-011`, `OBS-014`, `T-003`, caminhos, sha.
3. Mensagem de erro do backend (traduz-se pelo `code`; o `message` vira debug).
4. Nomes próprios: "ai-squad", "aiOS", "Kanban", "Jira".

## Ordem de execução

| # | Passo | Visível |
|---|---|---|
| 1 | Fundação: `i18n/`, `common` + `domain`, tipagem, setup de teste, paridade | não |
| 2 | `TopBar` + seletor `PT \| EN` | sim |
| 3 | `format.ts` + `useFormat()` | sim |
| 4 | Board, Kanban, SpecTable, FeatureCard | sim |
| 5 | Overview | sim |
| 6 | Drawer, Export, Produto | sim |
| 7 | FolderManager e restante | sim |
| 8 | Steering: seção no `CLAUDE.md` + `docs/i18n.md` | não |

O passo 2 vem cedo de propósito: é o menor pedaço que exercita a espinha inteira
(detecção, troca, persistência, re-render, tipagem) num componente de 77 linhas.

## Fora de escopo

**Lint contra string literal solta no JSX.** O padrão seria
`eslint-plugin-i18next`, mas o projeto não tem ESLint configurado, e adotá-lo
significaria trazer o ESLint inteiro só por essa regra. A alternativa caseira
(regex varrendo `.tsx`) dá falso positivo em símbolo, pontuação e entidade HTML.
Se o ESLint entrar no projeto por outro motivo, a regra vem junto.
