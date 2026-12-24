# 05 — Testes: Correção de bugs da API

## Suíte e cobertura
- Suíte: Japa 4 (`node ace test`, plugins api-client/assert/adonisjs) — já existia (estrutura `tests/functional` criada na caracterização da Fase 4)
- Provider de coverage: nenhum (o projeto não tem c8/nyc; não foi instalado nesta feature) — thresholds: não se aplica
Rodadas de testes: 3

## Fontes usadas (T0)
- docs/v2/documentacao.md, docs/contexto-geral.md; resultados esperados tirados de 02-requisitos.md (com 03-arquitetura.md e a rastreabilidade do 04b-revisao.md).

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
| REV-005 (débito, só caracterização) | reports.spec.ts — transação às 00:00 do primeiro dia é contada | verde | débito técnico |

Critérios sem teste: REQ-01 (README), documentação sem teste automatizado possível.

## Pontos de entrada testados (T2)
| Ponto de entrada | Tipo | Situação anterior | Ação |
|---|---|---|---|
| POST/PUT/DELETE /api/transactions | HTTP | incompleto (só caracterização) | testes de dono e categoria alheia |
| PUT/DELETE /api/categories/:id | HTTP | incompleto | testes de dono |
| GET/PUT/DELETE/POST /api/users | HTTP | incompleto | testes de conta própria e rota removida |
| GET /api/reports/summary | HTTP | incompleto | testes de datas |
| POST /api/auth/login, /register, /google | HTTP | incompleto | email desconhecido e `expiresAt` |

## Cobertura final por arquivo
| Arquivo | Lines | Functions | Statements | Branches | Meta atingida? |
|---|---|---|---|---|---|
| (sem provider de cobertura) | — | — | — | — | não medida |

## Lacunas
- Cobertura não medida: o projeto não tem provider, e configurar um fica fora do escopo (recomendação abaixo).
- Os `catch` com `E_INTERNAL_SERVER_ERROR` dos controllers (status 400 na prática) (casos de corrida, ARQ-006/REV-001/REV-002) não são cobertos.

## Qualidade real dos testes (T8)
- Sinais de alerta encontrados: 0 — corrigidos: 0
- Pontos submetidos a mutação: 11 (10 detectados)
- Falsos-positivos detectados e reescritos: 0. A mutação sobrevivente M6 (remover o `if (!user) throw NotFoundException` no UsersController.update) é equivalente: `UserService.update` usa `findByOrFail` e o `catch` também gera 404.
- Confirmação: nenhuma mutação permanece aplicada no código — sim (`git diff HEAD -- app config start` vazio)

## Validação da caracterização (somente refatoração)
- Suíte de caracterização completa sobre o código refatorado: verde (34/34; suíte total 59/59)
- Comparação com a execução original: idêntica
- Invariantes alterados intencionalmente: nenhum (INV-003 segue a exceção registrada no manifest)

## Problemas encontrados no código
| Problema | Arquivo | Gravidade | Recomendação |
|---|---|---|---|
| `validateUsing(updateUserValidator)` dentro do `try`: payload inválido no PUT /users/:id responde `E_INTERNAL_SERVER_ERROR` (status 400) em vez de 422 (anterior à feature, família do REV-003) | app/controllers/users_controller.ts | baixa | tirar a validação do `try` (débito técnico) |

## Recomendações gerais
1. Configurar um provider de cobertura (c8 sobre `node ace test`), numa decisão separada.
2. Tirar a validação do `try` no UsersController.update.
3. Ao corrigir o REV-005, acrescentar um teste do último dia do período com horário.

## Aprendizados aplicados
nenhum (.claude/aprendizados.md não existia)

## Resultado

Pronto para entrega: sim

## Aprovação
- Aprovado por: automático
- Data/hora: 2026-12-25 00:10
