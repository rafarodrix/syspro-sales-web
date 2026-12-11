# Contratos operacionais de branches

Todos os comandos são somente leitura. A revisão da base e do HEAD é obrigatória antes de usar evidência coletada anteriormente. O resultado de um comando não autoriza merge, exclusão ou deploy.

## Inventário e auditoria

`engineering-core branches:status [config.json]`, `branches:audit [config.json]` e `branches:report [config.json]` leem referências locais. Execute git fetch --prune antes de coletar; use a branch padrão real. Configuração opcional:
```json
{"checkout":".","remote":"origin","baseRef":"refs/remotes/origin/master"}
```
O relatório inclui base, branches, caminhos, contagens, classificação e, no modo report, sobreposições e idade. Caminhos idênticos incluem ausências equivalentes; diferenças não comprovam perda de funcionalidade. Idade não representa atividade de PR.

## Preflight

```json
{"baseRef":"refs/remotes/origin/master","plannedPaths":["apps/api/src/modules/garmin"]}
```
`branches:preflight config.json` indica sobreposição de caminhos residuais. Consulte PRs, tarefas e dependências antes de criar branch; sem sobreposição não significa ausência de duplicação.

## Revisão

`branches:review observations.json` exige head, base, approvedHead e approvedBase (SHA completo), requiredChecks (nomes únicos), checks (name, head, base, conclusion, evidence), dependencyInventoryComplete e dependencies (id, state, integratedCommit, evidence). Aprovação precisa vincular candidato e destino. Evidência deve vir de execução observada; sucesso declarado sem fonte verificável não é qualificação. Não substitui proteção remota.

## Arquivamento

`branches:archive observations.json` aceita configuração de checkout e ref, expectedHead, expectedBase, recoveryRef (refs/tags/archive/...), disposition (integrated, superseded, experimental-discard), reviewEvidence, decisions (path, state, evidence), protectedRefs, openPullRequests, dependentPullRequests e inventoryComplete. Estados de decisão: preserved, superseded, explicitly-discarded. Exige SHA de recuperação idêntico, decisões residuais completas e ausência de PR dependente/ativo. Verifique backup durável e refs remotas novamente antes de excluir. Nunca use o resultado como autorização automática.

## Fluxo de agentes
1. Consultar PRs existentes e roadmap; atualizar refs locais.
2. Executar preflight com caminhos planejados e registrar tarefa, base e sobreposições.
3. Coordenar trabalho concorrente; reaproveitar branch compatível ou justificar isolamento.
4. Validar localmente e registrar SHA e comandos executados.
5. Revisar evidências remotas e dependências, respeitando gates; não tratar CI ausente como aprovado.
6. Após integração, auditar branches remanescentes e arquivar somente com decisão e recuperação verificadas.

## Qualificação observada
Em 2026-12-05, SHA b518a2d71d11197c24c9aad9babe5bd40e10ba5d: Node 22.22.3 no Windows, npm test 108/108, skills:check e skills:report sem erros. Relatório LifeOS na base 4497ba45d79f771d40a202ad7706ee4cc4505dbd: 13 branches secundárias, 13 pares sobrepostos, 2 em revisão de atividade. Nenhuma exclusão autorizada. Evidências não se transferem automaticamente para commits posteriores.
