# Teste de autorização
## Gatilho
Operação protegida, IAM, cache ou mudança de escopo.
## Pré-requisitos e fontes de verdade
Controle real, atores A/B, permissões e registros sintéticos, ambiente descartável.
Consultar skill proprietária e versões instaladas; adaptar ao contrato real.
## Procedimento
Executar permitido A; negar anônimo, B, ID forjado, revogado; cobrir leitura/escrita, vínculo, agregação, exportação, cache e download conforme contrato; confirmar ausência de efeitos na negativa; testar persistência real quando aplicável.
## Exemplo conceitual
Exemplo: A consulta registro A; B tenta ID de A; resposta negada e contagem/dados inalterados.
## Antipadrões
Mockar autorização testada, confiar em role do cliente, testar somente botão oculto, usar dados reais.
## Testes e aceite
Registrar matriz de casos, comandos, resultados e lacunas; nenhuma negativa produz efeito; revogação e isolamento comprovados.
## Evidência
Registrar SHA, ambiente, comandos, casos aprovados/falhos e limites. Não declarar execução inexistente nem autorizar produção.

## Regressões adicionais
Verificar resultado de autorização com linha existente e allowed=false/null; negar antes de consultar recurso protegido. Simular resposta em voo de A chegando depois da troca para B e refresh que invalida requisição anterior: sem gravação/visualização antiga e sem apagar voo novo. Testar também revogação no servidor. Distinguir escopo autorizado sem dados de escopo negado.
