# 04 — Desenvolvimento: Correção de bugs da API

<!-- Não registre código aqui: o código vive no repositório. Registre apenas decisões e fatos relevantes. -->

Commit de início da Fase 4: 97787e952d2bdf22a86ffe6e4a3ccae423a945ed

## Testes de caracterização (somente modo refatoração)
- Suíte: Japa (`npm test`), suíte `functional`
- Resultado sobre o código ATUAL antes de qualquer alteração: verde, 34/34 (2026-12-24 22:38, Node v24.24.0). A primeira tentativa (02:50) não rodou porque o binding do `better-sqlite3` não estava compilado para o Node 26; o usuário instalou o Node 24 (`.node-version`), e as dependências foram restauradas e reinstaladas com `npm ci`
- Invariantes cobertos: INV-001 a INV-017 (a atomicidade do INV-014 não é testada)

## Incrementos
| # | Incremento | Executado por (conversa / fluxo-implementador) | Verificação (lint, build, caracterização) | Concluído em |
|---|---|---|---|---|
| REV-006-correcao | Comentários dos status de erro corrigidos (REV-006): transactions, categories e users — só comentário | conversa | typecheck ok; eslint sem erros novos | 2026-12-25 00:20 |
| 7-correcao | Status corretos por decisão do usuário (2026-12-25): `ConflictException` responde 409 e `InternalServerErrorException` 500; recurso apagado durante a operação responde 404 em `update`/`destroy` de transações, `update` de categorias e `destroy` de usuários (ARQ-006, REV-001, REV-002); validação do `store` de categorias e do `update` de usuários fora do `try` (422, não 500). Testes: INV-003 passa a 409; novos de 422 e de conta já apagada no DELETE. Commit 79e6edb | conversa | tsc ok; eslint sem erros novos (7 já existentes); 61/61 | 2026-12-25 01:10 |
| 4 | README alinhado ao código (REQ-01) — commit d168d98 | conversa | sem código; conferido contra `start/routes.ts` e `config/database.ts` | 2026-12-24 23:35 |
| 3 | Datas do summary, login com email inexistente e `expiresAt` (ALT-09 a ALT-11) — commit 41c1bfb | fluxo-implementador (opus) | typecheck ok; eslint sem erros novos; caracterização 34/34; revisão curta inc-3 aprovada | 2026-12-24 23:30 |
| 2 | `/users` só da própria conta e remoção de `POST /users` (ALT-05 a ALT-08) — commit 42ddae5 | fluxo-implementador (opus) | typecheck ok; eslint sem erros novos; caracterização 34/34; revisão curta inc-2 aprovada | 2026-12-24 23:10 |
| 1 | Recusa por dono em transações e categorias (ALT-01 a ALT-04) — commit 61a6be1 | fluxo-implementador (opus) | typecheck ok; eslint sem erros novos (erros de prettier anteriores ao HEAD diminuíram); caracterização 34/34; revisão curta inc-1 aprovada | 2026-12-24 22:55 |
| 0b | Testes de caracterização INV-001 a INV-017 (`tests/functional/*.spec.ts`, `tests/helpers/factories.ts`) — commit a228137 | fluxo-testador (caracterizacao) | `npm test` 34/34; `tmp/db.test.sqlite3` criado e `tmp/db.sqlite3` continua sem existir (ARQ-008 conferido) | 2026-12-24 22:40 |
| 0a | Infraestrutura de teste (banco SQLite separado, pasta `tmp` e migração no setup) — commit 53b7dbe | conversa | eslint e typecheck ok; a execução do setup é conferida na 0b (ARQ-008) | 2026-12-24 02:35 |

## Arquivos criados ou alterados
| Arquivo | Camada | Criado / alterado |
|---|---|---|
| `config/database.ts` | Configuração | alterado |
| `tests/bootstrap.ts` | Testes | alterado |
| `tests/functional/{auth,categories,transactions,reports,users}.spec.ts` | Testes | criado |
| `tests/helpers/factories.ts` | Testes | criado |
| `app/controllers/transactions_controller.ts` | Controller | alterado |
| `app/controllers/categories_controller.ts` | Controller | alterado |
| `app/controllers/users_controller.ts` | Controller | alterado |
| `app/services/user_service.ts` | Service | alterado |
| `app/validators/user.ts` | Validator | alterado |
| `start/routes.ts` | Rotas | alterado |
| `app/controllers/reports_controller.ts` | Controller | alterado |
| `app/services/auth_service.ts` | Service | alterado |
| `app/utils/jwt.ts` | Util | alterado |
| `app/validators/report.ts` | Validator | alterado |
| `app/validators/transaction.ts` | Validator | alterado (só exporta `formatDate`) |
| `app/exceptions/conflict_exception.ts` | Exception | alterado (7-correcao) |
| `app/exceptions/internal_server_error_exception.ts` | Exception | alterado (7-correcao) |
| `README.md` | Documentação | alterado |

## Log de decisões não previstas na arquitetura
| Data | Decisão | Motivo | Impacto |
|---|---|---|---|
| 2026-12-24 | Inc. 1: removida a checagem antiga `BadRequestException('User is not owner of the category')` do `update` de transações | Ficou inalcançável com a checagem 404 logo depois do `findById` | Nenhum |
| 2026-12-24 | INV-003: a caracterização registra o comportamento real, que é 400 `E_CONFLICT` para email repetido (`ConflictException.handle` usa `response.badRequest`) e o register sem `isActive` (e sem `name` quando não enviado). O texto do 02 dizia 409 e `isActive`. Mantido o comportamento atual | Opção que muda menos, apresentada ao usuário sem objeção; o 02 não é reescrito para não invalidar o recibo da aprovação | Registrado em Exceções do manifest |
| 2026-12-24 | 2026-12-25 | 7-correcao: INV-003 passa a 409 `E_CONFLICT` e as exceções usam o status declarado, por decisão do usuário ("pode corrigir"; "corrija tambem, por favor" para as corridas) | Pedido do usuário depois do relatório final | Registrado em Exceções do manifest; o frontend só trata 401 e `E_INVALID_TOKEN` |
| 2026-12-24 | `package.json` e `package-lock.json` restaurados ao commit e dependências reinstaladas com `npm ci` (Node 24), com autorização do usuário | Um `npm audit fix` deixou o AdonisJS com versões incompatíveis (core 7 com assembler 7.8 e Lucid 21) | Vulnerabilidades do audit ficam para uma branch própria |
| 2026-12-24 | Um commit por etapa na `fix/bugs` | O rollback do plano é `git revert` do commit da etapa | Histórico da branch com um commit por incremento |
| 2026-12-24 | Inc. 2: `UserService.findAll` virou `findAllByUserId(userId)`; `UserService.create`, `createUserValidator` e `store` removidos; `IUserCreate` mantido em `app/interfaces/user.ts`, sem uso | Mudança mínima; remover a interface não é exigido | Nenhum |
| 2026-12-24 | Não existe `tmp/db.sqlite3` nesta máquina (a pasta `tmp` não existe); a conferência de que o banco de dev não é tocado vira "o arquivo continua sem existir depois dos testes" | Estado do ambiente | Nenhum |

## Mudanças de escopo
Nenhuma.

## Débito técnico
| Item | Motivo | Sugestão de tratamento |
|---|---|---|
| Erros `prettier/prettier` já existentes nos controllers (formatação) | Anteriores à feature; o lint completo não passa no HEAD | `npx eslint --fix` num commit separado |
| ~~`E_ROW_NOT_FOUND` em corridas: `TransactionsController.update` responde 400 e `UsersController.destroy` da própria conta já apagada responde 500 (ARQ-006, REV-001, REV-002)~~ **Resolvido no 7-correcao** | Nenhum ALT exige; fora de escopo | Mapear `E_ROW_NOT_FOUND` para `NotFoundException` nesses `catch` |
| `UsersController.update` trata `SQLITE_CONSTRAINT_UNIQUE`, que não existe no Postgres | Fora de escopo (01) | Checar o código de erro dos dois bancos, ou validar unicidade antes |
| `UsersController.update` ainda trata `SQLITE_CONSTRAINT_UNIQUE` e `E_ROW_NOT_FOUND` (agora quase inalcançáveis) e a mensagem do 500 diz "Error creating user" (REV-003). Em parte resolvido no 7-correcao: a validação saiu do `try`; o `catch` ficou como estava | Fora do escopo mínimo | Simplificar o `catch` quando o arquivo for mexido |
| ~~Erro 422 do VineJS no `update` de users e no `store` de categories cai no `catch` e vira 500 (já existia)~~ **Resolvido no 7-correcao** | Fora de escopo (01) | Relançar erros de validação no `catch` |
| `whereBetween('date', ...)` com coluna `dateTime` pode deixar de fora transações do último dia com hora diferente de meia-noite; com o ALT-09 isso passa a valer também para o summary com datas (REV-005) | Fora de escopo (01); mudaria a regra do período | Usar o fim do dia no limite superior, com decisão do usuário |
| ~~`InternalServerErrorException` e `ConflictException` declaram `static status` 500 e 409, mas o `handle()` usa `response.badRequest`: na prática respondem 400. Os "500" citados nesta tabela saem como 400 `E_INTERNAL_SERVER_ERROR` (anterior à feature, visto na etapa de aprendizado)~~ **Resolvido no 7-correcao** | Fora de escopo (01); mudaria contrato (INV-003) | Usar o status declarado em cada `handle()`, com decisão do usuário |
| `delete` de categoria apagada por requisição concorrente responde 204, não 404 (REV-007) | Fora da decisão do usuário; sem perda de dados | No controller, `NotFoundException` quando o service devolver null |
| Login com email inexistente responde mais rápido que com senha errada (sem `hash.verify`), permitindo enumeração por tempo (REV-004) | O `/auth/register` já revela emails cadastrados | `hash.verify` contra um hash fixo quando o usuário não existe |

## Execuções da suíte de caracterização por etapa (somente refatoração)
| Etapa da migração | Resultado | Observação |
|---|---|---|
| 0b (código atual) | 34/34 | linha de base |
| 1 | 34/34 | suíte completa |
| 2 | 34/34 | suíte completa |
| 3 | 34/34 | suíte completa |

## Documentação (D1-D3)
- [x] D1 — código-fonte comentado (11 arquivos, só comentários; inclui o CLAUDE.md atualizado)
- [x] D2 — documentação executiva em `docs/v2/documentacao.md` (versão 2)
- [x] D3 — `docs/contexto-geral.md` atualizado

## Exceções
Nenhuma.

## Pronto para revisão
sim (2026-12-24 23:36; incrementos 0a a 4 commitados, caracterização 34/34)
