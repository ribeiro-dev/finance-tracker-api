# 05 — Testes: Correção de bugs da API

## Suíte e cobertura
- Suíte: Japa 4 (`node ace test`, plugins api-client/assert/adonisjs) — já existia (estrutura `tests/functional` criada na caracterização da Fase 4)
- Provider de coverage: nenhum (o projeto não tem c8/nyc; não foi instalado nesta feature) — thresholds: não se aplica
Rodadas de testes: 4

## Fontes usadas (T0)
- docs/v2/documentacao.md, docs/contexto-geral.md; resultados esperados tirados de 02-requisitos.md (com 03-arquitetura.md e a rastreabilidade do 04b-revisao.md). Na rodada 4, também a decisão do manifest em "Exceções registradas" (2026-12-25 01:00): INV-003 passa a 409, 500 real e corrida respondendo 404.

## Rastreabilidade dos critérios (T4B)
| Critério | Teste(s) | Resultado | Situação na Revisão (04b) |
|---|---|---|---|
| INV-001 a INV-006, INV-010 a INV-017 | 34 testes de caracterização em tests/functional/{auth,categories,transactions,reports,users}.spec.ts | verde (igual à execução original) | atendido |
| ALT-01 | transactions.spec.ts — DELETE de transação alheia/inexistente → 404 e nada removido | verde | atendido |
| ALT-02 | transactions.spec.ts — PUT de transação alheia (com e sem categoryId) e inexistente → 404 sem alteração | verde | atendido |
| ALT-03 | transactions.spec.ts — POST com categoria alheia → 400 `E_BAD_REQUEST`, nada criado | verde | atendido |
| ALT-04 | categories.spec.ts — PUT/DELETE de categoria alheia ou inexistente → 404 sem alteração | verde | atendido |
| ALT-05 | users.spec.ts — GET /users devolve só o usuário logado, mesmo formato, sem password | verde | atendido |
| ALT-06 | users.spec.ts — PUT/DELETE de outro usuário ou id inexistente → 404 sem alteração | verde | atendido |
| ALT-07 | users.spec.ts — POST /users → 404, nada criado | verde | atendido |
| ALT-08 | users.spec.ts — PUT da própria conta já excluída → 404 `E_NOT_FOUND` | verde | atendido |
| ALT-09 | reports.spec.ts — datas YYYY-MM-DD e DD-MM-YYYY, período vazio, só `start_date` → 422 | verde | atendido |
| ALT-10 | auth.spec.ts — login com email desconhecido → 400 `E_INVALID_CREDENTIALS`, corpo igual ao da senha errada | verde | atendido |
| ALT-11 | auth.spec.ts — `expiresAt` = emissão + 3.600.000 ms em login, register e Google; `exp - iat` = 3600 | verde | atendido |
| REQ-02 | ALT-01, 03, 05 e 06 testados em tests/functional, `node ace test` | verde | atendido |
| INV-003 (atualizado, rodada 4) | auth.spec.ts — register com email existente → 409 `E_CONFLICT`, nada criado | verde | atendido |
| Incremento 7-correcao: corrida (ARQ-006, REV-001, REV-002) | race_conditions.spec.ts — PUT/DELETE de transação e PUT de categoria apagadas durante a operação → 404 `E_NOT_FOUND`; users.spec.ts — DELETE de conta já apagada → 404 | verde | atendido |
| Incremento 7-correcao: status das exceções | race_conditions.spec.ts — `E_INTERNAL_SERVER_ERROR` → 500 em PUT /transactions, POST e PUT /categories e DELETE /users, sem alterar o banco | verde | atendido |
| Incremento 7-correcao: validação fora do `try` | categories.spec.ts (POST inválido → 422), users.spec.ts (PUT com nome de 51 caracteres → 422, nada muda) | verde | atendido |
| REV-005 (débito, só caracterização) | reports.spec.ts — transação às 00:00 do primeiro dia é contada | verde | débito técnico |

Critérios sem teste: REQ-01 (README), documentação sem teste automatizado possível.

## Pontos de entrada testados (T2)
| Ponto de entrada | Tipo | Situação anterior | Ação |
|---|---|---|---|
| POST/PUT/DELETE /api/transactions | HTTP | incompleto (só caracterização) | testes de dono e categoria alheia |
| PUT/DELETE /api/categories/:id | HTTP | incompleto | testes de dono |
| GET/PUT/DELETE/POST /api/users | HTTP | incompleto | testes de conta própria e rota removida |
| GET /api/reports/summary | HTTP | incompleto | testes de datas |
| PUT/DELETE /api/transactions/:id, PUT/POST /api/categories, DELETE /api/users/:id (rodada 4) | HTTP | corrida e 500 sem teste | corrida simulada com `app.container.swap()` (subclasse do service real) e erro genérico → 500 |
| POST /api/auth/login, /register, /google | HTTP | incompleto | email desconhecido e `expiresAt` |

## Cobertura final por arquivo
| Arquivo | Lines | Functions | Statements | Branches | Meta atingida? |
|---|---|---|---|---|---|
| (sem provider de cobertura) | — | — | — | — | não medida |

## Lacunas
- Cobertura não medida: o projeto não tem provider, e configurar um fica fora do escopo (recomendação abaixo).
- No UsersController.update, o ramo `catch` E_ROW_NOT_FOUND → 404 não é alcançável (o `findById` anterior já responde 404): mutação equivalente.
- Sem teste de 500 no `catch` do UsersController.update.
- REV-007 (corrida no delete de categoria responde 204) segue como débito técnico, sem teste.

## Qualidade real dos testes (T8)
- Sinais de alerta encontrados: 0 — corrigidos: 0
- Pontos submetidos a mutação: 11 na rodada 3 (10 detectados) e 6 na rodada 4 (6 detectados: 404→500 no update e no destroy de transações, remover o `if (!updated)` de categorias, `internalServerError`→`badRequest`, anular o E_ROW_NOT_FOUND do destroy de usuários, `conflict`→`badRequest`)
- Falsos-positivos detectados e reescritos: 0. A mutação sobrevivente M6 (remover o `if (!user) throw NotFoundException` no UsersController.update) é equivalente: `UserService.update` usa `findByOrFail` e o `catch` também gera 404.
- Confirmação: nenhuma mutação permanece aplicada no código — sim (`git diff HEAD -- app config start tests` vazio; único arquivo novo: tests/functional/race_conditions.spec.ts)

## Validação da caracterização (somente refatoração)
- Suíte de caracterização completa sobre o código refatorado: verde (34/34; suíte total 68/68)
- Comparação com a execução original: idêntica, exceto pelas mudanças intencionais com decisão registrada
- Invariantes alterados intencionalmente: INV-003 (400 → 409 `E_CONFLICT`); também `E_INTERNAL_SERVER_ERROR` 400 → 500, corrida → 404 e validação do store de categorias e do update de usuários → 422 (manifest, "Exceções registradas", 2026-12-25 01:00)

## Problemas encontrados no código
| Problema | Arquivo | Gravidade | Recomendação |
|---|---|---|---|
| ~~Validação do PUT /users/:id dentro do `try`~~ — resolvido no incremento 7-correcao | app/controllers/users_controller.ts | — | — |
| Ramo `catch` E_ROW_NOT_FOUND do update é código morto por causa do `findById` anterior | app/controllers/users_controller.ts | baixa | simplificar numa limpeza futura |

## Recomendações gerais
1. Configurar um provider de cobertura (c8 sobre `node ace test`), numa decisão separada.
2. Manter o padrão `container.swap` com subclasse do service real para testar caminhos de corrida e de falha.
3. Ao corrigir o REV-005, acrescentar um teste do último dia do período com horário.

## Aprendizados aplicados
Rodada 4: AP-001, AP-002 (item 3) e AP-004, todas `nao-revisada`, seguidas como sugestão.

## Resultado

Pronto para entrega: sim

## Aprovação
- Aprovado por: automático
- Data/hora: 2026-12-25 01:45
