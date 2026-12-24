# 06 — Entrega: Correção de bugs da API

## Pré-requisitos
- [x] `04b-revisao.md` com "Revisão aprovada: sim"
- [x] Documentação D1-D3 concluída
- [x] `05-testes.md` com "Pronto para entrega: sim"
- [x] Push e PR autorizados pela execução automática

## Branch e commits
- Branch: fix/bugs
- Branch de destino do PR: develop
- Commit de início da Fase 4: 97787e952d2bdf22a86ffe6e4a3ccae423a945ed

| Commit | Mensagem |
|---|---|
| 53b7dbe | fix: use a separate sqlite database for tests |
| a228137 | add: characterization tests for API invariants |
| 61a6be1 | fix: return 404 when transactions or categories belong to another user |
| 42ddae5 | fix: restrict /users routes to the logged user and remove POST /users |
| 41c1bfb | fix: report date filters, login with unknown email and token expiresAt |
| d168d98 | fix: align README routes, database and Google login with the code |
| 4db49bd | ref: comment the bug fixes and update CLAUDE.md |
| b6d1dc2 | add: tests for the ownership, users, report dates and token fixes |
| 290fb13 | fix: correct comments about error status codes |
| 6bc2dcf | add: fluxo-dev artifacts, docs and learnings for the bug fixes |
| df8ece0 | add: delivery link and metrics report |
| 79e6edb | fix: answer conflict, server errors and race cases with the right status |
| 6d609b9 | add: race condition tests and round 4 artifacts |

## Pull Request
- Link: aberto pelo usuário pelo link de criação (o `gh` não está instalado nesta máquina): https://github.com/ribeiro-dev/finance-tracker-api/compare/develop...fix/bugs?expand=1 — descrição pronta no próprio `06-entrega.md`
- Aberto em: 2026-12-25 00:25
- Revisores: a definir pelo usuário
- CI da branch: sem CI configurado
- Situação: aberto

## Descrição do PR

### Decidido sem aprovação humana
**Decisões automáticas** (do `00-manifest.md`)

| Data/hora | Fase | Decisão | Alternativa descartada | Motivo |
|---|---|---|---|---|
| 2026-12-24 02:03 | Planejamento | Retomar a branch `fix/bugs`, criada a partir da `develop` | Criar uma branch nova | Branch criada para este trabalho e atualizada |
| 2026-12-24 02:30 | Arquitetura | ARQ-001 a ARQ-005 e ARQ-007 corrigidos; ARQ-006 como débito técnico; ARQ-008 como observação | Aceitar os achados importantes como exceção | A execução automática corrige todo achado importante |
| 2026-12-25 01:00 | Desenvolvimento | Incremento 7-correcao a pedido do usuário: 409/500 reais e corrida → 404 | Manter como débito | Pedido do usuário ("corrija tambem", "pode corrigir") |
| 2026-12-25 00:20 | Aprendizado | AP-001 a AP-004 gravadas em `.claude/aprendizados.md` sem revisão humana | Esperar a aprovação | Execução automática |

**Achados corrigidos na Revisão final:** REV-006 (comentários com status de erro errados), corrigido em 290fb13. Depois, a pedido do usuário, ARQ-006, REV-001, REV-002 e parte do REV-003 foram corrigidos em 79e6edb. A revisão final teve 4 rodadas e os testes 4 rodadas (68/68).

**Achados aceitos como débito técnico:** REV-004, REV-005, REV-007 e o resto do REV-003 (ver `04-desenvolvimento.md`)

**Paradas obrigatórias e como foram resolvidas:** Parada obrigatória (motivo 1) na caracterização. O `better-sqlite3` não carregava no Node 26 (resolvido com o Node 24), e o INV-003 previa 409, mas a API responde 400. Resolvido com a exceção registrada no manifest: o comportamento foi mantido naquela hora e passou a 409 depois, por decisão do usuário (2026-12-25 01:00).

**Lições gravadas sem aprovação:** AP-001, AP-002, AP-003 e AP-004 (`nao-revisada`)

### Resumo
Corrige 3 falhas de autorização e 5 bugs de comportamento da API, alinha o README ao código e cria os primeiros testes do projeto (Japa, `tests/functional`).

### Requisitos atendidos
- ALT-01/02: transação de outro usuário ou inexistente em PUT/DELETE → 404 (antes, o DELETE não lançava a exceção)
- ALT-03: `POST /transactions` com categoria de outro usuário → 400 (faltava `await` na checagem)
- ALT-04: categoria de outro usuário em PUT/DELETE → 404
- ALT-05 a ALT-08: `/users` limitado à própria conta; `POST /users` removido (resolve o hash duplo); `await` faltando no `update`
- ALT-09: `/reports/summary` volta a respeitar `start_date`/`end_date`
- ALT-10: login com email inexistente → 400 `E_INVALID_CREDENTIALS` (antes 404)
- ALT-11: `expiresAt` em ms corretos (somava segundos a ms)
- REQ-01: README com o prefixo `/api`, o Postgres em produção e o login com Google; `/reports/categories` removido
- REQ-02: testes das falhas de autorização
- A pedido do usuário: `ConflictException` responde 409 (registro com email repetido) e `InternalServerErrorException` responde 500; transação ou categoria apagada durante PUT/DELETE responde 404; payload inválido no POST /categories e no PUT /users/:id responde 422

Recusas por dono respondem 404, nunca 401, porque o frontend desloga em 401.

### Revisão e testes
- Revisão: revisões curtas dos incrementos 1 a 3 e revisão final aprovadas, sem achado bloqueante aberto.
- Testes: `node ace test` 68/68 (34 de caracterização e 34 das correções, incluindo corrida simulada). Teste de mutação: 16 de 17 mutações detectadas; a que sobreviveu é equivalente. Cobertura não medida, porque o projeto não tem provider de cobertura.

### Riscos e exceções
- Mudança de status visível ao frontend: email repetido no registro 400 → 409 (`E_CONFLICT` mantido); erros internos 400 → 500; validação no POST /categories e no PUT /users 400 → 422. O frontend só trata o status 401 (`../frontend/src/lib/api.ts:28`) e já lê os dois formatos de erro (`{ error }` e o `{ errors: [...] }` do 422), então não precisa mudar.
- Débito técnico: corrida no DELETE de categoria responde 204 (REV-007); o fim do período no summary pode deixar de fora o último dia quando há horário (REV-005).

### Notas para o pipeline e para o deploy
| Item | Detalhe |
|---|---|
| Variáveis / secrets novos ou alterados | nenhum |
| Migrações de dados | nenhuma |
| Ordem de deploy entre serviços | nenhuma; o frontend não usa `POST /users` nem `GET /users` |
| Verificação pós-deploy | `GET /health`; login e `/reports/summary` com datas |
| Rollback | reverter o merge; sem dados a desfazer |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Ajustes depois do PR
| Data | Origem (revisor / CI) | O que mudou | Incremento | Rodada da Revisão |
|---|---|---|---|---|
| | | | | |

## Aprovação
- Push e PR autorizados por: execução automática (escolhida por ribeiro-dev)
- Data/hora: 2026-12-25 00:25
