# 03 — Arquitetura (refatoração): Correção de bugs da API

## As-is (estado atual)
- Documentação gerada (D1-D3): `docs/v1/documentacao.md` — versão 1 (as-is)
- Resumo da estrutura atual: AdonisJS 6 em camadas (rota → middleware `auth` → controller → validator VineJS → service → model Lucid). Os controllers fazem a checagem de dono chamando o service (`userIsOwner`, `findById` + comparação de `creator.id`) e lançam as exceções HTTP de `app/exceptions/`. O JWT é próprio (`app/utils/jwt.ts`), e o payload chega em `request.user`. Os testes usam Japa (`tests/bootstrap.ts`), mas as suítes `unit` e `functional` não têm arquivos. Com `NODE_ENV=test`, o banco é o mesmo SQLite de dev (`config/database.ts`, `tmp/db.sqlite3`).

### Problemas do estado atual
| Problema | Onde | Impacto |
|---|---|---|
| `new UnauthorizedException` sem `throw` | `TransactionsController.destroy` (`app/controllers/transactions_controller.ts:119-121`) | Qualquer usuário apaga transações de outro (ALT-01) |
| Recusa por dono com 400 | `TransactionsController.update` (`transactions_controller.ts:76-90`), `CategoriesController.update`/`delete` (`categories_controller.ts:51-54, 76-79`) | Fora do padrão 404 decidido (ALT-02, ALT-04) |
| `userIsOwner` sem `await` | `TransactionsController.store` (`transactions_controller.ts:52`) | Categoria de outro usuário é aceita (ALT-03) |
| `/users` sem checagem de dono; `POST /users` com hash duplo | `app/controllers/users_controller.ts`, `start/routes.ts:36-43` | Qualquer usuário lista, edita e apaga contas; contas criadas por `POST /users` não fazem login (ALT-05 a ALT-07) |
| `findById` sem `await` | `UsersController.update` (`users_controller.ts:63`) | Usuário inexistente nunca é detectado (ALT-08) |
| `!(start_date \| end_date)` e datas cruas da query string | `ReportsController.summary` (`app/controllers/reports_controller.ts:19-28`) | O período pedido é sempre ignorado (ALT-09) |
| `findByOrFail` no login | `AuthService.verifyCredentials` (`app/services/auth_service.ts:24`) | Email inexistente → 404 (ALT-10) |
| `expiresAt` em unidades misturadas | `JwtUtil.generateAccessToken` (`app/utils/jwt.ts:20`) | Valor de expiração errado (ALT-11) |
| Banco de teste igual ao de dev | `config/database.ts:13` | Testes apagariam dados locais |

## Conformidade com o CLAUDE.md
Sem contradições. Segue o fluxo controller → validator → service → model, as exceções de `app/exceptions/` com `IErrorResponse`, a senha em texto puro passada ao model (hook `@beforeSave`) e o código compatível com SQLite e Postgres. O `CLAUDE.md` diz que não há testes; ao fim da feature, atualizar a linha de `npm test` e as observações de `/users` (feito na Documentação).

## To-be (estado proposto)
Mesma estrutura, com estas mudanças:

1. **Recusa por dono = 404.** Nos controllers de transações, categorias e usuários, recurso inexistente ou de outro usuário lança `NotFoundException` com mensagem específica (`'Transaction not found'`, `'Category not found'`, `'User not found'`), fora de blocos `try/catch` que a converteriam em 500.
   - `TransactionsController.update`/`destroy`: depois de `findById`, `if (!transaction || transaction.creator.id !== userId) throw new NotFoundException('Transaction not found')`. No `update`, essa checagem vem **antes** da checagem da categoria do corpo, que continua 400 (INV-016).
   - `TransactionsController.store`: `await this.categoryService.userIsOwner(...)`; continua 400 `'Category is not valid'` (P4).
   - `CategoriesController.update`/`delete`: troca `BadRequestException('Categoria nao encontrada')` por `NotFoundException('Category not found')`.
2. **`/users` só da própria conta.**
   - `start/routes.ts`: remove `router.post('/', [UsersController, 'store'])`.
   - `UsersController.index`: devolve `{ data: [usuário logado] }`, no mesmo formato de hoje (`id, name, email, isActive, categories`). O `UserService.findAll()` passa a ser `findAllByUserId(userId)` (mesma consulta com `where('id', userId)` e o mesmo mapeamento), porque não tem outro uso.
   - `UsersController.update`/`destroy`: `if (Number(userId) !== request.user.id) throw new NotFoundException('User not found')` antes de qualquer acesso ao banco. No `update`, `await this.userService.findById(userId)` e `NotFoundException` se vier `null`, fora do `try`.
   - Remove `UsersController.store`, `createUserValidator` (`app/validators/user.ts`), `UserService.create` e o import de `hash` que só o `store` usava.
3. **Relatório.** `ReportsController.summary` usa o retorno de `request.validateUsing(reportsSummaryValidator)`. O validator ganha o mesmo `.transform(formatDate)` que `getTransactionsValidator` já usa, devolvendo `yyyy-MM-dd`. Fonte única: `formatDate` (`app/validators/transaction.ts:5`) passa a ser exportado e é importado em `app/validators/report.ts`, sem cópia. A condição vira `!start_date || !end_date`. A leitura de `request.qs()` sai.
4. **Login.** `AuthService.verifyCredentials` usa `User.findBy({ email })` e devolve `false` quando não acha o usuário; o controller já lança `InvalidCredentialsException` para `false`.
5. **JWT.** `expiresAt = Date.now() + JwtUtil.expirationTime * 1000`, com `expirationTime = 3600` em segundos e `expiresIn: JwtUtil.expirationTime` no `jwt.sign`, para os dois valores virem da mesma constante.
6. **Banco de teste.** `config/database.ts`: o SQLite usa `app.tmpPath(NODE_ENV === 'test' ? 'db.test.sqlite3' : 'db.sqlite3')`. `tests/bootstrap.ts`: `runnerHooks.setup` primeiro garante a pasta com `mkdirSync(app.tmpPath(), { recursive: true })` (a pasta `tmp` está no `.gitignore` e não existe num clone limpo, e o `better-sqlite3` não cria o diretório) e depois chama `testUtils.db().migrate()`, que migra antes da suíte e desfaz no fim. Cada grupo de teste usa `group.each.setup(() => testUtils.db().withGlobalTransaction())`.
7. **README.** Rotas com `/api`, sem `/reports/categories`, com SQLite (dev) e Postgres (produção), login com Google e a rota `/auth/register`.

## Estratégia de migração
- **Estratégia escolhida:** incremental.
- **Justificativa:** são correções independentes em pontos diferentes. Cada etapa é pequena, verificável pela caracterização e reversível com um `git revert` do commit da etapa. Feature flag ou strangler fig não fazem sentido para correções de bug.

### Etapas
| Etapa | O que muda | Repositório | Invariantes em risco | Depende de | Complexidade | Rollback |
|---|---|---|---|---|---|---|
| 0a | Infraestrutura de teste (item 6 do to-be, ADR-002): `config/database.ts`, `tests/bootstrap.ts` | api | nenhum (só ambiente `test`) | — | regra | `git revert` |
| 0b | Testes de caracterização dos invariantes INV-001 a INV-017 sobre o código atual (`fluxo-testador`, modo `caracterizacao`): `tests/functional/{auth,categories,transactions,reports,users}.spec.ts` e, se preciso, um helper em `tests/helpers/` | api | todos (só leitura do comportamento) | 0a | regra | apagar os specs |
| 1 | Recusa por dono em transações e categorias (item 1 do to-be: ALT-01 a ALT-04): `transactions_controller.ts`, `categories_controller.ts` | api | INV-001, INV-005, INV-006, INV-010, INV-011, INV-016 | 0b | regra | `git revert` do commit da etapa |
| 2 | `/users` só da própria conta e remoção de `POST /users` (item 2: ALT-05 a ALT-08): `start/routes.ts`, `users_controller.ts`, `user_service.ts`, `validators/user.ts` | api | INV-001, INV-006, INV-017 | 0b | regra | `git revert` |
| 3 | Login, JWT e relatório (itens 3, 4 e 5: ALT-09 a ALT-11): `auth_service.ts`, `utils/jwt.ts`, `reports_controller.ts`, `validators/report.ts` | api | INV-002, INV-003, INV-004, INV-013, INV-015 | 0b | regra | `git revert` |
| 4 | README (item 7: REQ-01) | api | nenhum | — | mecânico | `git revert` |

As etapas 0a e 0b são o passo 1 da Fase 4 em refatoração: a caracterização precisa estar verde no código atual antes de qualquer correção. A 0a é feita antes da 0b porque os specs precisam do banco de teste. A caracterização completa roda de novo ao fim da etapa 3, e a etapa 4 não toca código.

**Verificação ao concluir cada etapa:** `npx eslint <arquivos tocados>`, `npm run typecheck` e `npm test -- --files <specs dos invariantes em risco>`. Na 0a: `npm test` (sem specs ainda) sobe e migra o `tmp/db.test.sqlite3` sem erro, e o `tmp/db.sqlite3` não muda (data de modificação igual antes e depois). Na 0b: `npm test` verde no código atual. Ao fim da etapa 3: `npm run lint` e `npm test` completos.

## Cobertura dos invariantes
Todos em `tests/functional/`, com dois usuários criados por teste (dono e outro) e tokens gerados por `JwtUtil.generateAccessToken`.

| Invariante | Teste de caracterização previsto |
|---|---|
| INV-001 | Verificado em todos os specs: formato `{ data }` e `{ error: { code, message } }` |
| INV-002 | `auth.spec.ts`: login devolve 200 com `data.accessToken` e `data.expiresAt` |
| INV-003 | `auth.spec.ts`: register devolve 201 com `message`, `data` e `token`; email repetido → 409 `E_CONFLICT` |
| INV-004 | `auth.spec.ts` (ou `middleware.spec.ts`): sem header → 401 `E_UNAUTHORIZED`; token inválido → 400 `E_INVALID_TOKEN` |
| INV-005, INV-006, INV-010 | `categories.spec.ts` e `transactions.spec.ts`: CRUD do dono com os status e formatos atuais |
| INV-011 | `categories.spec.ts` e `transactions.spec.ts`: listagem não traz recursos do outro usuário |
| INV-012 | `transactions.spec.ts`: sem datas → mês atual; com datas → só o período, em ordem decrescente |
| INV-013 | `reports.spec.ts`: sem datas → `period` do mês atual e totais corretos |
| INV-014 | `auth.spec.ts`: register cria as 4 categorias padrão |
| INV-015 | `auth.spec.ts`: senha errada → 400 `E_INVALID_CREDENTIALS` |
| INV-016 | `transactions.spec.ts`: `PUT` com categoria do outro usuário → 400 |
| INV-017 | `users.spec.ts`: `PUT /users/:id` da própria conta altera `name` e `isActive` e ignora `email`/`password` |

Os testes das mudanças intencionais (ALT-01 a ALT-11, e o REQ-02 para as falhas de autorização) são escritos na Fase 5, porque descrevem o comportamento novo e falhariam como caracterização do código atual.

## Decisões (ADRs)

### ADR-001 — Recusa por dono responde 404, igual a recurso inexistente
- **Contexto:** o frontend desloga o usuário em qualquer 401 (`../frontend/src/lib/api.ts:29`). Status diferentes para "não existe" e "não é seu" revelariam quais IDs existem.
- **Decisão:** `NotFoundException` para os dois casos em transações, categorias e usuários (decisão do usuário em 2026-12-24).
- **Consequências:** `PUT` e `DELETE` de categoria e `PUT` de transação inexistentes passam de 400 para 404. A categoria do corpo da transação continua 400, porque é validação de campo.

### ADR-002 — Banco SQLite separado para testes, com migração por suíte e transação global por teste
- **Contexto:** com `NODE_ENV=test`, os testes usariam `tmp/db.sqlite3`, o banco de dev.
- **Decisão:** o arquivo `tmp/db.test.sqlite3` quando `NODE_ENV=test`; `testUtils.db().migrate()` no setup do runner e `withGlobalTransaction()` em cada teste. É o padrão documentado do AdonisJS, já disponível em `@adonisjs/lucid` (`build/src/test_utils/database.d.ts`), sem dependência nova.
- **Consequências:** os testes não tocam os dados de dev. O `tests/bootstrap.ts` cria a pasta `tmp` antes de migrar, para funcionar num clone limpo (escolhido no lugar de um `tmp/.gitkeep` com exceção no `.gitignore`, que mexeria na regra de ignorar o build). O `.env` local precisa existir para `APP_KEY` (ele já é exigido para rodar a API). O CI, se um dia existir, vai precisar das variáveis do `start/env.ts`.
- **Descartadas:** `truncate()` por teste (mais lento e apaga dados se o arquivo errado for usado) e `:memory:` (o `migrate()` e o servidor HTTP do teste precisariam compartilhar a mesma conexão; não verificado nesta versão do Lucid).

### ADR-003 — `GET /users` mantém o formato de lista
- **Contexto:** o usuário decidiu que cada um só vê a própria conta; o frontend não usa a rota.
- **Decisão:** `{ data: [usuário] }`, com um único item e os mesmos campos de hoje (P3 do 01).
- **Consequências:** nenhum consumidor quebra por mudança de formato. Um endpoint `/users/me` foi descartado por ser contrato novo, que ninguém pediu.

## Riscos técnicos
| Risco | Impacto | Mitigação |
|---|---|---|
| `request.params()` traz o `userId` como string e `request.user.id` como número | A comparação estrita sempre recusaria o dono | `Number(userId)` na comparação, coberto por teste do dono (INV-017) |
| O `try/catch` dos controllers converte exceções em 500 | Um 404 lançado dentro do `try` viraria 500 | Checagens de dono fora do `try`, conferidas na Revisão |
| `withGlobalTransaction` e o servidor HTTP de teste na mesma conexão SQLite | Testes funcionais podem não ver os dados criados no teste | Padrão documentado do Adonis; se falhar, o testador cai para `truncate()` no `group.each.setup` e registra a decisão |
| Transações do último dia do período com hora diferente de meia-noite ficam fora do `whereBetween` | Totais incompletos | Fora de escopo (01); registrado como observação |
| `E_ROW_NOT_FOUND` em corridas (`TransactionsController.update` converte em 400; `UsersController.destroy` da própria conta já apagada vira 500) | Status fora do padrão 404 em casos raros | Fora de escopo: nenhum ALT exige; registrado como débito técnico (ARQ-006) |

## Revisão da arquitetura
<!-- Seção excluída do hash do recibo revisor-arquitetura: o orquestrador registra aqui as rodadas e as sugestões. -->
- Rodada 1 (fluxo-revisor): 0 bloqueantes, 2 importantes (ARQ-001, ARQ-002) e 5 sugestões (ARQ-003 a ARQ-007). Corrigidos no 03: ARQ-001 (etapas 0a e 0b no plano; etapas 1-3 dependem da 0b), ARQ-002 (criação da pasta `tmp` no bootstrap), ARQ-003 (linhas corrigidas e métodos citados), ARQ-004, ARQ-005 (fonte única de `formatDate`), ARQ-007 (`npm run lint` completo ao fim da etapa 3). ARQ-006 registrado como fora de escopo e débito técnico.
- Rodada 2 (fluxo-revisor): os 7 achados anteriores foram resolvidos; 0 bloqueantes, 0 importantes e 1 sugestão (ARQ-008: o Japa pode não rodar o setup do runner sem specs). Observação: a verificação da 0a (criação e migração do `tmp/db.test.sqlite3` sem tocar o `tmp/db.sqlite3`) é feita na primeira execução da 0b, quando já existem specs.

## Aprendizados aplicados
Nenhum (`.claude/aprendizados.md` ainda não existe).

## Aprovação
- Aprovado por: automático
- Data/hora: 2026-12-24 02:30
