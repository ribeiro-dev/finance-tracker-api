# Aprendizados

## Índice

| ID | Título | Etiquetas | Aplicar em |
|---|---|---|---|
| AP-001 | Recurso referenciado por ID exige checagem de dono provada com dois usuários | seguranca, backend, testes, nao-revisada | Requisitos, Arquitetura, Revisão, Testes |
| AP-002 | `await` ou `throw` ausente passa pelo lint e pelo typecheck | backend, qualidade, nao-revisada | Desenvolvimento, Revisão |
| AP-003 | Filtro opcional e campo calculado precisam de teste do efeito | backend, testes, contrato, nao-revisada | Desenvolvimento, Testes |
| AP-004 | Invariante de contrato se confere no código que responde, não no nome da exceção | requisitos, contrato, refatoracao, nao-revisada | Requisitos, Arquitetura |

## Lições

### AP-001 — Recurso referenciado por ID exige checagem de dono provada com dois usuários
- **Data:** 2026-12-24
- **Origem:** correcao-bugs-api / refatoracao — automática, não revisada
- **Tipo:** bug
- **Módulos afetados:** `app/controllers/transactions_controller.ts`, `app/controllers/users_controller.ts`, `app/controllers/categories_controller.ts`, `start/routes.ts`
- **Etiquetas:** seguranca, backend, testes
- **Causa raiz:** a autorização por dono é feita à mão em cada ação do controller, depois do middleware de autenticação, e nada exigia que ela existisse ou tivesse efeito. As rotas de usuários não tinham a checagem, a exclusão de transação criava a exceção sem lançá-la e a criação de transação não aguardava a checagem da categoria. A recusa também não seguia um status único (400 em alguns pontos).
- **Deveria ter sido detectado em:** Testes, na entrega que criou cada rota (requisito de isolamento entre usuários e revisão do controller).
- **Por que os testes não pegaram:** o projeto não tinha nenhum teste; as suítes `unit` e `functional` estavam vazias.
- **Regra preventiva:** toda rota que recebe ID de recurso (no caminho ou no corpo) ou que lista recursos tem teste funcional com dois usuários. O outro usuário tenta a operação e o teste confere o status e que o banco não mudou (na listagem, que nada alheio aparece). Recurso alheio e inexistente respondem 404, nunca 401; ID alheio em campo do corpo responde 400.
- **Aplicar em:** Requisitos, Arquitetura, Revisão, Testes
- **Ocorrências:** 1 (correcao-bugs-api / refatoracao)

### AP-002 — `await` ou `throw` ausente passa pelo lint e pelo typecheck
- **Data:** 2026-12-24
- **Origem:** correcao-bugs-api / refatoracao — automática, não revisada
- **Tipo:** bug
- **Módulos afetados:** `app/controllers/transactions_controller.ts` (`store`, `destroy`), `app/controllers/users_controller.ts` (`update`), `eslint.config.js`
- **Etiquetas:** backend, qualidade
- **Causa raiz:** uma Promise usada como condição é sempre verdadeira, e uma exceção instanciada sem `throw` não faz nada. A checagem parece existir na leitura, mas não tem efeito. A configuração de ESLint usa só a base do `typescript-eslint`, sem regras que dependem de tipos, e não acusa nenhum dos dois casos.
- **Deveria ter sido detectado em:** Desenvolvimento ou Revisão.
- **Por que os testes não pegaram:** não havia testes, e nenhum caminho de recusa era exercitado.
- **Regra preventiva:** na revisão de mudança em `app/`, (1) todo `new ...Exception` é precedido de `throw`; conferir com `grep -rnE "new \w+Exception" app | grep -v "throw new"`; (2) toda chamada a método assíncrono de service tem `await` ou `return`; conferir com `grep -rnE "this\.\w+Service\.\w+\(" app/controllers | grep -vE "await|return"` e examinar cada linha que sobrar; (3) todo caminho de recusa tem um teste que o dispara.
- **Aplicar em:** Desenvolvimento, Revisão
- **Ocorrências:** 1 (correcao-bugs-api / refatoracao)

### AP-003 — Filtro opcional e campo calculado precisam de teste do efeito
- **Data:** 2026-12-24
- **Origem:** correcao-bugs-api / refatoracao — automática, não revisada
- **Tipo:** bug
- **Módulos afetados:** `app/controllers/reports_controller.ts`, `app/validators/report.ts`, `app/utils/jwt.ts`, `app/services/auth_service.ts`
- **Etiquetas:** backend, testes, contrato
- **Causa raiz:** a resposta tinha status e formato válidos com conteúdo errado. O relatório combinava as datas com operador bit a bit e caía sempre no mês atual; a expiração somava segundos a milissegundos; o login usava `findByOrFail`, e email inexistente respondia 404 em vez de credencial inválida.
- **Deveria ter sido detectado em:** Testes.
- **Por que os testes não pegaram:** não havia testes. O frontend não lê `expiresAt`, então o uso também não expunha o erro.
- **Regra preventiva:** (1) cada parâmetro opcional tem teste com um valor cujo resultado difere do padrão; (2) o controller usa o retorno de `request.validateUsing`, sem reler `request.qs()` ou o corpo cru; (3) campo calculado é comparado com o valor esperado e a unidade (ex.: `expiresAt` em ms, coerente com `exp - iat`), não só com a presença; (4) cada entrada inválida prevista (ex.: email inexistente e senha errada) tem teste de status e código de erro.
- **Aplicar em:** Desenvolvimento, Testes
- **Ocorrências:** 1 (correcao-bugs-api / refatoracao)

### AP-004 — Invariante de contrato se confere no código que responde, não no nome da exceção
- **Data:** 2026-12-24
- **Origem:** correcao-bugs-api / refatoracao — automática, não revisada
- **Tipo:** refatoração
- **Módulos afetados:** `app/exceptions/`, requisitos de refatoração (tabela de invariantes)
- **Etiquetas:** requisitos, contrato, refatoracao
- **Causa raiz:** o invariante do cadastro foi aprovado com 409 e um campo que a API não devolve. O status real vem do método de resposta usado no `handle()` (`response.badRequest`, 400), que diverge do `static status = 409` da classe.
- **Deveria ter sido detectado em:** Requisitos.
- **Por que os testes não pegaram:** não havia testes; a divergência só apareceu na caracterização, já com os requisitos aprovados, e virou exceção no manifest.
- **Regra preventiva:** cada status, código e campo citado em invariante é conferido no `handle()` da exceção e no `toResponse()` ou no objeto devolvido pelo controller (ou em uma chamada real) antes da aprovação dos requisitos, com a referência `arquivo:linha`.
- **Aplicar em:** Requisitos, Arquitetura
- **Ocorrências:** 1 (correcao-bugs-api / refatoracao)
