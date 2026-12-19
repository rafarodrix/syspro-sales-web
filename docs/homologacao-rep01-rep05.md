# REP01–REP05 — Estabilização financeira, custos e conciliação

**Escopo:** Syspro Reports, etapa anterior às novas funcionalidades. O Engineering Core define critérios de qualidade, evidência e segurança; contratos de custos, títulos, unidades e competência permanecem no Syspro Reports. Não alterar a API Syspro externa nesta entrega.

## Mudanças implementadas (sujeitas à execução de testes)

| ID | Entrega | Código e evidência sintética | Dependência de homologação |
| --- | --- | --- | --- |
| REP01 | Intervalo financeiro >366 dias aceito no serviço, sem liberar esse período para Produção | `operacoes-service.ts`, `operacoes-service.test.ts`; datas impossíveis e ordem inversa são rejeitadas | Consultar janela longa na empresa autorizada e aferir volume, tempo, timeout e limites reais |
| REP02 | Parser unitário único para aquisição/reposição em PT-BR e en-US, CMV consistente entre Vendas, Compras e Fornecedores | `custo-venda-syspro.ts`, `metricas-negocio.ts`, `custos-relatorios-paridade.test.ts` e testes existentes | Confirmar unidade de compra versus venda; registros com embalagens especiais não têm fator explícito no contrato atual |
| REP03 | Catálogo de métricas corrigido e versões 2 para lucro/margem/cobertura e custos médios afetados pelo cálculo de custo da API; reconciliação exige versão, contexto, fuso e cobertura iguais | `analytics-contract.ts`, `analytics-contract.test.ts` | Obter observações independentes reais do ERP com recortes e critérios iguais |
| REP04 | Um único gate local por revisão, sem aprovação fictícia | `npm run engineering:validate:alignment` agrega qualidade, testes, build, benchmarks, E2E e scorecard | Executar em checkout limpo com Node 26/npm 12 e evidência vinculada ao SHA |
| REP05 | Regressões financeiras para período, empresa e cache; matriz para pagamentos parciais e datas | `operacoes-service.test.ts`, `titulos.test.ts` existentes | Verificar financeiro Pagar e Receber, baixa parcial, haver/estorno, fuso de São Paulo, empresa e sessão |

## Conciliação independente obrigatória

1. Fixar empresa autorizada, origem ERP, período **de emissão** (ou vencimento/baixa quando a fonte permitir), fuso `America/Sao_Paulo`, filtros aplicados e semântica da operação. No Financeiro, não comparar extrato ERP filtrado por **baixa** com API Syspro filtrada por **emissão**.
2. Extrair totais independentes e documentar origem, data da extração, regra e versão da fórmula. Não deduplicar documento apenas pelo número textual; diferentes títulos/parcelas e eventos de baixa podem compartilhar o número.
3. Comparar sobre exatamente o mesmo universo: receita, documentos, CMV de reposição, receita coberta, lucro/margem, aquisição e diferença apenas pareada; distinguir custo por linha de média histórica de Compras e ajuste após EDV.
4. Registrar resultado como `matched`, `divergent` ou `not-comparable`; cobertura incompleta, escopo diferente ou ausência de dado **não** são sucesso nem zero confirmado. Tolerâncias existentes são provisórias e devem ser aceitas por métrica.
5. Conferir a exportação **integral do recorte autorizado**, não a página atual da tabela, inclusive mudança de filtros, empresa, ordenação e preferências de colunas. Não incluir valores ou identificadores de clientes na evidência versionada.
6. Casos reais a conciliar: Mundial nos períodos e regras usados pelo ERP; exemplos de baixa parcial e saldo remanescente; uma baixa total comprovada, uma estornada, linha sem custo, margem negativa, produto com unidade especial e empresa diferente. A NF 639807 segue investigação separada na API, não constitui mudança neste PR.

## Critérios de aceite para período financeiro

- `obterTitulos` aceita um período válido superior a 366 dias; a rota `/api/financeiro/titulos` mantém autenticação, escopo por empresa e rate limit.
- `obterProducao` rejeita esse mesmo período (HTTP lógico 400); datas inválidas não alcançam a integração.
- A API financeira continua consultando por **emissão**, de modo adaptativo para respostas grandes. Janela longa permitida não implica consulta leve; medir e comunicar limites com dados de produção autorizados.
- Cache não deve misturar empresa A e B nem categorias Pagar/Receber; a chave financeira também usa o **dia civil de São Paulo**, para não manter classificação de vencimento anterior à meia-noite. Revalidação de autorização ocorre em cada requisição.
- A data de vencimento determina aging; a baixa identifica **a linha**, nunca prova quitação integral da obrigação. Saldo zero sem baixa não é automaticamente título baixado.

## Critérios de aceite para custos

- `custoTotalLinhaSyspro` = custo unitário válido × quantidade da mesma unidade; aquisição e reposição independentes. Não inferir multiplicador da embalagem pelo preço da venda.
- O custo unitário mostrado na análise de margens e o CMV da mesma linha usam o mesmo parser numérico.
- Sem reposição: CMV, lucro e margem da linha indisponíveis, nunca custo zero; prejuízo efetivo não é descartado por custo alto.
- Comparar Fornecedores, Resumo de Vendas e Compras apenas nos indicadores de bases compatíveis. O CMV histórico médio de Compras não é a soma do CMV observado por nota quando os custos unitários variam; exigir denominadores declarados.
- Unidade especial (KG, SC40, CX e equivalentes): sem contrato de fator explícito da API, registrar pendência e **não declarar paridade geral homologada**.

## Validação local consolidada

Em PowerShell 5.1, com Node.js 26 e npm 12, no checkout da branch:

```powershell
Set-Location C:\DEV\syspro-sales-web
git fetch --prune origin
git switch feat/reports-rep01-rep05-estabilizacao
git pull --ff-only origin feat/reports-rep01-rep05-estabilizacao
git status --short
git diff --check origin/main...HEAD
node -v
npm.cmd -v
npm.cmd ci
npm.cmd run engineering:install
npx.cmd playwright install chromium webkit
npm.cmd run engineering:validate:alignment
```

O último comando inclui `engineering:validate:full` (lint, TypeScript, unitários, cobertura crítica, build, audit), auditoria UI, benchmarks, E2E, E2E Core e scorecard. Examinar o arquivo `.engineering-evidence/<HEAD>/alignment-summary.json` e as capturas. O Core não executa validação por simplesmente existir no lock.

## REP05 — Testes adicionais de isolamento e virada do dia

- Mesmo período e categoria consultados em empresas distintas não compartilham snapshot em cache; `empresa_codigo` de cada registro precisa corresponder à empresa autorizada.
- Às 23h59 e às 00h01 de `America/Sao_Paulo`, uma obrigação com vencimento no dia anterior deve ser recarregada para passar de `aberto` para `vencido`. Teste com relógio controlado; não presume existência de conexão real.

## Estado da evidência

Mudanças e regressões **registradas no código, ainda não executadas nesta sessão**. Não afirmar testes aprovados, paridade real, merge, deploy ou conformidade visual a partir de análise estática. A revisão de UI do PR #44 permanece independente, com necessidade de reconciliação de base antes de eventuais merges.

## Revisão complementar de estabilização — REP02/REP03/REP05

- Centralizado o parser numérico em `src/lib/numero-syspro.ts`. Receitas comerciais, custo unitário, CMV e títulos financeiros utilizam a mesma interpretação PT-BR/en-US; ausência continua distinta de zero observado. Os testes de margem agora conciliam receita, custo total e lucro no formato `1,234.56`.
- A chave do TanStack Query para títulos incorpora o dia civil de São Paulo. Isso complementa a identidade diária do cache do serviço: consultar novamente na virada do dia deve refazer a consulta, em vez de reaproveitar por até 30 segundos a classificação anterior. Produção e outras chaves permanecem inalteradas.
- `src/app/api/financeiro/titulos/route.test.ts` verifica o endpoint com período financeiro longo, autorização, empresa única, ausência de acesso e pagamento parcial com saldo remanescente. Os testes usam respostas sintéticas e mocks; não são prova de integração real.
- `src/lib/query-key.test.ts` protege a segregação da chave financeira por dia e categoria. `src/lib/numero-syspro.test.ts` protege formatos numéricos e ausência.
- **Limite conhecido:** strings com um único separador e três casas podem ser ambíguas entre milhar e decimal (ex.: `1,234`). Sem contrato explícito da origem, não inferir separador de milhar com base no preço ou magnitude. Confirmar representação real da API e quantidades de unidade especial na homologação.
- Esta rodada não integra nem altera o PR #44, que trata exclusivamente do filtro visual do Financeiro. A validação final deve considerar a revisão exata do PR #45 e, após qualquer conciliação de branches, repetir os gates no novo SHA.
