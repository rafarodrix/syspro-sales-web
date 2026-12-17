# Central de oportunidades

Evolução da Central de Atenção existente. Usa snapshots autorizados da Visão 360, sem consultas adicionais. A rotina de Compras não é alterada; utiliza situacaoEstoque como fonte de classificação.

- Ruptura e cobertura crítica: risco operacional, não estimativa de vendas perdidas.
- Excesso: valor integral de reposição conhecido dos itens acima de 2x o alvo, não valor recuperável nem apenas excedente.
- Saldo sem demanda líquida: somente produtos presentes no recorte; não equivale a inventário completo nem ausência de vendas por 90 dias.
- Vencidos: títulos retornados na janela, não saldo integral nem projeção de caixa.
- Não somar impactos de naturezas diferentes. Não atribuir devoluções a vendedores/clientes sem vínculo confiável.
- Estados de acompanhamento persistentes, responsáveis e auditoria exigem autorização por empresa e modelo próprio; ainda não implementados.
- Próxima fase: validar dados reais, criar evidências por produto, carteira de recuperação e acompanhar ações. Homologação de Compras e Margens do PR19 continua obrigatória.

## Lote de evidências e acompanhamento
Até dez evidências por sinal; total explícito. Recuperação de clientes usa frequência existente, períodos disjuntos comparáveis, pelo menos dois dias anteriores de compra, recência relativa >= 1,5 e receita anterior positiva. Identidade aproximada por nome, não atribuir vendedor. Acompanhamento manual de sinais agregados por empresa, código estável e recorte atual/comparativo exato; sem atribuição de responsável ou prazo ainda. Estado e observação com versão otimista e evento atômico. A API exige acesso ao Dashboard, empresa ativa autorizada e permissão do domínio. Não representa certificação automática de resolução. Um novo recorte começa sem acompanhamento; alterações de data/comparativo não reaproveitam estados antigos. Histórico persistido mas ainda sem interface de leitura. Migration aditiva; validar isolamento, concorrência e regressão antes do merge.

## Produto 360 e gates de homologação
Estoque sob demanda via API de compras existente, com autorização própria. Associação por produto interno e unidade dentro da empresa. Não representa saldo histórico no fim do recorte. GMROI permanece indisponível até validar estoque médio diário valorizado por custo histórico, cobertura integral dos depósitos e CMV na mesma base de reposição (indicador gerencial Syspro, não GMROI contábil). Transferência requer cadastro de equivalência homologada e autorização nas duas empresas. Financeiro por cliente exige identificador comum confirmado; nomes não bastam. Antes do merge: gerar Prisma, aplicar migrations em SQLite descartável, typecheck, lint, testes unitários e E2E, validar acesso cruzado e concorrência. Preservar critérios operacionais de Compras; conciliar o capital pela reposição conforme contrato local.
