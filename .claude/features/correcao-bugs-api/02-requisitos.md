# 02 — Requisitos (refatoração): Correção de bugs da API

## Motivação
Correção de bugs: três falhas de autorização e cinco bugs de comportamento, além de alinhar o README ao código e criar os primeiros testes do projeto. As mudanças de comportamento são intencionais e estão em "Invariantes alterados intencionalmente". Todo o resto deve continuar igual.

## Pontos de entrada afetados
| Ponto de entrada | Tipo (HTTP / evento / fila / job / função pública) | Consumidores |
|---|---|---|
| `POST /api/auth/login` | HTTP | Frontend (`authStore.login`) |
| `POST /api/auth/google` | HTTP | Frontend (`authStore.loginWithGoogle`) |
| `POST /api/auth/register` | HTTP | Frontend (`authStore.register`) |
| `GET/POST/PUT/DELETE /api/users[/:userId]` | HTTP | Nenhum conhecido (o frontend não usa) |
| `PUT/DELETE /api/categories/:categoryId` | HTTP | Frontend (`categoriesApi`) |
| `POST/PUT/DELETE /api/transactions[/:transactionId]` | HTTP | Frontend (`transactionsApi`) |
| `GET /api/reports/summary` | HTTP | Frontend (`reportsApi.getSummary`) |

## Invariantes — o que NÃO pode mudar

### Contratos externos intocáveis
| ID | Contrato | Detalhe (payload, formato, códigos de erro, ordenação...) |
|---|---|---|
| INV-001 | Formato das respostas | Sucesso `{ data: ... }`; erro `{ error: { code, message } }` |
| INV-002 | `POST /auth/login` e `POST /auth/google` | 200 com `{ data: { accessToken, expiresAt } }` |
| INV-003 | `POST /auth/register` | 201 com `{ message, data: { id, name, email, isActive }, token: { accessToken, expiresAt } }`; 409 `E_CONFLICT` para email repetido |
| INV-004 | Autenticação | Sem header `Authorization` → 401 `E_UNAUTHORIZED`; token inválido ou expirado → 400 `E_INVALID_TOKEN` |
| INV-005 | Rotas de categorias, transações e relatórios | Mesmos caminhos e métodos; mesmos formatos de corpo e de resposta (`toResponse()` dos models) |
| INV-006 | Status de sucesso | `POST /categories` 201; `PUT /categories/:id` 200; `DELETE /categories/:id` 204; `POST /transactions` 200; `PUT /transactions/:id` 200; `DELETE /transactions/:id` 200 com a transação apagada; `PUT /users/:id` 204; `DELETE /users/:id` 204 |

### Comportamentos que devem ser preservados
| ID | Comportamento | Como verificar |
|---|---|---|
| INV-010 | O dono lista, cria, edita e apaga as próprias categorias e transações como hoje | Testes de caracterização do fluxo do dono |
| INV-011 | `GET /categories` e `GET /transactions` devolvem só os recursos do usuário logado | Teste com dois usuários |
| INV-012 | `GET /transactions` sem datas devolve o mês atual; com `start_date` e `end_date` filtra o período, ordenado por `date` decrescente | Teste funcional |
| INV-013 | `GET /reports/summary` sem datas devolve o mês atual com `period`, `income`, `expenses` e `balance` | Teste funcional |
| INV-014 | O cadastro (`/auth/register` e o primeiro login com Google) cria as 4 categorias padrão numa transação | Teste funcional do register |
| INV-015 | Login com senha errada → 400 `E_INVALID_CREDENTIALS` | Teste funcional |
| INV-016 | Uma categoria de outro usuário enviada no corpo de `PUT /transactions/:id` → 400 | Teste funcional |
| INV-017 | `PUT /users/:id` só altera `name` e `isActive` | Teste funcional |

### Bugs conhecidos a preservar
Nenhum. Todos os bugs conhecidos são corrigidos (ver abaixo).

| ID | Bug | Quem pode depender dele | Decisão |
|---|---|---|---|
| — | — | — | — |

## O que pode mudar
- Estrutura interna de controllers e services ligada às correções.
- Remoção de `UsersController.store`, `createUserValidator` e `UserService.create` (se não tiverem outro uso).
- Configuração do banco no ambiente de teste e a estrutura `tests/`.
- README.

## Invariantes alterados intencionalmente
Mudanças de comportamento decididas pelo usuário na conversa de 2026-12-24. Cada uma tem um critério de aceite.

| ID | Mudança | Motivo | Aprovado por | Data |
|---|---|---|---|---|
| ALT-01 | `DELETE /transactions/:id` de uma transação de outro usuário (ou inexistente) → 404 `E_NOT_FOUND`, e a transação **não** é apagada | Falha de autorização: hoje qualquer usuário logado apaga | ribeiro-dev | 2026-12-24 |
| ALT-02 | `PUT /transactions/:id` de uma transação de outro usuário (ou inexistente) → 404 `E_NOT_FOUND` (hoje 400) | A recusa por dono é 404, para não deslogar no frontend e não revelar IDs | ribeiro-dev | 2026-12-24 |
| ALT-03 | `POST /transactions` com `categoryId` de outro usuário → 400 e a transação não é criada | Falha de autorização: hoje a checagem sempre passa (falta `await`) | ribeiro-dev | 2026-12-24 |
| ALT-04 | `PUT` e `DELETE /categories/:id` de uma categoria de outro usuário (ou inexistente) → 404 `E_NOT_FOUND` (hoje 400) | Recusa por dono padronizada em 404 | ribeiro-dev | 2026-12-24 |
| ALT-05 | `GET /users` → `{ data: [usuário logado] }`, uma lista com um único item e o mesmo formato de hoje | Cada usuário só vê a própria conta | ribeiro-dev | 2026-12-24 |
| ALT-06 | `PUT` e `DELETE /users/:userId` com `userId` diferente do usuário logado → 404 `E_NOT_FOUND`, sem alterar nada | Cada usuário só edita ou apaga a própria conta | ribeiro-dev | 2026-12-24 |
| ALT-07 | `POST /users` deixa de existir (404 do roteador) | O cadastro é feito por `/auth/register`; isso também elimina o hash duplo | ribeiro-dev | 2026-12-24 |
| ALT-08 | `PUT /users/:userId` da própria conta, com o usuário já apagado → 404 `E_NOT_FOUND` (hoje o `findById` sem `await` nunca detecta) | Bug | ribeiro-dev | 2026-12-24 |
| ALT-09 | `GET /reports/summary` com `start_date` e `end_date` calcula o período pedido (hoje sempre usa o mês atual); `period` devolve as datas pedidas em `yyyy-MM-dd`, nos dois formatos aceitos (`YYYY-MM-DD` e `DD-MM-YYYY`) | Bug | ribeiro-dev | 2026-12-24 |
| ALT-10 | `POST /auth/login` com email não cadastrado → 400 `E_INVALID_CREDENTIALS`, igual à senha errada (hoje 404) | Bug; também evita revelar quais emails existem | ribeiro-dev | 2026-12-24 |
| ALT-11 | `expiresAt` (login, Google e register) passa a ser o timestamp de expiração em milissegundos, igual a agora + 3.600.000 ms, coerente com o `exp` do JWT | Bug de unidade | ribeiro-dev | 2026-12-24 |

### Requisitos que não mudam comportamento
| ID | Requisito | Critério de aceite |
|---|---|---|
| REQ-01 | README da API alinhado ao código | Sem `/reports/categories`; rotas com prefixo `/api`; menciona SQLite em dev e Postgres em produção; menciona o login com Google |
| REQ-02 | Testes funcionais Japa das falhas de autorização | Existem testes em `tests/functional` para ALT-01, ALT-03 e ALT-05/ALT-06, que rodam com `npm test` num banco de teste separado do de dev e passam depois da correção |

## Premissas
- Recusa por dono e recurso inexistente respondem do mesmo jeito (404), para não revelar IDs de outros usuários.
- Os testes não podem tocar `tmp/db.sqlite3` (banco de dev).

## Aprendizados aplicados
Nenhum (`.claude/aprendizados.md` ainda não existe).

## Aprovação
- Aprovado por: ribeiro-dev
- Data/hora: 2026-12-24 02:10
