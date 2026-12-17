# Custos — contrato específico do domínio Syspro
Decisão de domínio de 17/12/2026. Não é norma universal de Engenharia, fiscal ou contábil; não altera os arquivos gerenciados do Engineering Core.

> No Syspro, o custo de aquisição representa o valor da mercadoria junto ao fornecedor. O custo de reposição representa o custo efetivo da mercadoria para a empresa, incorporando os impostos e demais despesas que compõem esse custo.
>
> Os cálculos gerenciais de estoque, margem, rentabilidade, CMV e formação de preços devem priorizar o custo de reposição informado pelo Syspro.
>
> O custo de aquisição deve ser utilizado principalmente para análise de compras, comparação de fornecedores e acompanhamento da evolução dos preços pagos.
>
> Nunca substituir silenciosamente um custo pelo outro, nem adicionar novamente impostos e despesas já incorporados ao custo de reposição.

## Contratos locais
- Fonte: campos `produto_vlr_custo_aquisicao` e `produto_vlr_custo_reposicao` da venda. Valores positivos observados são tratados separadamente. Não representam nota de compra, cotação atual nem custo contábil. Compras/Margens preservam a média ponderada histórica por produto, e vendas/fornecedores preservam sua conversão por unidade quando aplicável. Validação independente de unidade/embalagem e custo histórico permanece obrigatória.
- Capital em estoque: saldo não negativo × custo médio de reposição. Saldo ausente ou custo inválido: indisponível. Saldo negativo continua indicado no relatório, mas não reduz o capital positivo de outros produtos. Aquisição × saldo é referência complementar explicitamente nomeada, não capital gerencial.
- Sugestão: quantidade projetada × reposição média; valor estimado da reposição, não orçamento de fornecedor. Zero quando não há sugestão. Cobertura por produto quando falta custo.
- CMV estimado de Compras: reposição média × quantidade líquida real após EDV. O lucro e margem agregados usam receita líquida dos **mesmos produtos** com estimativa de CMV válida; não considerar produtos apenas com aquisição como lucro integral. Percentual só quando a receita coberta é positiva. A cobertura da demanda de produtos com estimativa não garante cobertura integral de linhas nem precisão contábil.
- Fornecedores: aquisição observada separadamente; CMV de reposição convertido válido e lucro/margem compartilham a mesma base de receita. Não exibir zero como se custo inexistente fosse custo gratuito.
- Formação de preços: custo de reposição do Syspro; despesas adicionais da simulação são exclusivamente despesas incidentes sobre a venda não incluídas no custo. Não é comando de atualização de preços.
- Visão 360, Produto 360 e sinais operacionais: capital, evidências e exportação de estoques na base de reposição; não somar impactos de natureza distinta. O GMROI gerencial só pode ser ativado após validar série histórica de estoque médio e lucro na mesma base.

## Evidência e aceite
Casos obrigatórios: aquisição 10, reposição 15, saldo 40 = capital 600 (referência 400); venda 200, CMV 150 = lucro 50, margem 25%; venda adicional sem reposição não altera lucro/margem da base coberta. Ausência de reposição não usa aquisição. Saldo negativo não representa capital negativo. Testar ausência, devoluções, unidade, alteração de filtro, CSV e snapshots 360; distinguir estimativa histórica de custo atual. Validar contra ERP autorizado com recorte idêntico, sem exposição de dados reais.

Alteração local ao Reports, sem schema ou dependências novos. Vitest, typecheck, build, Playwright, conferência de unidades e reconciliação real com ERP pendentes neste ambiente.

Verificação realizada: 16 asserções isoladas em Node 24.24.0 nos módulos efetivamente alterados de custos, decisão de compra, oportunidades e CSV, com resolução local temporária de imports. Aprovadas. Não equivale à suíte Vitest ou build Node 26 do projeto; nenhum acesso a dados de produção.
