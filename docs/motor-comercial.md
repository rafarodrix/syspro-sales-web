# Motor de inteligência comercial — fase 1

## Limites
O transporte, concorrência, autenticação e cache de consultas pertencem ao motor de integração. O núcleo comercial opera sobre dados já autorizados, limitados a uma empresa e a um período. Não consulta HTTP, não armazena credenciais e não atribui devolução a clientes ou vendedores sem vínculo original.

## Metodologias preservadas
- Compras/Margens: valor líquido informado pelo Syspro, com fallback comercial; custo de reposição médio ponderado pelas quantidades com custo positivo. Custo de aquisição não substitui reposição.
- Vendas: existem também valor comercial do item e margem por item com conversão de embalagem/unidade em metricas-negocio.ts e unidades.ts. Não substituir automaticamente por média ponderada de compras.
- EDV: período, produto por ID, grupo configurado, saldo líquido de quantidade e valor por documento/grupo; EDC não é devolução de venda.
- Compatibilidade legada: deduplicação da primeira ocorrência do documento por produto após agrupamento por grupo normalizado. Colisões de documentos em grupos distintos, documentos sem referência e estornos fora do período precisam de validação de negócio antes de alterar a regra.
- Produto com somente EDV permanece na base. Quantidade líquida pode ser negativa; demanda de compras é limitada a zero.
- ABC de compras continua baseada em demanda; não substituir ABC de faturamento ou de lucro.

## Fases
1. Extrair regras puras em comercial-core.ts e migrar compras sem alterar contrato externo.
2. Validar regressão com fixtures e comparações por produto e consolidados.
3. Criar perfil de margens sem reconstrução de saldo, após auditar campos consumidos e comprovar equivalência.
4. Confirmar contrato upstream de EDV e referência da venda original. Não assumir filtros disponíveis, não subtrair devoluções já contabilizadas nem atribuir vínculos inexistentes.
5. Introduzir indicadores líquidos em vendas e dashboard de forma explícita, distinguindo fonte incompleta de zero real.
6. Medir HTTP, bytes, processamento e memória antes/depois; remover duplicações somente após homologação.

Não há mudança de rota do SysproServer nesta fase. Testes e benchmark precisam ser executados antes da incorporação à main.

## Contrato de não regressão de Compras
Preservar integralmente janelas de Kardex, histórico de 30 dias, saldo até hoje, ordem de movimentos, critérios de ruptura, cobertura, curva, marcas, filtros e exportações. A fase de rentabilidade usa comercial-produtos.ts sem reconstruir estoque; comercial-dados-service.ts mantém a aquisição anterior. Não reduzir histórico ou filtrar EDVs no servidor sem comprovar a equivalência e a disponibilidade de marcas. Testes de paridade por grupo de estoque são gates obrigatórios, ainda não executados.

## Nomenclatura comercial
EDV é o código interno de devolução de venda. Interfaces, indicadores e exportações devem usar 'Devoluções de venda'. Estornos EDV reduzem a devolução efetiva; EDC permanece devolução de compra. Preservar identificadores e contratos de API existentes. Não descontar devoluções nos relatórios de vendas antes de confirmar que a fonte não as contempla.

## Fonte de devoluções e homologação
A skill syspro-api-exporta documenta EVP/EVD como vendas, ENP como emissão fiscal já contabilizada, EDV como devolução de venda e EDC como devolução de compra. Registra uma observação na Mundial: produto/venda retorna EVP e EDV está no Kardex. Isso não comprova a semântica de todas as instalações. O contrato conhecido de produto/kardex aceita código auxiliar; não há evidência de filtro EDV upstream. devolucoes-service.ts usa Kardex autorizado e filtra EDV localmente, por janelas inclusivas de até 31 dias, preservando estornos entre janelas. Cache de 20 s, 12 entradas, 50 mil registros; invalidação central. Compras permanece no fluxo anterior. Não conectar os totais ao faturamento de vendas até homologar exclusão de EDV/ENP, sinal dos valores, relação de notas e equivalência do universo de estoque. Uma janela com erro invalida o resultado inteiro, não significa zero devoluções. Não atribuir devoluções a vendedor/cliente sem vínculo confirmado.

## Regra local de custos Syspro (17/12/2026)
Ver [contrato de custos](custos-syspro.md). O motor comercial mantém campos distintos e a metodologia ponderada de Compras/Margens; a consolidação de Compras usa apenas a receita dos produtos com estimativa de CMV de reposição. Fornecedores usa CMV convertido válido na mesma base do lucro; custos de aquisição são referências do fornecedor observadas nas vendas. Não há substituição, recomposição fiscal nem mudança na regra de unidade de Compras.
