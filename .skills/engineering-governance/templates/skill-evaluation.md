# Avaliação comparativa
## Preparação
Definir tarefa, fixtures sintéticas, critérios observáveis, gatilho positivo, indevido e ambíguo. Fixar revisão, modelo, versão, ferramentas, ambiente, orçamento e fixtureHash.
## Execução
Comparar variante sem skill e com skill, evitando contaminação da baseline. Registrar skills e referências efetivamente lidas, resultado, regressão, chamadas, bytes, tokens/custo/duração se observados. Repetir quando variável; preservar mesmas condições.
## Aceite
Todos os critérios com skill satisfeitos, nenhuma regressão ou skill proibida, evidência real por par. Sem runtime ou par comparável: pendente. Sandbox sem segredos, clientes, efeitos externos ou produção. Não usar dados inventados para aprovar.

## Campanha de evolução
Separar descoberta automática de ativação explícita; medir falsos positivos e negativos por tarefa. Incluir variantes de pressão e casos inéditos não usados para ajustar a descrição. Quando a referência é obrigatória, registrar caminhos lidos em loadedReferences e exigir expectedReferences no cenário; uma declaração do agente sem trace ou artefato não comprova leitura. Usar minRepeats conforme variabilidade e risco. Comparação entre versões exige fixar o código/fixture e identificar separadamente a revisão das instruções; o comparador v1 atual mede com/sem e não comprova por si só comparação antiga/nova. Não relaxar critérios para obter aprovação.
