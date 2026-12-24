# 04b — Revisão: Correção de bugs da API

<!-- Escrito pelo orquestrador a partir do relatório do fluxo-revisor, depois da aprovação do usuário. Uma seção "Rodada N" por rodada; a última define o resultado. -->

- Executada por: fluxo-revisor
- Base do diff: 97787e952d2bdf22a86ffe6e4a3ccae423a945ed

## Rastreabilidade (última rodada)
| Critério (CA / RN / RNF / INV) | Situação | Evidência (arquivo:linha) |
|---|---|---|
| INV-001 a INV-006, INV-010 a INV-017 | atendido (INV-003 com exceção registrada no manifest) | controllers e services do diff; caracterização 34/34 |
| ALT-01 DELETE transação alheia → 404 | atendido | transactions_controller.ts:109-112 |
| ALT-02 PUT transação alheia → 404 | atendido | transactions_controller.ts:76-79 |
| ALT-03 POST com categoria alheia → 400 | atendido | transactions_controller.ts:52-55 |
| ALT-04 PUT/DELETE categoria alheia → 404 | atendido | categories_controller.ts:51-54 e 76-79 |
| ALT-05 GET /users só o logado | atendido | users_controller.ts:22-23; user_service.ts:5-9 |
| ALT-06 PUT/DELETE /users de outro → 404 | atendido | users_controller.ts:34 e 68 |
| ALT-07 POST /users removido | atendido | start/routes.ts |
| ALT-08 PUT da própria conta apagada → 404 | atendido | users_controller.ts:36-37 |
| ALT-09 summary com o período pedido | atendido | reports_controller.ts:19-29; validators/report.ts:6-16 |
| ALT-10 email inexistente → 400 E_INVALID_CREDENTIALS | atendido | auth_service.ts:24-27 |
| ALT-11 expiresAt coerente com exp | atendido | utils/jwt.ts:7, 15 e 20 |
| REQ-01 README | atendido | README.md:14, 18, 89, 107-118 |
| REQ-02 testes funcionais dos ALT | pendente para a Fase 5 (o 03 os deixa para ela) | banco separado pronto: config/database.ts:7,15; tests/bootstrap.ts:27-33 |

## Achados
| ID | Rodada | Gravidade | Categoria | arquivo:linha | Problema | Destino (corrigido no incremento N / exceção / débito técnico / descartado) |
|---|---|---|---|---|---|---|
| REV-007 | 4 (final) | sugestão | Corretude | app/controllers/categories_controller.ts:87-89 | `delete` de categoria apagada por outra requisição concorrente responde 204 (o service devolve null em silêncio), sem o 404 dos demais casos de corrida; fora da decisão do usuário, sem perda de dados | débito técnico |
| REV-006 | 2 (final) | importante | Legibilidade | app/controllers/transactions_controller.ts:101-102 (e categories_controller.ts:52, users_controller.ts:77) | Comentários do D1 com status/caminho errados: o `catch` responde 400 `E_INTERNAL_SERVER_ERROR` (o `handle()` usa `badRequest`), não 500 nem via `E_ROW_NOT_FOUND` | corrigido no incremento REV-006-correcao |
| REV-004 | inc-3 | sugestão | Segurança | app/services/auth_service.ts:24-27 | Email inexistente retorna antes do `hash.verify`: enumeração por tempo de resposta | débito técnico |
| REV-005 | inc-3 | sugestão | Corretude | app/services/report_service.ts:9 | Fim do período no summary exclui transações do último dia depois de 00:00 (padrão já existente em transações) | débito técnico; cobrir na Fase 5 |
| REV-002 | inc-2 | sugestão | Corretude | app/controllers/users_controller.ts:70-75 | `destroy` da própria conta já apagada responde 500 (`findByOrFail` no `catch`) | corrigido no incremento 7-correcao (decisão do usuário) |
| REV-003 | inc-2 | sugestão | Legibilidade | app/controllers/users_controller.ts:51-60 | `catch` do `update` trata erros que não ocorrem mais e mensagem "Error creating user" | débito técnico; em parte resolvido no 7-correcao (validação fora do `try`) |
| REV-001 | inc-1 | sugestão | Corretude | app/controllers/transactions_controller.ts:96-98 | `catch` do `update` converte `E_ROW_NOT_FOUND` em 400 (corrida) | corrigido no incremento 7-correcao (decisão do usuário) |

## Fora do escopo da feature
Nenhum: os 20 arquivos do diff estão em "Arquivos criados ou alterados" do 04.

## Rodadas
| Rodada | Data/hora | Arquivos revisados | Bloqueantes abertos ao fim | Sugestão do revisor |
|---|---|---|---|---|
| inc-1 | 2026-12-24 22:53 | 2 | 0 | sim |
| inc-2 | 2026-12-24 23:08 | 4 | 0 | sim |
| inc-3 | 2026-12-24 23:28 | 5 | 0 | sim |
| 1 (final) | 2026-12-24 23:42 | 20 | 0 | sim (nenhum achado novo; typecheck ok, sem lint novo, 34/34) |
| 2 (final) | 2026-12-25 00:12 | D1, testes e CLAUDE.md (d168d98..b6d1dc2) | 0 | sim (REV-006 importante; 59/59) |
| 3 (final) | 2026-12-25 00:30 | 3 (b6d1dc2..290fb13) | 0 | sim (REV-006 resolvido; nenhum achado novo; 59/59) |
| 4 (final) | 2026-12-25 01:20 | 8 (df8ece0..79e6edb, 7-correcao) | 0 | sim (REV-001, REV-002 e ARQ-006 resolvidos; REV-007 sugestão; typecheck ok, sem lint novo, 61/61) |

## Revisão da arquitetura

### Rodadas
| Rodada | Data/hora | Bloqueantes abertos ao fim | Sugestão do revisor |
|---|---|---|---|
| 1 | 2026-12-24 02:20 | 0 | sim (corrigir ARQ-001 e ARQ-002) |
| 2 | 2026-12-24 02:28 | 0 | sim |

### Achados
| ID | Rodada | Gravidade | Categoria | artefato:seção | Problema | Destino (03 corrigido na rodada N / observação no 03 / exceção / descartado) |
|---|---|---|---|---|---|---|
| ARQ-001 | 1 | importante | A3 | 03:Etapas | Infraestrutura de teste e caracterização sem etapa no plano | 03 corrigido na rodada 1 (etapas 0a e 0b) |
| ARQ-002 | 1 | importante | A4 | 03:To-be 6 / ADR-002 | Pasta `tmp` não existe num clone limpo; o `better-sqlite3` não a cria | 03 corrigido na rodada 1 (`mkdirSync` no bootstrap) |
| ARQ-003 | 1 | sugestão | A4 | 03:Problemas do estado atual | Referências de linha erradas | 03 corrigido na rodada 1 |
| ARQ-004 | 1 | sugestão | A3 | 03:Etapas | Etapa 1 citava o item 3 do to-be | 03 corrigido na rodada 1 |
| ARQ-005 | 1 | sugestão | A4 | 03:To-be 3 | Fonte única de `formatDate` não definida | 03 corrigido na rodada 1 |
| ARQ-006 | 1 | sugestão | A4 | 03:To-be 1 e 2 | `E_ROW_NOT_FOUND` em corridas fora do padrão 404 | Observação no 03 (riscos) e débito técnico |
| ARQ-007 | 1 | sugestão | A3 | 03:Verificação | Faltava `npm run lint` completo | 03 corrigido na rodada 1 |
| ARQ-008 | 2 | sugestão | A3 | 03:Verificação (0a) | O Japa pode não rodar o setup sem specs | Observação no 03: verificar na primeira execução da 0b |

## Aprendizados aplicados
Rodada 4: AP-004 (status conferido no `handle()`) e AP-002 (`throw`/`await` ausentes), ambas não revisadas, só como guia.

## Resultado

Revisão aprovada: sim

## Aprovação
- Aprovado por: automático
- Data/hora: 2026-12-25 01:20 (rodada 4)
