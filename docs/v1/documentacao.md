# Finance Tracker API — Documentação (v1, estado atual antes da correção de bugs)

## Visão Geral
A Finance Tracker API é o sistema de apoio ao aplicativo web de finanças pessoais. Ela guarda os usuários, as categorias de gastos e as transações (entradas e saídas de dinheiro) e calcula um resumo financeiro por período. O aplicativo web (repositório `frontend`) é o único consumidor conhecido.

Esta versão descreve o sistema **como está antes da feature de correção de bugs**. Inclui os problemas já identificados, listados em "Pontos de Atenção".

## Funcionalidades Principais
- Cadastro de usuário por email e senha, ou entrada com a conta Google (o usuário é criado no primeiro acesso).
- Login com email e senha. O acesso vale por 1 hora.
- Categorias: listar, criar, editar e apagar as próprias categorias. Todo novo usuário recebe 4 categorias padrão: Contas, Lazer, Presente e Transporte.
- Transações: listar por período (padrão: mês atual), criar, editar e apagar.
- Resumo financeiro: total de entradas, total de saídas e saldo de um período (padrão: mês atual).
- Gestão de usuários: listar, editar (nome e situação ativo/inativo) e apagar contas. O aplicativo web não usa essa parte.

## Fluxos de Negócio
1. **Cadastro:** o usuário informa email, senha e, se quiser, nome. O sistema recusa email repetido, cria a conta com as 4 categorias padrão (tudo ou nada) e já devolve o acesso.
2. **Login:** o usuário informa email e senha e recebe um acesso válido por 1 hora. Não há renovação: depois disso, precisa entrar de novo.
3. **Login com Google:** o aplicativo envia o código recebido do Google; o sistema confirma com o Google e entra. Se o email não existe, cria a conta como no cadastro.
4. **Lançar uma transação:** o usuário escolhe uma das suas categorias, tipo (entrada ou saída), valor e data.
5. **Consultar o período:** lista de transações e resumo (entradas, saídas, saldo) de um intervalo de datas. Sem datas, usa o mês atual. Datas aceitas: `AAAA-MM-DD` ou `DD-MM-AAAA`.

Todas as rotas, exceto cadastro e login, exigem o acesso do usuário logado.

## Integrações e Dependências
| Integração | Uso |
|---|---|
| Aplicativo web (`frontend`) | Consome a API por HTTP (axios), enviando o acesso em cada pedido; ao receber erro 401 ou de acesso inválido, leva o usuário para a tela de login |
| Google (OAuth) | Confirma a identidade no login com Google |
| Banco de dados | SQLite em desenvolvimento (arquivo local); Postgres hospedado no Supabase em produção |

Tecnologia: AdonisJS 6, TypeScript, Lucid (banco), VineJS (validação), JWT próprio para o acesso.

## Dados Gerenciados
- **Usuário:** nome, email, senha (guardada com hash), situação ativo/inativo.
- **Categoria:** nome; pertence a um usuário. Apagar o usuário apaga suas categorias.
- **Transação:** valor, tipo (entrada/saída), data, descrição, categoria e usuário. Apagar a categoria ou o usuário apaga as transações.

Dados pessoais: email e nome do usuário, além do histórico financeiro.

## Pontos de Atenção
Problemas observados no código atual (a feature `correcao-bugs-api` os trata):

**Segurança (um usuário logado afeta dados de outro)**
1. Apagar transação: a verificação de dono não tem efeito (a exceção é criada mas não é lançada). Qualquer usuário logado apaga a transação de qualquer outro.
2. Criar transação: a verificação de dono da categoria não espera o resultado e sempre passa. É possível lançar uma transação em categoria alheia.
3. Rotas de usuários: qualquer usuário logado lista (com categorias), edita e apaga contas de terceiros.

**Comportamento incorreto**
4. Resumo financeiro: o teste de datas está escrito de forma errada, então o período informado é ignorado e o resumo é sempre do mês atual.
5. Criar usuário em `POST /users`: a senha recebe hash duas vezes e a conta criada não consegue entrar.
6. Editar usuário: a busca do usuário não é aguardada, então o "usuário não encontrado" nunca é detectado.
7. Login com email inexistente responde "não encontrado" (404), diferente de senha errada; revela quais emails existem.
8. O campo `expiresAt` do acesso soma 3600 ao horário em milissegundos, ou seja, informa só 3,6 segundos à frente. O acesso em si expira certo, em 1 hora. O aplicativo web não lê esse campo.
9. Recusa por dono em categorias e em transações responde 400; em apagar transação, o erro de dono nem ocorre (item 1).

**Outros**
- A tratativa de email duplicado ao editar usuário usa um código de erro só do SQLite e não funciona no Postgres.
- O filtro por período compara datas com horário; transações do último dia podem ficar de fora se o horário não for meia-noite.
- O README cita gráficos, Recharts e a rota `/reports/categories`, que não existem.
- Não há testes automatizados (a pasta `tests/` só tem a configuração).
- Erros inesperados são registrados com `console.log`, sem controle de nível.
- O pacote `@adonisjs/auth` está instalado mas não é usado.
- Mensagens de erro misturam português e inglês.

## Histórico de Versões
| Versão | Data | Resumo |
|---|---|---|
| v1 | 2026-12-24 | Estado atual (as-is), antes da correção de bugs: mapeamento das funcionalidades e dos problemas conhecidos |
