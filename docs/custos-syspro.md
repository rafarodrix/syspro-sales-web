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

## Revisão da fórmula de vendas (18/12/2026)
- Na rota de vendas, ambos os campos são custos **unitários**: custo total de aquisição da linha = `produto_vlr_custo_aquisicao × produto_qtde`; custo total de reposição da linha = `produto_vlr_custo_reposicao × produto_qtde`.
- Uma função central única calcula as duas bases, sem fallback cruzado e sem aplicar outro percentual de impostos ao custo recebido.
- Não descartar custos válidos apenas por serem maiores que três vezes o preço; prejuízo é um resultado possível. As heurísticas antigas de unidade permanecem isoladas para revisão de contrato, não entram na margem gerencial compartilhada.
- A fórmula direta vale para linhas cujos custos unitários seguem a mesma unidade de `produto_qtde`. Embalagens e situações divergentes exigem fator confirmado pela API do Syspro, jamais inferência por preço; esta entrega não resolve a semântica de unidade dessas exceções.
- As médias históricas de Compras continuam separadas do custo por linha de Vendas; devoluções EDV permanecem segundo a metodologia própria de Compras. Evitar chamar média histórica de custo efetivo da nota.
- Conciliação Mundial (01/12 a 17/12/2026), evidência externa: 8.872 linhas, reposição calculada R$ 583.810,02 contra R$ 583.859,64 do relatório (0,0085%); diferença de documento nº 639807 em investigação separada na API, fora deste PR.
- Testes unitários focados adicionados, execução consolidada lint/typecheck/test/build e homologação real ainda pendentes.

## Auditoria de consumidores e oportunidades (18/12/2026)
- **Vendas, Dashboard e Visão 360**: utilizam `calcularMargemItem` e acumuladores de `vendas.ts` para receita coberta, CMV de reposição, lucro e margem; preservar mesma base da receita e custo.
- **Fornecedores**: tanto a carteira quanto o detalhamento por produto utilizam o mesmo cálculo de aquisição de `custoTotalLinhaSyspro`. Adicionada diferença pareada de reposição menos aquisição na carteira e no resumo (somente linhas que têm os dois custos, com contagem explícita). Não comparar totais com bases incompletas como se fossem homogêneos.
- **Compras, Estoque, Margens e Oportunidades**: usam médias históricas ponderadas por quantidade e estoque do Kardex. Não equivalem ao CMV observado por linha; EDV reduz a quantidade líquida. Diferenciar estimativa e valor efetivamente registrado.
- **Curva ABC, rankings, comparativos e exportações**: verificar paridade com os agregadores de `vendas.ts` e `analise-fornecedores.ts`; base de receita coberta deve permanecer explícita.
- Indicadores candidatos, sem inclusão indiscriminada no Dashboard: (1) cobertura de receita com custo de reposição conhecido (já existente), (2) diferença pareada reposição/aquisição por fornecedor (incluído), (3) participação de vendas com margem negativa e seu impacto financeiro, (4) margem por departamento/vendedor após validação da base, (5) sensibilidade do resultado a custos ausentes, sem projetar margem como fato, (6) taxa de devolução e lucro antes/depois EDV, já parcialmente existentes.
- Antes do merge: revisão de regras de unidade especial (fator explícito), testes legados de unidades, validação de valores de devolução/quantidades negativas, comparativos, exportação CSV/XLSX/PDF e reconciliação com Syspro.

## Auditoria de duplicidade por relatório (PR #41)
**Resultado:** não havia fórmula central aplicada a todos os consumidores. Inventário das rotinas de domínio em `src/lib` e das principais visões:
| Visão | Fonte efetiva | Situação |
| --- | --- | --- |
| Vendas (notas, produtos, vendedores, departamentos, descontos e evolução) | `vendas.ts` → `calcularMargemItem` → `custoTotalLinhaSyspro(reposicao)` | Compartilhada na branch |
| Dashboard, ABC, Sazonalidade e Visão 360 | Agregadores de `vendas.ts` | Compartilhada; Sazonalidade ainda invoca resolvedor legado de unidade, cujo fator não altera o total calculado |
| Fornecedores (carteira, detalhe e ABC) | `analise-fornecedores.ts` → função central para aquisição e `calcularMargemItem` para reposição | Compartilhada na branch |
| Compras (média, estoque, CMV estimado, sugestão) | `comercial-core.ts` acumula custo por venda com função central; média ponderada e saldo são cálculos específicos | Distinta por definição: não substituir por CMV observado de Vendas |
| Margens antes/depois EDV | `analise-margens.ts` usa média de reposição × quantidade antes/depois da devolução | Distinta por definição: é estimativa baseada em custo médio, não custo histórico exato por documento devolvido |
| Saúde do Estoque | `estoque-saude.ts` antes tinha multiplicação local, agora usa função central em aquisição e reposição | Duplicação corrigida na branch |
| Estoque / Produto 360 / Oportunidades operacionais | Consomem médias/valorização `valorizarSaldoSyspro` ou `custoEstoqueReposicao` | Sem fórmula independente de custo da linha |
| PDF/CSV/XLSX | Recebem resultados agregados e células dos relatórios | Verificar paridade na validação; não devem recalcular CMV |

**Lacunas conhecidas:** `unidades.ts` conserva a heurística antiga para outros usos/testes; o custo gerencial na branch deixou de consultá-la, mas `criarResolverFatores` ainda é executado para a Sazonalidade, sem efeito no custo calculado. Investigar remoção do legado após confirmar contrato de unidade/embalagem e regressões. A base de custos do estoque é a média histórica das vendas, não um registro de custo de compra ou saldo monetário contábil instantâneo. As fórmulas de devolução EDV são estimativas e exigem conciliação própria.

**Status:** mudanças registradas no PR; sem execução de teste, build ou validação com dados reais nesta sessão. Não declarar paridade homologada.

## Continuação CUSTO08–CUSTO13 (18/12/2026)
- **CUSTO08:** a função `custoTotalLinhaSyspro` é a fonte de cálculo unitário da venda em Compras/comercial, Margem, Fornecedores e Saúde do Estoque. Onde havia multiplicação local redundante, foi eliminada.
- **CUSTO09:** removido o uso do resolvedor inferido de embalagens da Sazonalidade e Evolução. Retiradas as assinaturas de fator não utilizado das funções de margem/sazonalidade/evolução e `criarResolverFatores` de `vendas.ts`. `unidades.ts` permanece no repositório com testes próprios até comprovar ausência de outros consumidores e contrato explícito de fator por API; não integra mais o cálculo gerencial nas visões auditadas.
- **CUSTO10:** aquisição e reposição ausentes não são substituídas uma pela outra; lucro e margem usam só a receita com reposição conhecida. A cobertura representa a base comparável. Zero/negativo em custo unitário seguem tratados como indisponíveis, conforme contrato vigente (ainda sujeito à homologação).
- **CUSTO11:** médias ponderadas em `comercial-core.ts`, valorização de estoque e EDV permanecem operações próprias de domínio. Não confundir valores estimados após devolução com os custos efetivos observados na venda.
- **CUSTO12:** teste de paridade adicionado entre resumo, notas, Sazonalidade e Evolução, inclusive margem negativa e venda sem custo; teste específico de estoque adicionado. Comparação real e exports ainda exigem execução.
- **CUSTO13:** NÃO concluído. Lint, TypeScript, suíte Vitest, build, exportações e homologação real da Mundial continuam pendentes. Sem merge ou deploy.

## Pente-fino inspirado em ferramentas de BI comercial (18/12/2026)
Referências públicas consultadas: Metabase (dashboard filters, drill-through, métricas oficiais) e ERPNext (Sales Analytics/Gross Profit e conferência de taxas, devoluções e status). Adotar padrões, não replicar telas nem adicionar dependências.

### Implementado nesta rodada
- Fornecedores: diferença entre aquisição e reposição calculada somente na base pareada, acompanhada da cobertura (% e quantidade de linhas) para evitar interpretação do total parcial como valor universal.
- Fornecedores: mesmo indicador de base pareada também no resumo filtrado da carteira; o filtro da tabela não deve alterar indevidamente os indicadores globais sem avisar.
- Texto técnico do CMV atualizado para refletir custo unitário da API × quantidade; eliminada terminologia de custo convertido quando não há fator explícito.

### Oportunidades com dados existentes, sem implementação nesta rodada
1. KPI de impacto real das linhas com prejuízo, preservando sinal negativo e denominador de receita coberta, com drill-down para notas/produtos; avaliar convivência com o alerta atual por produto para evitar duplicação.
2. Qualidade da base: cobertura de reposição (receita), cobertura pareada aquisição/reposição (linhas), quantidade sem fornecedor, status de empresa/período/data de atualização; combinar sem somar coberturas com bases diferentes.
3. Comparativo dimensional e mix: alteração de margem por produto, vendedor e departamento com cobertura válida nos dois períodos; evitar comparação quando a base está incompleta.
4. ABC de rentabilidade e concentração de perdas: usar custo/lucro da base coberta e preservar valores negativos nas tabelas, sem distorcer curva pelo clamp de valores negativos. Não representar margem parcial como total.
5. Estoque: capital estimado de excesso/sem giro e demanda líquida após EDV; exigir identificação do grupo de estoque e natureza histórica da média.
6. Navegação contextual: drill-down dos alertas para itens elegíveis, mantendo recorte de empresa/período/filtros e permissão; aproveitar componentes existentes, sem duplicar relatórios.
7. Auditoria/exportações: metadados de fórmula, denominador, fonte, período e cobertura em PDF/Excel/CSV; respeitar importações e compatibilidade das tabelas existentes.

### Não implementar sem informação adicional
- Margem contábil exata ou imposto real por item sem fonte fiscal/contábil reconciliada; preço atual de fornecedor sem compras/cotações; giro contábil ou GMROI sem série consistente de estoque médio; previsão estatística confiável sem base histórica completa; ranking de vendedores por meta sem metas cadastradas.

### Gate
Esta rodada deixa o PR #41 como draft. Não declarar execução de testes nem paridade de exportação. A validação CUSTO13, o contrato de unidades especiais e a reconciliação real da Mundial permanecem bloqueadores do merge.

## Pente-fino UI/UX pré-testes — Fornecedores e Margens (18/12/2026)
Princípios: leitura de KPI com contexto explícito; estado de filtros comunicado em texto acessível; evitar ações duplicadas; progressiva revelação de colunas secundárias (padrão DataTable do Engineering Core). Referências externas: W3C WAI Tables Tips/Caption & Summary e NN/g Dashboards Making Charts and Graphs Easier to Understand.

### Mudanças de código
- Fornecedores: KPI de diferença de custos agora inclui cobertura visível (linhas com ambas as bases/total e percentual) e não apenas tooltip; indicador continua global e com definição específica.
- Fornecedores: informar que os indicadores são do período completo, enquanto tabela/rodapé seguem o filtro; informar resultados de busca com `role=status` e `aria-live=polite`.
- Fornecedores: diferencial de custos torna-se coluna secundária inicialmente oculta (recuperável no painel de colunas), mantendo o indicador no resumo e o subtotal da base pareada no rodapé; reduzir densidade da carteira, preservando personalização.
- Fornecedores: removida duplicação do comando "Limpar" quando somente a busca textual está ativa, mantendo o controle de limpar incorporado à caixa.
- Margens: comunicar quantidade de produtos sem custo, escopo global dos KPIs e total de produtos no recorte filtrado com anúncio acessível.
- Nenhuma alteração visual global de tokens, navegação, armazenamento, esquema ou dependências; não modificar outras páginas sem evidência objetiva.

### Verificações necessárias em CUSTO13
- Desktop (1280+, 1440+), zoom 200%, tablet e mobile (320/360/390px): quebra/colunas, indicadores e scroll horizontal com cabeçalhos associados; contrastes claro/escuro, teclado, tabulação, foco visível e modal de detalhes.
- Persistência do painel de colunas ao mudar de empresa, voltar da navegação e reautenticar, sem expor coluna ou dado indevido.
- Busca com acentos/códigos, 0 resultados, limpeza, alteração de visão, comparação e seleção de empresa; coerência entre KPI global e subtotal filtrado.
- Conferir que o texto de cobertura e as notas de exportação não confundem custos não comparáveis ou valores estimados após EDV.
- Regressão de PWA (largura, rolagem, teclado virtual e alvo de toque), PDF/CSV/XLSX, lint/typecheck/test/build e conferência visual real. **Não executados** nesta sessão.
