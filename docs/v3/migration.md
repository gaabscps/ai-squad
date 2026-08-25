# Migração V3: humano-orquestrador

> **Status:** documento-base ativo. Fonte da verdade da migração.
> **Fase atual:** 0 (migração não iniciada; plano aprovado).
> **Última atualização:** 2026-08-25.
> **Vista visual:** https://claude.ai/code/artifact/f42cacdb-a3bf-48b0-b02a-1f47b5ad944e
> **Idioma:** português por decisão explícita, porque o consumidor deste doc é o Gabriel e as sessões de migração dele, não o público do repo. Se um dia virar doc de produto, traduz.

---

## 0. Protocolo de retomada (leia antes de qualquer trabalho)

Este arquivo existe para que NENHUMA sessão futura dependa da memória de uma sessão anterior. O contrato:

1. **Toda sessão de migração começa lendo este arquivo inteiro.** Ele é autossuficiente: contexto, modelo alvo, fases e estado estão aqui.
2. O trabalho da sessão é **o próximo item não marcado** da fase corrente (ver §6 Estado atual). Não pular fases; não abrir duas fases ao mesmo tempo.
3. **Antes de encerrar a sessão**, obrigatório: marcar checkboxes concluídos, atualizar §6 (fase corrente, próximo passo, histórico) e registrar em §7 qualquer decisão tomada, com a razão.
4. Este arquivo é a fonte da verdade. O artefato visual é derivado dele: mudou o plano aqui, atualiza o artefato depois, nunca o contrário.
5. Invariantes do §5 valem em TODAS as fases. Violou um invariante, a mudança volta.

---

## 1. Contexto: por que migrar

Avaliação feita em 2026-08-25 comparando o ai-squad com o que Anthropic, OpenAI e Google publicam como boa prática de desenvolvimento com AI (2025/2026). As quatro conclusões que motivam a migração:

1. **Multi-agent para ESCRITA de código não compensa.** A Anthropic mediu na ordem de 15x mais tokens em orquestração multi-agente, e recomenda: escrita é tarefa acoplada, melhor um agente único com contexto curado; fan-out vale para LEITURA (pesquisa, review). O pipeline da Phase 4 (dev + 2 reviewers + qa + audit + chronicler por task) está do lado errado dessa conta. O /implementer (strangler já iniciado) está do lado certo.
2. **Gate por opinião de modelo perdeu prestígio; gate por execução e por humano, não.** Cadeia de reviewer aprovando reviewer sem sinal externo tende a aprovar o próprio erro. O que os labs confiam: loop do agente contra teste/preview (verde/vermelho) DURANTE a task, e humano aprovando diff pequeno DEPOIS.
3. **Lote pequeno é o que mantém a revisão humana honesta** (Google/DORA). Um commitão no fim do pipeline transforma a aprovação em carimbo. Commit por task, diff legível em minutos.
4. **O /pm autônomo é a peça mais contra-tendência**: substitui exatamente os gates humanos que são o ponto de maior alavanca do processo.

Decisão do Gabriel (2026-08-25): migrar para o modelo humano-orquestrador descrito abaixo, por strangler, sem apagar nada no dia 1, com validação final por dados do aiOS.

---

## 2. Modelo alvo (V3)

**Em uma frase:** o humano decide o QUE em gates (Spec, Plan, Tasks) e aprova o COMO em diffs pequenos por task; a máquina executa uma task por vez num loop que só avança quando a execução confirma (teste verde); reviewer é conselheiro, nunca gate.

**Fluxo por task:**
contexto curado (reuse-map) → implementa → roda testes/preview do AC → vermelho: corrige e roda de novo → verde: fresh-eyes anota suspeitas → humano lê diff pequeno + notas → aprovou: commit da task → próxima task da lista.

**As 5 regras:**
1. Task pequena: o diff se lê em minutos; se não dá, a task estava grande.
2. Requisito é rodável: AC que não vira teste não entra na task.
3. Loop itera contra execução (teste/preview), nunca contra opinião de modelo.
4. Reviewer aconselha; teste e humano confirmam. Zero poder de gate.
5. Fan-out só na mão do humano (worktrees para tasks [P]) ou sweep mecânico explícito.

**Cardinalidade Discovery : Delivery = 1 : N.** Um Discovery valida uma oportunidade; a decisão "Proceed" se decompõe em N specs pequenas, cada uma virando sua própria sessão de desenvolvimento. Cada spec RELÊ o memo ao nascer (freshness check; premissas mudam, inclusive por causa das specs entregues antes). Ordem das specs é decisão humana: primeiro a fatia que valida a premissa mais arriscada do memo. Nem toda spec precisa de Discovery pai (correção, débito técnico, pedido óbvio entram direto).

---

## 3. Destino de cada papel

| Papel | Arquivo(s) | Destino | Por quê |
|---|---|---|---|
| /pm | `squads/sdd/skills/pm/` | morre (arquivado) | Substituía os gates humanos de maior alavanca |
| /orchestrator | `squads/sdd/skills/orchestrator/` | sai do padrão, vira nicho | Multi-agent para escrita custa ordem de grandeza a mais; fica só para sweep mecânico grande |
| qa | `squads/sdd/agents/qa.md` | morre como agente | QA vira teste executável definido no task-builder |
| audit-agent | `squads/sdd/agents/audit-agent.md` | morre no caminho padrão | Provava processo, não software; evidência vira execução + trail aiOS |
| chronicler | `squads/sdd/agents/chronicler.md` | morre no caminho padrão | Idem |
| dev | `squads/sdd/agents/dev.md` | transforma | Absorvido pelo /implementer (agente único na sessão) |
| code-reviewer + logic-reviewer | `squads/sdd/agents/code-reviewer.md`, `logic-reviewer.md` | fundem | Viram o fresh-eyes-reviewer consultivo |
| fresh-eyes-reviewer | `squads/sdd/agents/fresh-eyes-reviewer.md` | fica | Conselheiro: aponta, não barra |
| committer | `squads/sdd/agents/committer.md` | transforma | Commit por task aprovada, não commitão no fim |
| reuse-mapper | `squads/sdd/agents/reuse-mapper.md` | fica | Contexto curado é a fundação do agente único |
| spec-writer, designer, task-builder | `squads/sdd/skills/{spec-writer,designer,task-builder}/` | ficam | Única mudança: AC executável obrigatório por task |
| Discovery squad | `squads/discovery/` | fica | Já é humano-gated; fan-out dele é de leitura |
| aiOS | `packages/os/`, hooks de custo/trail | fica e fecha o ciclo | Valida a migração com custo/retrabalho por feature |

---

## 4. Fases

### Fase 1: /implementer vira o caminho padrão

- [x] `squads/sdd/templates/tasks.md`: adicionar campo obrigatório de verificação executável por T-XXX (comando de teste/preview que prova o AC). Feito em 2026-08-25: campo `Verify:` na convenção e nos 6 exemplos do template; exemplo fake atualizado; check mecânico no smoke (60/60).
- [ ] `squads/sdd/skills/task-builder/`: exigir e validar esse campo; task sem verificação executável não é aprovável.
- [ ] `squads/sdd/skills/implementer/`: rodar a verificação da task no loop (verde/vermelho) antes do Checkpoint B.
- [ ] `squads/sdd/skills/implementer/`: commit por task após aprovação humana no Checkpoint B (revisar `squads/sdd/hooks/block-git-write.py` para permitir esse commit específico).
- [ ] `README.md`: /implementer documentado como rota principal da Phase 4; orchestrator marcado como rota alternativa para sweeps.

**Pronto quando:** 2 features inteiras entregues só pelo /implementer, sem tocar no orchestrator, com commit por task.

### Fase 2: revisão rebaixada a conselho

- [ ] Fundir os critérios úteis de `code-reviewer.md` e `logic-reviewer.md` dentro de `fresh-eyes-reviewer.md` (lentes: bem escrito + fiel à spec), mantendo-o consultivo.
- [ ] /implementer: findings do fresh-eyes chegam ANEXADOS ao diff no Checkpoint B, para o humano julgar; nenhum finding bloqueia sozinho.
- [ ] Aposentar `qa.md` do caminho padrão: o gate mecânico é o teste do AC (Fase 1), não um agente.
- [ ] Atualizar docs do squad (`squads/sdd/docs/`) para refletir o papel consultivo.

**Pronto quando:** nenhum gate do fluxo padrão depende de veredito de modelo.

### Fase 3: burocracia desligada

- [ ] Retirar audit-agent, chronicler e output packets do caminho padrão (permanecem apenas no orchestrator legado).
- [ ] Hooks ligados a essa burocracia (`verify-audit-dispatch.py`, `verify-delivery-report.py`, `manifest_append.py`) condicionados ao modo orchestrator, fora do fluxo /implementer.
- [ ] Arquivar `skills/pm/`: marcar deprecated no SKILL.md apontando para este doc.
- [ ] Rastro que fica: log de testes, diffs commitados por task, trail do aiOS.

**Pronto quando:** o custo fixo por task (overhead de packets/audit) some do relatório do aiOS em sessões /implementer.

### Fase 4: paralelismo humano + veredito por dados

- [ ] Documentar e suportar o despacho de tasks [P] em worktrees isolados (git worktree / EnterWorktree), revisão de cada diff conforme chega.
- [ ] aiOS: relatório comparativo por feature (custo total, retrabalho, findings do fresh-eyes confirmados pelo humano) entre v3 e pipeline antigo, usando os dados já capturados por `capture-session-cost.py` / `cost-report.py`.
- [ ] Rodar a comparação em pelo menos 3 features v3 contra o histórico do pipeline.

**Pronto quando:** dados mostram v3 mais barato com retrabalho igual ou menor. Aí, e só aí, o orchestrator vira oficialmente ferramenta de nicho no README.

---

## 5. Invariantes (não podem quebrar em fase nenhuma)

1. **Gates humanos das fases Spec/Plan/Tasks permanecem.** A migração remove autonomia de decisão da máquina, nunca adiciona.
2. **Nenhum commit sem aprovação humana do diff.** Commit por task acontece DEPOIS do Checkpoint B, nunca antes.
3. **Freshness check Discovery → spec permanece manual** (humano relê o memo).
4. **aiOS sempre ligado** nas sessões de migração e nas features piloto: sem dados, a Fase 4 não tem veredito.
5. **Smoke tests do repo continuam passando com ZERO fails** ao fim de cada item de fase (o total de checks pode crescer; hoje são 60).
6. **Strangler:** nada é apagado até o critério da fase mandar; deprecated primeiro, delete depois.

---

## 6. Estado atual (seção viva; atualizar TODA sessão)

- **Fase corrente:** 1 (em andamento; item 1 concluído).
- **Próximo passo:** Fase 1, item 2 (task-builder exige e valida o campo `Verify:`; task sem verificação executável não é aprovável).
- **Bloqueios:** nenhum.
- **Histórico de sessões:**
  - 2026-08-25: avaliação do workflow vs práticas Anthropic/OpenAI/Google; definição do modelo V3; criação deste documento e do artefato visual.
  - 2026-08-25 (mesma sessão): tudo migrado para a `main` (fast-forward da `feat/i18n-bilingue-aios`); consertado o smoke (ajv rodava com dialeto draft-07 contra schema draft 2020-12, mascarando 6 packets de exemplo sem `usage`); Fase 1 item 1 entregue; smoke 60/60.

---

## 7. Registro de decisões (append-only, com razão)

- **2026-08-25 · Migrar para humano-orquestrador.** Razão: alinhamento com prática dos 3 labs + custo do pipeline multi-agent sem ganho comprovado de qualidade.
- **2026-08-25 · /pm arquivado, não deletado.** Razão: strangler; histórico e prompts podem ser úteis, mas a rota contradiz o modelo.
- **2026-08-25 · QA vira teste, não agente.** Razão: gate por execução substitui gate por opinião; AC executável é pré-condição do loop.
- **2026-08-25 · Reviewers fundem em conselheiro único.** Razão: leitura paraleliza bem, mas veredito de modelo não pode ser gate; o humano julga com o diff na mão.
- **2026-08-25 · Commit por task.** Razão: lote pequeno (DORA); revisão de mega-diff vira carimbo.
- **2026-08-25 · Validação final por dados do aiOS, não por convicção.** Razão: a própria migração segue a regra do modelo: medir antes de confiar.
- **2026-08-25 · Doc em português.** Razão: consumidor é o Gabriel e as sessões dele; entendimento vale mais que convenção do repo aqui.
- **2026-08-25 · Campo chama `Verify:` e é validado por check mecânico no smoke.** Razão: seguir o vocabulário em inglês do template, e transformar a regra "AC que não roda não entra" em contrato verificável (grep no smoke conta 1 `Verify:` por `## T-XXX`), não em prosa.
- **2026-08-25 · Invariante 5 recalibrado: smoke passa de 59 para 60 checks.** Razão: a checagem nova do `Verify:` entra no contrato; o número do invariante acompanha o total corrente do smoke, o que importa é ZERO fails.
