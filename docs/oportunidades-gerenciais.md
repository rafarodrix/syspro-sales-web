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

## Central dedicada — OPORT01–10

A rota `/oportunidades` reutiliza o catálogo de navegação do AppShell (desktop, menu mobile, busca de comandos), o contexto autenticado e a orquestração da Visão 360. A carteira é responsabilidade exclusiva desta rota; o Dashboard permanece executivo e não repete sinais, cartões ou link de destaque. O menu preserva empresa, período e comparação aplicados. A central usa o ReportTable e seu painel de visualização com ID estável, lista/tabela, pesquisa global no conjunto autorizado, filtros por domínio, prioridade, situação e origem, detalhe em `DetailDialog` central no desktop e adaptativo no celular e exportação CSV/XLSX/PDF/ impressão através do menu oficial. Os indicadores de carteira distinguem sinais observados de ações registradas; não somam impactos incompatíveis.

A API conserva a identidade composta empresa + sinal + recorte, o controle de versão e o histórico existentes. A consulta opt-in `incluirAnteriores` inclui ações não resolvidas de outros recortes da mesma empresa, mediante as mesmas permissões individuais de domínio. O recorte original fica sempre visível. Uma nova ocorrência não mescla automaticamente uma ação antiga; registros de outro recorte sem evidência histórica persistida não exibem a evidência de uma ocorrência atual. Ações resolvidas de outros recortes saem da carteira aberta; o histórico persiste. Sem migration, nova biblioteca ou gravação automática. A consolidação multiempresa não permite edição cruzada de carteiras; selecionar uma empresa habilita acompanhamento. A evolução da leitura consolidada está descrita abaixo. Não modificar autorização de perfis nesta rodada.

Os domínios da Visão 360 usam o QueryClient autenticado, com chave por empresa, período, domínio e alvo de cobertura; navegação entre as duas rotas pode reaproveitar resultados, e retry invalida somente a chave do domínio. Enquanto houver resultados pendentes, indisponíveis ou acompanhamento não confirmado, a central explicita parcialidade e bloqueia a exportação que poderia aparentar integralidade.

Testes unitários preparados para identidade, pesquisa, recorte, autorização e chaves de consulta; E2E de navegação e reflow preparado. A validação ainda não foi executada. Permanecem necessários: integração SQLite real e autorização negativa em navegador, download PDF/XLSX/CSV, foco/touch, temas, reconciliação Syspro e homologação dos domínios com dados reais. Ações antigas não são automaticamente promovidas, unificadas ou reabertas; uma identidade contínua de ocorrência exigirá contrato de recorrência separado e migração revisada.

## Refinamento operacional da carteira
Filtros por prazo e identidade do responsável, atalho para atrasos e sinalização de ocorrências anteriores sem mesclar recortes ou evidências. Ações resolvidas e sinais sem registro não são prazos vencidos. Refresh conserva o contexto individual e reconsulta acompanhamentos; edição fica indisponível durante confirmação do recorte e dos sinais. Exportação permanece indisponível durante confirmação parcial. Modo multiempresa consulta em lote apenas ações persistidas abertas de empresas autorizadas, exigindo autorização integral da lista solicitada (até 200 IDs solicitados por operação). Sinais comerciais agregados permanecem sem vínculo a ações individuais, e a coluna obrigatória Empresa identifica o registro de origem. Editar exige navegar até a empresa individual. Nomes de responsáveis respeitam o vínculo com cada empresa; não há alteração de permissões, consultas adicionais ao ERP ou migração nesta rodada. A homologação de autorização e persistência permanece pendente.

## Refinamentos FINAL
Natureza observada (risco, oportunidade, mudança e informativo) tem filtro e coluna opcional com identidade estável. Registros sem evidência atual continuam com natureza indisponível. Coluna opcional de cobertura registra quantas evidências estão disponíveis em relação ao universo informado pelo gerador, sem inventar histórico ou exportar as demais referências. A mesma carteira filtrada serve tabela, lista e exportação conforme preferências existentes. Não há mudança de permissões ou migration. Teste de regressão preparado; validação visual e operacional ainda pendente.


## Faixa de decisão e carteira (PERF04 / Oportunidades)

A faixa compacta mostra apenas sinais atuais, sinais de prioridade alta, acompanhamentos abertos e prazos vencidos. Contagem pela identidade deduplicada da carteira; busca e filtros locais não alteram os indicadores globais. Sinais e ações podem coexistir (não somáveis). Acompanhamentos não confirmados são indisponíveis, não zero. Sem sinal não significa resolvido; prioridade alta conta os sinais do recorte mesmo quando a ação vinculada já foi resolvida.

Atalhos Todas, Alta prioridade, Em aberto e Vencidas aplicam recortes explícitos da carteira (substituem os filtros locais); filtros específicos permanecem acessíveis pelo painel Filtros da carteira. Detalhes mantêm diálogo central, origem e recorte, e exportação continua baseada nas linhas filtradas. Nenhum impacto financeiro de natureza distinta é somado.
