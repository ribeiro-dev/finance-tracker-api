# Contexto do incremento 2 — /users só da própria conta e remoção de POST /users

- **Feature:** correcao-bugs-api (modo: refatoracao)
- **Repositório:** /home/ribeiro/coding/finance-tracker/api
- **Complexidade:** regra
- **Depende de:** 0b

## O que o plano diz
Etapa 2 do 03: "`/users` só da própria conta e remoção de `POST /users` (item 2: ALT-05 a ALT-08): `start/routes.ts`, `users_controller.ts`, `user_service.ts`, `validators/user.ts`. Invariantes em risco: INV-001, INV-006, INV-017."

To-be, item 2 (copiado):
> - `start/routes.ts`: remove `router.post('/', [UsersController, 'store'])`.
> - `UsersController.index`: devolve `{ data: [usuário logado] }`, no mesmo formato de hoje (`id, name, email, isActive, categories`). O `UserService.findAll()` passa a ser `findAllByUserId(userId)` (mesma consulta com `where('id', userId)` e o mesmo mapeamento), porque não tem outro uso.
> - `UsersController.update`/`destroy`: `if (Number(userId) !== request.user.id) throw new NotFoundException('User not found')` antes de qualquer acesso ao banco. No `update`, `await this.userService.findById(userId)` e `NotFoundException` se vier `null`, fora do `try`.
> - Remove `UsersController.store`, `createUserValidator` (`app/validators/user.ts`), `UserService.create` e o import de `hash` que só o `store` usava.

ADR-003: `GET /users` mantém o formato de lista com um único item. Risco: `request.params()` traz string; comparar com `Number(userId)`.

Mudanças intencionais (02): ALT-05, ALT-06, ALT-07, ALT-08. Preservar INV-006 (`PUT /users/:id` 204, `DELETE /users/:id` 204) e INV-017 (`PUT` só altera `name` e `isActive`).

## Arquivos
| Ação | Arquivo | Observação |
|---|---|---|
| alterar | `start/routes.ts` | linha 38 |
| alterar | `app/controllers/users_controller.ts` | `index`, remover `store`, `update` (linha 63 sem `await`; checagens fora do `try`), `destroy` |
| alterar | `app/services/user_service.ts` | `findAll` → `findAllByUserId(userId)`; remover `create`; remover `IUserCreate` do import se ficar sem uso |
| alterar | `app/validators/user.ts` | remover `createUserValidator` |

Avalie também se `IUserCreate` em `app/interfaces/user.ts` fica sem nenhum uso; se ficar, pode ficar (interface exportada não gera erro), não remova arquivos fora da lista sem necessidade.

## Padrões a seguir
- `app/controllers/categories_controller.ts` para leitura de `request.user.id` e params.
- Exceções de `app/exceptions/`.

## Interfaces consumidas
- `request.user: IJwtUser` (`{ id: number, name, email }`), de `config/extensions.ts`.
- `UserService.findById(userId): Promise<IUserRetrieve | null>`.

## Aprendizados que se aplicam
Nenhum.

## Verificação
`npx eslint <arquivos tocados>`, `npm run typecheck`, `node ace test functional --files=tests/functional/users.spec.ts --files=tests/functional/auth.spec.ts`. Use o Node 24: `export PATH=$HOME/.local/share/fnm/node-versions/v24.24.0/installation/bin:$PATH`. O lint dos arquivos tem erros de prettier que já existiam no HEAD; não os corrija (só não crie erros novos).

## Decisões da conversa
POST /users removido por decisão do usuário (2026-12-24): o cadastro é pelo `/auth/register`.
