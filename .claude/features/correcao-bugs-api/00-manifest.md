# Manifest — Correção de bugs da API

Slug: correcao-bugs-api
Modo: refatoracao
Execução: automatica
Fase atual: entrega
Status: em_andamento
Incidente atual: nenhum
Incrementos concluídos: 6/6
Incremento em andamento: nenhum
Branch: fix/bugs
Revisão exigida: sim
Evidência exigida: sim
Arquitetura revisada: sim
Criado em: 2026-12-24 02:03
Última atualização: 2026-12-25 01:45

<!--
NÃO altere o nome nem o formato das linhas acima. Os hooks de métricas leem "Fase atual:" literalmente.
Valores válidos de "Fase atual": planejamento, requisitos, arquitetura, desenvolvimento, revisao, documentacao, testes, entrega, manutencao, aprendizado
Valores válidos de "Status": em_andamento, pausada, pr_aberto, entregue
Valores válidos de "Modo": nova_funcionalidade, refatoracao
Valores válidos de "Execução": assistida (aprovação a cada fase) ou automatica (só a aprovação dos requisitos; depois segue sozinha até o PR aberto)
Valores válidos de "Incidente atual": número do incidente aberto na Fase 7 (ex.: 001) ou nenhum
"Incrementos concluídos": quantos incrementos do Plano de incrementos (03-arquitetura.md) já foram registrados no 04-desenvolvimento.md, como número (ex.: 2) ou N/total (ex.: 2/5). Aumentar este número fecha um mini-gate da Fase 4 e dispara a compactação do contexto.
"Incremento em andamento": número do incremento do Plano de incrementos que está sendo implementado (ex.: 3), gravado antes de delegar cada incremento; numa correção, o número do incremento corrigido com o sufixo -correcao (ex.: 3-correcao); nenhum fora da Fase 4. Os hooks de métricas usam este valor para separar a linha do tempo e o tempo (do agente e humano) por incremento.
"Revisão exigida": sim ou não. Com sim, a trava de entrega (push e PR) também exige "Revisão aprovada: sim" no 04b-revisao.md. Só muda para não por decisão do usuário registrada em "Exceções registradas".
"Evidência exigida": sim. Com sim, os hooks conferem os recibos em metricas/evidencias.jsonl: a aprovação de Requisitos no manifest exige mensagem do usuário depois da última versão do 02-requisitos.md, e push e PR exigem recibos atuais do fluxo-testador, do fluxo-revisor (se a revisão for exigida) e da aprovação dos requisitos. Só o usuário desliga, em .claude/fluxo-dev.json ("entrega": {"exigirEvidencia": false}).
"Arquitetura revisada": sim (features criadas a partir da 1.9). Com sim, na execução automática, aprovar a Arquitetura ou avançar a Fase atual para desenvolvimento ou depois exige um recibo do fluxo-revisor no modo arquitetura com sugestão sim, sobre o 03-arquitetura.md atual (fora das seções "Revisão da arquitetura" e "Aprovação"). Nunca remova nem altere esta linha; só o usuário desliga as conferências, em .claude/fluxo-dev.json.
-->

## Fases

| Fase | Status | Aprovado por | Data/hora | Artefato |
|---|---|---|---|---|
| Planejamento | aprovada | ribeiro-dev | 2026-12-24 02:10 | 01-planejamento.md |
| Requisitos | aprovada | ribeiro-dev | 2026-12-24 02:10 | 02-requisitos.md |
| Arquitetura | aprovada | automático | 2026-12-24 02:30 | 03-arquitetura.md |
| Desenvolvimento | aprovada | automático | 2026-12-24 23:36 | 04-desenvolvimento.md |
| Revisão | aprovada | automático | 2026-12-24 23:43 | 04b-revisao.md |
| Documentação | aprovada | automático | 2026-12-24 23:55 | docs/v2/documentacao.md |
| Testes | aprovada | automático | 2026-12-25 01:45 (rodada 4) | 05-testes.md |
| Entrega | em_andamento | | | 06-entrega.md |
| Aprendizado (só refatoração) | aprovada | automático | 2026-12-25 00:20 | .claude/aprendizados.md |

<!-- Status de fase: pendente | em_andamento | aprovada | excecao -->

## Exceções registradas

| Data/hora | Fase | Exceção | Risco assumido | Aprovado por |
|---|---|---|---|---|
| 2026-12-24 22:40 | Desenvolvimento | INV-003 descreve 409 e `isActive`, mas o comportamento real (preservado e caracterizado) é 400 `E_CONFLICT` e register sem `isActive`/`name` vazio | Nenhum: comportamento atual mantido; o frontend não depende do status | ribeiro-dev (opção apresentada, sem objeção) |
| 2026-12-25 01:00 | Desenvolvimento | INV-003 atualizado por decisão do usuário: email repetido passa a responder 409 `E_CONFLICT` (era 400). `ConflictException` e `InternalServerErrorException` passam a responder com o status declarado (409 e 500), e recurso apagado durante a operação (corrida) passa a responder 404 em vez de 400. Palavras do usuário: "corrija tambem, por favor" (corrida, ARQ-006/REV-001/REV-002) e "pode corrigir" (exceções que respondem 400 apesar do status 500/409) | O frontend só trata 401 e `E_INVALID_TOKEN`; 409/500/404 no lugar de 400 não o afetam | ribeiro-dev |

## Decisões automáticas

<!-- Só na execução automática: cada decisão que na assistida seria do usuário, e cada parada obrigatória com o motivo. Paradas obrigatórias: escreva `Parada obrigatória (motivo N)`, N de 1 a 4, como na seção Execução automática do SKILL.md. -->

| Data/hora | Fase | Decisão | Alternativa descartada | Motivo |
|---|---|---|---|---|
| 2026-12-24 02:03 | Planejamento | Retomar a branch `fix/bugs`, já criada a partir da `develop` local a pedido do usuário (0 commits atrás de `origin/develop`) | Criar uma branch nova | A branch foi criada para este trabalho e está atualizada |
| 2026-12-24 02:50 | Desenvolvimento (0b) | Parada obrigatória (motivo 1): a caracterização não roda porque o binding nativo do `better-sqlite3` não está compilado para o Node v26.15.0 (a política allowScripts do npm e o modo automático bloquearam o build), e o INV-003 aprovado diz 409 para email repetido, mas o código responde 400 (`ConflictException.handle` usa `response.badRequest`) e o register não devolve `isActive` | Seguir sem linha de base verde, ou corrigir o invariante sozinho | Mudar um invariante aprovado e rodar install scripts exigem o usuário |
| 2026-12-24 02:30 | Arquitetura | ARQ-001 a ARQ-005 e ARQ-007 corrigidos no 03; ARQ-006 como débito técnico; ARQ-008 como observação | Aceitar os achados importantes como exceção | Execução automática corrige todo importante |
| 2026-12-25 00:20 | Aprendizado | AP-001 a AP-004 gravadas em `.claude/aprendizados.md` sem revisão humana (`nao-revisada`) | Esperar a aprovação do usuário | Execução automática |
| 2026-12-24 02:03 | Planejamento | `package-lock.json` pendente commitado na `fix/bugs` (97787e9), fora da feature | — | Escolha do usuário |

## Incidentes de manutenção

| Incidente | Data | Resumo | Status | Aprendizado |
|---|---|---|---|---|
| | | | | AP-NNN |

## Referências

- Feature de origem (sub-feature ou discovery): não se aplica
