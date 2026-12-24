# 01 — Planejamento: Correção de bugs da API

## Objetivo de negócio
Fechar três falhas de autorização que deixam um usuário logado mexer em dados de outro (apagar transações, usar categoria alheia e listar, editar ou apagar contas de terceiros). Corrigir também os bugs de comportamento achados na leitura do código, que fazem o relatório ignorar o período pedido, quebram o login de contas criadas por `POST /users`, devolvem o erro errado no login e informam a expiração do token na unidade errada.

## Contexto
A lista saiu da leitura completa do código feita para escrever o `CLAUDE.md`, com decisões do usuário na conversa de 2026-12-24:
- quando o recurso é de outro usuário, a API responde **404** (`NotFoundException`), nunca 401, porque o frontend desloga o usuário em qualquer 401 (`../frontend/src/lib/api.ts:29`);
- nas rotas `/users`, cada usuário só vê e edita a própria conta;
- `POST /users` é removida, porque o cadastro já existe em `POST /auth/register`.

Os problemas do frontend ficaram com o usuário, que vai corrigi-los no repositório `../frontend`.

## Escopo
**Inclui:**
1. `TransactionsController.destroy` (`app/controllers/transactions_controller.ts:318-320`): recusar com 404 quando a transação não é do usuário (hoje a exceção é criada e não lançada).
2. Rotas `/users` (`app/controllers/users_controller.ts`, `start/routes.ts`):
   - `GET /users` devolve só o usuário logado;
   - `PUT` e `DELETE /users/:userId` respondem 404 quando `userId` é diferente do id do usuário logado;
   - remover `POST /users`, junto com `UsersController.store`, `createUserValidator` e `UserService.create`, se não tiverem outro uso. Isso elimina o hash duplo da senha.
3. `TransactionsController.store` (`transactions_controller.ts:251`): faltava o `await` em `categoryService.userIsOwner`.
4. `ReportsController.summary` (`app/controllers/reports_controller.ts:188`): trocar `!(start_date | end_date)` por `!start_date || !end_date` e fazer o período pedido chegar à consulta.
5. README da API: tirar `/reports/categories`, colocar o prefixo `/api` nas rotas, dizer que a produção usa Postgres e citar o login com Google.
6. Testes funcionais Japa para as três falhas de autorização (itens 1, 2 e 3), criando a estrutura `tests/functional`.
7. `UsersController.update` (`users_controller.ts:392`): faltava o `await` em `userService.findById`.
8. `AuthService.verifyCredentials` (`app/services/auth_service.ts:455`): email inexistente deve responder `InvalidCredentialsException`, como senha errada, e não 404 (`findByOrFail`).
9. `JwtUtil.generateAccessToken` (`app/utils/jwt.ts:20`): `expiresAt` deve ser um timestamp em milissegundos (hoje soma 3600 segundos a um valor em ms).
10. Recusa por dono também em categorias (`categories_controller.ts:126-129` e `151-154`): 404 em vez de 400.

**Não inclui:**
- Correções no frontend (com o usuário).
- Papel de administrador.
- Refresh token, expiração configurável ou outras mudanças no JWT além do item 9.
- Padronizar o idioma das mensagens de erro.
- Trocar o tratamento de `SQLITE_CONSTRAINT_UNIQUE` em `UsersController.update` por algo que funcione no Postgres (fica como débito técnico).
- O `whereBetween` com coluna `dateTime`, que pode deixar de fora transações do último dia do período quando a hora não é meia-noite (fica como observação).

## Viabilidade
- **Técnica:** viável. São mudanças pequenas em controllers, services, rotas e README, mais a estrutura de testes.
- **Riscos principais:**
  - Os testes funcionais usam o banco SQLite de dev (`tmp/db.sqlite3`) se nada mudar, e podem apagar dados locais. Mitigação: banco de teste separado, definido na Fase 3.
  - A remoção de `POST /users` e a mudança no `GET /users` alteram contratos. O frontend não usa `/users` (conferido em `../frontend/src`), então o impacto conhecido é nenhum.
  - O `expiresAt` muda de valor. O frontend não lê esse campo (conferido em `../frontend/src`).

## Estimativa sem o plugin
<!-- Declarada por uma pessoa, nunca pelo agente. Unidades: horas de trabalho (esforço) e dias úteis (prazo). Deixe em branco se não houver estimativa. -->
- Horas de trabalho:
- Dias úteis:
- Quem estimou e como: o usuário optou por deixar em branco
- Histórico do Jira (opcional): não consultado

## Planejado com o plugin
<!-- Sem histórico de features anteriores neste repositório: fica em branco. -->
| Fase | Horas planejadas |
|---|---|
| Arquitetura | |
| Desenvolvimento | |
| Revisão | |
| Documentação | |
| Testes | |
| Entrega | |
| **Total** | |

## Recursos e pessoas envolvidas
| Nome | Papel | Responsabilidade |
|---|---|---|
| ribeiro-dev | Dono do projeto | Aprovar os requisitos e revisar o PR |
| Claude (fluxo-dev) | Execução automática | Arquitetura, implementação, revisão, documentação, testes e PR |

## Dependências
Nenhuma externa. O PR vai para a `develop`.

## Premissas
- P1. Os testes rodam com `NODE_ENV=test` num SQLite separado do de dev; a forma exata fica para a Fase 3.
- P2. Na recusa por dono, a API também responde 404 quando o recurso não existe, para que as duas situações sejam indistinguíveis e não revelem a existência de IDs de outros usuários.
- P3. `GET /users` continua devolvendo uma lista (`{ data: [usuário] }`) com um único item, para não mudar o formato da resposta.
- P4. Categoria de outro usuário enviada no corpo de `POST /transactions` continua respondendo 400 (`Category is not valid`): é validação de um campo do corpo, não acesso a um recurso.

## Critérios de sucesso
- Os três cenários de autorização são cobertos por testes funcionais que falham no código atual e passam depois da correção.
- O dono continua conseguindo fazer tudo o que fazia com os próprios recursos.
- `npm run lint` e `npm run typecheck` passam.

## Aprendizados aplicados
Nenhum (`.claude/aprendizados.md` ainda não existe).

## Aprovação
- Aprovado por: ribeiro-dev
- Data/hora: 2026-12-24 02:10
