# Aprendizado contínuo supervisionado
## Gatilhos
Correção do usuário, regressão, erro repetido, investigação com solução reutilizável, nova técnica com evidência ou instrução que induziu ação errada. Não criar registro para cada tarefa bem-sucedida. Não guardar conversas completas, dados pessoais, credenciais, payloads de clientes ou raciocínio privado.
## Ciclo
1. Capturar fato observável: tarefa, SHA, sintoma, resultado esperado, evidência redigida e contexto técnico.
2. Classificar causa: domínio/contrato, código, teste, tooling, documentação, roteamento, skill ou conhecimento desatualizado. Corrigir a fonte responsável antes de aumentar instruções.
3. Generalizar somente quando a regra se aplicar a outros casos. Exemplo específico permanece no projeto. Regra transversal é proposta ao Core, nunca editada na cópia gerenciada.
4. Reproduzir o defeito em fixture sintética. Para disciplina, incluir pressão realista (prazo, trabalho já feito, sugestão de ignorar gate) sem conceder autorização indevida.
5. Propor alteração mínima com justificativa, teste e alternativas. Comparar versões ou com/sem skill, registrar regressões, custo e referências efetivamente lidas.
6. Revisar e aprovar por PR; regras de segurança e autoridade não podem ser enfraquecidas por aprendizado automático. Não permitir que a mesma execução aprove sua própria alteração sensível. Manter revisão anterior disponível para recuperação.
7. Distribuir somente revisão integrada e validada; verificar consumidores individualmente. Se não houver melhoria, encerrar experimento sem mudança.
## Estados e retenção
capturado -> triado -> experimento -> revisão -> aceito/rejeitado -> distribuído. Uma proposta pode virar correção de código ou teste, não necessariamente skill. Registrar na fonte de decisão do projeto, sem criar diário redundante. Revisar aprendizados vencidos quando tecnologia, modelo, contrato ou risco mudar.
## Aceite
Evidência independente do relato do agente; nenhuma regressão de segurança/paridade; teste repetível; responsável e revisão; nenhum efeito real sem autorização.

## Encaminhamento entre consumidores
Ao fechar incidente de deploy, integração, segurança ou regressão, revisar se existe aprendizado transversal. Registrar evidência sanitizada vinculada ao SHA, separar fato observado de hipótese e indicar regra/teste proprietário. Se transversal, abrir ou atualizar proposta no Core com critério de aceite, sem editar cópias gerenciadas. Identificar consumidores aplicáveis, diferenças de stack e riscos; distribuir somente revisão aprovada e validada por PR/lock. Verificar paridade e adoção por consumidor. Não declarar aprendizado distribuído apenas porque foi documentado localmente. Uma autorização excepcional em um projeto não se torna política global.

## Gate transversal
Para mudança relevante, identificar os perfis impactados (UI, PWA, frontend, backend, banco, segurança, infra, integração, governança e distribuição) e produzir evidências da mesma revisão. Usar o comando release do toolkit com quality; seleção de perfis deve ser revisada e não pode excluir controles aplicáveis. Ausente, skipped ou revisão divergente bloqueiam o gate. Aprendizado só é distribuído após aprovação independente, testes e paridade nos consumidores. Não gerar observações fictícias nem tratar aceite de completude como prova independente.
