# CLAUDE.md

Guia para o Claude Code trabalhar neste repositório.

## Visão geral

REST API de finanças pessoais (usuários, categorias, transações e relatórios) em **AdonisJS 6 + TypeScript**, com Lucid ORM e VineJS. É consumida pelo frontend React em `../frontend` (repositório git separado).

- Dev: SQLite (`tmp/db.sqlite3`, via `better-sqlite3`)
- Produção (`NODE_ENV=production`): Postgres no Supabase (`config/database.ts`)
- Autenticação: JWT próprio (`jsonwebtoken`), **não** usa os guards do `@adonisjs/auth` (o pacote está instalado mas não é usado)
- Login social: Google OAuth (fluxo `auth-code` com redirect `postmessage`)

## Comandos

```bash
npm run dev          # node ace serve --hmr (porta 3333)
npm run build        # build para ./build
npm start            # roda o build
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run format       # prettier
npm test             # node ace test (Japa) — testes funcionais em tests/functional
node ace test functional --files=<arquivo>   # só um subconjunto
node ace migration:run
node ace make:migration <nome>
```

Setup: `cp .env.example .env` e `node ace generate:key` para preencher `APP_KEY` (também é o segredo do JWT).

## Arquitetura

Fluxo de uma requisição: `start/routes.ts` → middleware → **controller** → **validator** (VineJS) → **service** → **model** (Lucid).

| Pasta | Papel |
|---|---|
| `start/routes.ts` | Todas as rotas, sob o prefixo `/api` |
| `start/kernel.ts` | Middlewares globais e o middleware nomeado `auth` |
| `app/controllers/` | Lê `request.user`, valida input, chama services, monta a resposta e lança exceções HTTP |
| `app/services/` | Acesso ao banco; injetados nos controllers via `@inject()` |
| `app/models/` | Models Lucid; cada um tem `toResponse()` que define o formato devolvido |
| `app/validators/` | Schemas VineJS compilados (`vine.compile`) |
| `app/interfaces/` | Tipos de payload (`I*Create`, `I*Update`, `I*Retrieve`) e de resposta |
| `app/exceptions/` | Uma classe por erro HTTP, cada uma com `handle()` próprio |
| `app/enums/` | `TransactionType` (`INCOME` / `EXPENSE`) |
| `app/utils/jwt.ts` | Gera/valida o access token |
| `config/extensions.ts` | Augmentation que adiciona `request.user: IJwtUser` |

Use os aliases de import do `package.json` (`#controllers/*`, `#services/*`, `#models/*`, `#validators/*`, `#exceptions/*`, `#start/*`…). Interfaces, enums e utils não têm alias e são importados por caminho relativo com extensão `.js` (ESM).

### Rotas (`/api`)

| Método | Rota | Auth | Observação |
|---|---|---|---|
| GET | `/health` (sem `/api`) | não | |
| POST | `/auth/login` | não | `{ email, password }` |
| POST | `/auth/google` | não | `{ code }` vindo do `useGoogleLogin` do frontend |
| POST | `/auth/register` | não | `{ email, password, name? }`; cria as categorias padrão |
| GET/PUT/DELETE | `/users`, `/users/:userId` | sim | Só a própria conta: GET devolve o usuário logado; PUT/DELETE de outro id → 404. Não há `POST /users` |
| GET/POST/PUT/DELETE | `/categories`, `/categories/:categoryId` | sim | Filtrado pelo usuário logado |
| GET/POST/PUT/DELETE | `/transactions`, `/transactions/:transactionId` | sim | GET aceita `start_date`/`end_date`; sem eles, usa o mês atual |
| GET | `/reports/summary` | sim | `start_date`/`end_date` opcionais; devolve income/expenses/balance |

Categoria ou transação de outro usuário (ou inexistente) em PUT/DELETE responde 404, nunca 401 (o frontend desloga em 401).

Formatos de data aceitos nos filtros: `YYYY-MM-DD` ou `DD-MM-YYYY`.

### Autenticação

- `AuthMiddleware` lê `Authorization: Bearer <token>`, valida com `APP_KEY` e põe o payload (`{ id, name, email }`) em `ctx.request.user`.
- O token expira em 1 hora e não existe refresh token.
- Sem header → `UnauthorizedException` (401). Token inválido ou expirado → `InvalidTokenException` (`E_INVALID_TOKEN`). O frontend trata os dois casos levando o usuário para `/login`.

### Convenções de resposta

- Sucesso: `{ data: ... }` (`ISuccessResponse`)
- Erro: `{ error: { code, message } }` (`IErrorResponse`), gerado pelo `handle()` de cada exceção em `app/exceptions/`
- **Exceção:** `/auth/register` devolve `{ message, data, token: { accessToken, expiresAt } }`, e o frontend lê `response.data.token.accessToken`. Não mude esse formato sem ajustar `../frontend/src/stores/authStore.ts`.
- `ForceJsonResponseMiddleware` faz os erros internos (VineJS etc.) saírem sempre em JSON.

Para um novo erro HTTP, crie uma classe em `app/exceptions/` seguindo o padrão das que já existem (`static status`, `static code`, `handle()` devolvendo `IErrorResponse`).

### Banco de dados

- Com `NODE_ENV=test`, o SQLite usa `tmp/db.test.sqlite3`, separado do banco de dev; o setup dos testes (`tests/bootstrap.ts`) roda as migrations.
- Tabelas: `users`, `categories` (`user_id` → users, CASCADE) e `transactions` (`user_id`, `category_id` → CASCADE; `amount decimal(10,2)`; `type` é um enum nativo `transaction_type`).
- Colunas em snake_case no banco e camelCase nos models (naming strategy padrão do Lucid).
- O Postgres devolve `decimal` e `sum()` como string; por isso existe `consume: Number` em `Transaction.amount` e `Number(...)` no `ReportService`. Mantenha isso ao adicionar campos numéricos ou agregações.
- O código precisa funcionar nos dois bancos (SQLite em dev, Postgres em prod). Evite SQL específico de um deles e lembre que códigos de erro como `SQLITE_CONSTRAINT_UNIQUE` não existem no Postgres.
- A connection string do Postgres tem o host do pooler do Supabase fixo no código; `DB_HOST` entra como sufixo do usuário (`user.<project-ref>`).
- Novos usuários (registro e primeiro login com Google) recebem as categorias padrão de `NEW_USER_DEFAULT_CATEGORIES` em `app/services/auth_service.ts`, dentro de uma transação.

### Senhas

O hook `@beforeSave` em `User` já faz o hash quando `password` muda. **Passe sempre a senha em texto puro para o model**; fazer o hash antes gera hash duplo e o login deixa de funcionar.

## Variáveis de ambiente

Validadas em `start/env.ts`: `NODE_ENV`, `PORT`, `APP_KEY`, `HOST`, `LOG_LEVEL`.
Lidas direto de `process.env`, sem validação: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Se adicionar alguma, inclua também em `.env.example`, de preferência no schema de `start/env.ts`.

## Frontend (`../frontend`)

React 19 + Vite + TypeScript, Tailwind 4, componentes shadcn/ui (Radix), TanStack Query, Zustand (`authStore`), axios, react-hook-form + zod, `@react-oauth/google`.

- `src/lib/api.ts`: instância do axios com `baseURL = VITE_API_BASE_URL` (padrão `http://localhost:3333/api/`); injeta o Bearer token do `localStorage` (`accessToken`) e redireciona para `/login` em 401 ou `E_INVALID_TOKEN`.
- `src/services/*.ts`: um cliente por recurso; todos leem `response.data.data`.
- `src/interfaces/*.ts`: tipos espelhados da API. Ao mudar o formato de uma resposta, atualize-os também.
- O CORS da API aceita qualquer origem (`origin: true`, `credentials: true`).

## Estilo

- Prettier com `@adonisjs/prettier-config` (aspas simples, sem ponto e vírgula, 2 espaços) e ESLint `@adonisjs/eslint-config`. Rode `npm run lint` e `npm run typecheck` antes de dar uma tarefa por concluída.
- Commits curtos com prefixo: `add:`, `fix:`, `ref:`. Branches `feat/<nome>` com PR para `develop`.
