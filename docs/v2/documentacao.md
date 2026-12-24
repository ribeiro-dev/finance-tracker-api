# Finance Tracker API — Documentação (v2, após a correção de bugs)

## Visão Geral
A Finance Tracker API é o sistema de apoio ao aplicativo web de finanças pessoais. Ela guarda os usuários, as categorias de gastos e as transações (entradas e saídas de dinheiro) e calcula um resumo financeiro por período. O aplicativo web (repositório `frontend`) é o único consumidor conhecido.

Esta versão descreve o sistema **depois da feature de correção de bugs**: cada usuário só consegue ver e alterar os próprios dados, e os erros de comportamento identificados na v1 foram corrigidos. O que ficou em aberto está em "Pontos de Atenção".

## Funcionalidades Principais
- Cadastro de usuário por email e senha, ou entrada com a conta Google (o usuário é criado no primeiro acesso).
- Login com email e senha. O acesso vale por 1 hora.
- Categorias: listar, criar, editar e apagar as próprias categorias. Todo novo usuário recebe 4 categorias padrão: Contas, Lazer, Presente e Transporte.
- Transações: listar por período (padrão: mês atual), criar, editar e apagar.
- Resumo financeiro: total de entradas, total de saídas e saldo de um período (padrão: mês atual).
- Conta própria: consultar, editar (nome e situação ativo/inativo) e apagar. Não é possível ver nem alterar contas de outras pessoas, e contas novas só são criadas pelo cadastro ou pelo Google. O aplicativo web não usa essa parte.

## Fluxos de Negócio
1. **Cadastro:** o usuário informa email, senha e, se quiser, nome. O sistema recusa email repetido, cria a conta com as 4 categorias padrão (tudo ou nada) e já devolve o acesso.
2. **Login:** o usuário informa email e senha e recebe um acesso válido por 1 hora. Não há renovação: depois disso, precisa entrar de novo. Email não cadastrado e senha errada recebem a mesma resposta.
3. **Login com Google:** o aplicativo envia o código recebido do Google; o sistema confirma com o Google e entra. Se o email não existe, cria a conta como no cadastro.
4. **Lançar uma transação:** o usuário escolhe uma das suas categorias, tipo (entrada ou saída), valor e data.
5. **Consultar o período:** lista de transações e resumo (entradas, saídas, saldo) de um intervalo de datas. Com datas, o resumo calcula o período pedido; sem datas, usa o mês atual. Datas aceitas: `AAAA-MM-DD` ou `DD-MM-AAAA`.

Todas as rotas, exceto cadastro e login, exigem o acesso do usuário logado.

**Proteção entre usuários:** tentar editar ou apagar uma categoria, transação ou conta de outra pessoa responde "não encontrado", como se o item não existisse, e nada é alterado. Lançar uma transação (ou mover uma existente) para a categoria de outra pessoa é recusado como categoria inválida.

## Integrações e Dependências
| Integração | Uso |
|---|---|
| Aplicativo web (`frontend`) | Consome a API por HTTP (axios), enviando o acesso em cada pedido; ao receber erro 401 ou de acesso inválido, leva o usuário para a tela de login |
| Google (OAuth) | Confirma a identidade no login com Google |
| Banco de dados | SQLite em desenvolvimento (arquivo local) e nos testes automatizados (arquivo separado, para não tocar os dados de desenvolvimento); Postgres hospedado no Supabase em produção |

Tecnologia: AdonisJS 6, TypeScript, Lucid (banco), VineJS (validação), JWT próprio para o acesso.

## Dados Gerenciados
- **Usuário:** nome, email, senha (guardada com hash), situação ativo/inativo.
- **Categoria:** nome; pertence a um usuário. Apagar o usuário apaga suas categorias.
- **Transação:** valor, tipo (entrada/saída), data, descrição, categoria e usuário. Apagar a categoria ou o usuário apaga as transações.

Dados pessoais: email e nome do usuário, além do histórico financeiro.

## Pontos de Atenção
Limitações que continuam depois da correção (fora do escopo desta feature):

- O filtro por período compara datas com horário; transações do último dia podem ficar de fora se o horário não for meia-noite. Isso agora vale também para o resumo com datas informadas.
- A resposta de login para email não cadastrado é mais rápida que a de senha errada, o que ainda permite descobrir emails pelo tempo de resposta. O cadastro também informa quando um email já existe.
- Em situações raras (item apagado no meio da operação, ou conta já apagada tentando se apagar de novo), a resposta é um erro genérico em vez de "não encontrado".
- Dados inválidos na edição de usuário e na criação de categoria respondem erro interno em vez de erro de validação.
- A tratativa de email duplicado ao editar usuário usa um código de erro só do SQLite (hoje a edição não altera o email).
- Erros inesperados são registrados no console, sem controle de nível.
- O pacote `@adonisjs/auth` está instalado mas não é usado.
- Mensagens de erro misturam português e inglês.
- Testes automatizados: 59 testes funcionais em `tests/functional` (Japa, `node ace test`): 34 de caracterização dos comportamentos preservados e 25 das correções (ALT-01 a ALT-11). Não há medição de cobertura configurada no projeto.

## Histórico de Versões
| Versão | Data | Resumo |
|---|---|---|
| v1 | 2026-12-24 | Estado atual (as-is), antes da correção de bugs: mapeamento das funcionalidades e dos problemas conhecidos |
| v2 | 2026-12-24 | Correção de bugs: acesso restrito aos próprios dados, resumo respeita o período pedido, ajustes no login e na validade do acesso, remoção da criação de usuário por `/users`, README alinhado e primeiros testes |
