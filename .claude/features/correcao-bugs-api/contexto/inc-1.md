# Contexto do incremento 1 — Recusa por dono em transações e categorias

- **Feature:** correcao-bugs-api (modo: refatoracao)
- **Repositório:** /home/ribeiro/coding/finance-tracker/api
- **Complexidade:** regra
- **Depende de:** 0a (banco de teste), 0b (caracterização)

## O que o plano diz
Etapa 1 do 03: "Recusa por dono em transações e categorias (item 1 do to-be: ALT-01 a ALT-04): `transactions_controller.ts`, `categories_controller.ts`. Invariantes em risco: INV-001, INV-005, INV-006, INV-010, INV-011, INV-016."

To-be, item 1 (copiado):
> **Recusa por dono = 404.** Nos controllers de transações, categorias e usuários, recurso inexistente ou de outro usuário lança `NotFoundException` com mensagem específica (`'Transaction not found'`, `'Category not found'`, `'User not found'`), fora de blocos `try/catch` que a converteriam em 500.
> - `TransactionsController.update`/`destroy`: depois de `findById`, `if (!transaction || transaction.creator.id !== userId) throw new NotFoundException('Transaction not found')`. No `update`, essa checagem vem **antes** da checagem da categoria do corpo, que continua 400 (INV-016).
> - `TransactionsController.store`: `await this.categoryService.userIsOwner(...)`; continua 400 `'Category is not valid'` (P4).
> - `CategoriesController.update`/`delete`: troca `BadRequestException('Categoria nao encontrada')` por `NotFoundException('Category not found')`.

ADR-001: recusa por dono responde 404, igual a recurso inexistente (o frontend desloga em qualquer 401).

Mudanças intencionais (02): ALT-01 (`DELETE /transactions/:id` alheia ou inexistente → 404 e não apaga), ALT-02 (`PUT /transactions/:id` alheia ou inexistente → 404), ALT-03 (`POST /transactions` com categoria alheia → 400, não cria), ALT-04 (`PUT`/`DELETE /categories/:id` alheia ou inexistente → 404).

## Arquivos
| Ação | Arquivo | Observação |
|---|---|---|
| alterar | `app/controllers/transactions_controller.ts` | `store` (linha 52: falta `await`), `update` (76-90), `destroy` (114-121: falta `throw`) |
| alterar | `app/controllers/categories_controller.ts` | `update` (51-54) e `delete` (76-79) |

## Padrões a seguir
- Exceções: `app/exceptions/not_found_exception.ts` (`new NotFoundException('Transaction not found')`), já importada como em `app/controllers/users_controller.ts`.
- Comparação de dono: `transaction.creator.id` (number) e `request.user.id` (number). Use `!==`.
- Remova imports que ficarem sem uso (ex.: `UnauthorizedException` em transactions_controller).

## Interfaces consumidas
- `TransactionService.findById(id): Promise<ITransactionRetrieve | null>` (com `creator` e `category` carregados).
- `CategoryService.userIsOwner(categoryId, userId): Promise<boolean>` (false para inexistente ou alheia).

## Aprendizados que se aplicam
Nenhum.

## Verificação
`npx eslint app/controllers/transactions_controller.ts app/controllers/categories_controller.ts`, `npm run typecheck`, `npm test -- --files tests/functional/transactions.spec.ts tests/functional/categories.spec.ts` (caracterização verde).

## Decisões da conversa
Nenhuma além das que estão no 02 e no 03.
