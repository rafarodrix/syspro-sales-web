# Consolidação das visões dos relatórios

## Escopo e capacidades

- Curva ABC: dimensão por item ou fornecedor, modos Analítico, Sintético e Comparativo; ABC/XYZ é classificação combinada, com filtro ABC e seleção combinada ABC/XYZ, sem os modos genéricos de detalhe.
- Itens vendidos: Produtos (três modos), Departamentos e Marcas (agregações com comparação).
- Clientes: ranking/analítico/comparativo, Frequência, RFM e Pagamentos por cliente. No analítico, Notas, Produtos consolidados e Produtos por mês são alternativas de visualização da mesma seleção. Só a tabela ativa publica ações, e o período de exportação acompanha o detalhamento.
- Vendedores: ranking/analítico/comparativo e cruzamentos identificados por dimensão.
- Fornecedores: ranking, cruzamentos e comparação nas dimensões em que existe uma base anterior adequada.
- Geográfico: Estados, Cidades (três modos) e Vendedores por UF; pesquisa de notas acompanha o recorte.
- Sazonalidade & Evolução: evolução da própria janela histórica, sem comparação genérica de períodos ou filtros de dia fora de sua dimensão.
- Pagamentos e documentos (rota interna `aba=financeiro` preservada): pagamento, documento fiscal e cruzamento pagamento × documento. Comparações nas duas dimensões simples; não representa contas a pagar/receber.

Não foi removida uma rotina com granularidade ou finalidade própria. A duplicidade de catálogos de navegação foi eliminada; nomes, links e aliases são compartilhados. Componentes comprovadamente sem consumidor foram removidos sem eliminar adaptadores de preferências legadas ainda necessários.

## Saídas e consultas

As ações padrão de tabela/lista/PDF/XLSX/CSV partem da seleção e das colunas da visão ativa. Exportações adicionais com granularidade distinta são rotuladas explicitamente (itens de notas, cadastro de clientes, compras completas, Kardex de todos os grupos). O formato de apresentação de um PDF especializado não é necessariamente idêntico ao PDF da tabela. As consultas autorizadas continuam compartilhadas; Sazonalidade usa apenas o período que exibe e não requisita uma comparação anterior.

## Homologação

Validar alternância de dimensões, filtros, preservação de preferência, saída integral filtrada, isolamento de empresas, mobile, teclado e temas; medir também consultas e conciliar cálculos com dados reais do ERP. Não considerar estes últimos pontos homologados apenas pela revisão de código.
