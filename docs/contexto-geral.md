# Contexto Geral do Ambiente

Arquivo único, mantido atualizado a cada documentação (não versionado).

## Aplicações no Ambiente
| Aplicação | Responsabilidade | Localização |
|---|---|---|
| finance-tracker-api | API REST de finanças pessoais: usuários, categorias, transações, resumo; autenticação JWT e login Google | `/home/ribeiro/coding/finance-tracker/api` (AdonisJS 6, TypeScript; SQLite em dev, Postgres/Supabase em produção) |
| frontend | Aplicativo web (React 19, Vite, TypeScript) usado pelas pessoas para ver e lançar finanças | `/home/ribeiro/coding/finance-tracker/frontend` (repositório separado; ainda sem `docs/`) |

## Mapa de Integrações
```
Navegador -> frontend (React) --HTTP/JSON, Bearer JWT--> finance-tracker-api --> Banco (SQLite dev | Postgres Supabase prod)
                |                                              |
                +-- Google OAuth (código de login) -----------+--> Google (verifica o código e o id token)
```

## Detalhamento das Conexões
| De | Para | Como | O quê |
|---|---|---|---|
| frontend | API | HTTP REST via axios (`src/lib/api.ts`, `src/services/*.ts`); base `VITE_API_BASE_URL` (padrão `http://localhost:3333/api/`); CORS aberto | Login, cadastro, login Google, categorias, transações e resumo. Envia `Authorization: Bearer <token>` (token em `localStorage`). Lê `response.data.data`; no cadastro lê `response.data.token.accessToken`. Em 401 ou `E_INVALID_TOKEN`, limpa o token e vai para `/login`. Não usa as rotas `/users` (restritas à própria conta, sem `POST`). Recurso de outro usuário responde 404 `E_NOT_FOUND`, nunca 401 |
| frontend | Google | `@react-oauth/google` (fluxo `auth-code`) | Obtém o código que é enviado a `POST /api/auth/google` |
| API | Google | `google-auth-library` | Troca o código por tokens e valida o id token (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`) |
| API | Banco | Lucid ORM; SQLite local ou Postgres no pooler do Supabase | Usuários, categorias e transações |

## Notas
- Contratos que o frontend depende e a API deve preservar: formato `{ data }` / `{ error: { code, message } }`, `E_INVALID_TOKEN`, formato do cadastro com `token`. Ver `docs/v2/documentacao.md` da API.
- Frontend: documentação própria ainda não existe; as informações acima vêm de `src/lib/api.ts` e `src/services`.
