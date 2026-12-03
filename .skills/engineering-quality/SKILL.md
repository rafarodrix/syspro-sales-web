---
name: engineering-quality
description: Use para testes, revisão, segurança, contratos, UI, confiabilidade e evidência de entrega; não autoriza deploy ou testes ativos em produção.
---
# Qualidade
Reproduza falhas; teste comportamento, limites, negativos e regressão. Use fixtures sintéticas e ambiente isolado. Execute validadores proporcionais localmente antes de CI completo; agrupe mudanças em draft e preserve proteções. Diferencie código escrito, teste executado, homologação e deploy. Não confundir falha de billing ou teste não executado com sucesso. Revise consumidores, duplicações e referências antes de concluir. Não enviar segredos a ferramentas externas.
Selecione somente a referência pertinente: [evidência](references/evidence.md), [segurança](references/security.md), [UX](references/ui.md), [operação](references/operations.md). Para implementação consulte [página](templates/page.md), [formulário](templates/form.md), [tabela](templates/data-table.md), [API](templates/api-contract.md), [worker](templates/integration-worker.md), [autorização](templates/authorization-test.md). Aplicar contratos e componentes locais; não copiar stack.
