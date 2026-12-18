---
name: syspro-erp-reports
description: Use for the SysproERP Reports app (Next.js local sales viewer).
---

# SysproERP Reports

Aplicação **web local** (roda no servidor do cliente, não em nuvem) para consultar e apresentar as **vendas do Syspro ERP** via API de exportação. Sem agent Go, sem monitoramento remoto, sem integração com o Portal Trilink — escopo enxuto: usuário consulta vendas por CNPJ/período.

**Produto:** `SysproERP Reports` (dev em `npm run dev`, porta 3000)

## Referências locais por tarefa
- Rotas, autorização e persistência: [arquitetura local](references/architecture-local.md).
- Renderização e bundle: [performance](references/frontend-performance.md).
- Testes e CI: [testes locais](references/testing-ci.md).
- Consultas, cache e operação: [escalabilidade](references/scalability-observability.md).
Carregar somente a referência pertinente; as regras transversais pertencem à Governance e Quality.

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend/Backend | Next.js **16** (App Router, Turbopack) + React 19 + TypeScript estrito |
| UI | Tailwind v4 + shadcn/ui com Base UI; conferir consumidores e lock antes de remover legado |
| Auth | Better Auth 1.x (email/senha, cookie HttpOnly) + RBAC por permissões |
| Dados | Prisma **7** + SQLite (arquivo `./dev.db` na **raiz**) |
| Fonte externa | API de exportação do Syspro (ver skill `syspro-api-exporta`) |
| Consultas e tabelas | TanStack Query 5 e TanStack Table 9; preservar contratos locais |

## Estrutura

```
app/
  login/          página pública (useSearchParams exige <Suspense>)
  vendas/         consulta: CNPJ + período → resumo (total/ticket) + tabela
  usuarios/       admin: criar usuário, liberar CNPJ por usuário
  configuracoes/  admin: URL da API (com/sem IIS) + cadastro CNPJ ↔ empresa_codigo
  api/
    auth/[...all] Better Auth handler
    vendas/       POST — chama a API do Syspro no BACKEND e filtra por empresa
    empresas/     POST (add) / PATCH (edit) / DELETE (remove) — admin
    usuarios/     POST (criar) ; usuarios/liberar POST/DELETE
    configuracao/ POST — salva URL/IIS
components/       ui/ (shadcn) + nav-app, logout-button, vendas-client, ...
lib/
  auth.ts         instância Better Auth (trustedOrigins p/ IPs de acesso)
  auth-client.ts  cliente frontend do Better Auth
  database.ts     PrismaClient com adapter @prisma/adapter-better-sqlite3
  syspro-api.ts   cliente tipado da API de exporta (rotas + tipos)
prisma/
  schema.prisma   User/Session/Account/Verification/Empresa/UserEmpresa/Configuracao
  seed.ts         cria admin (npx tsx prisma/seed.ts)
prisma7.config.ts config do Prisma 7 (carrega .env via dotenv)
```

## Regras de arquitetura (validado nesta stack)
- **O navegador NUNCA chama a API do Syspro** — só o backend (`app/api/vendas`). O backend filtra por `empresa_codigo`; o usuário vê só o que tem liberado.
- **Multi-empresa:** uma base Syspro pode ter N empresas (`empresa_codigo` 1, 2...). Cada registro retornado traz `empresa_codigo`. A separação por usuário é via tabela `UserEmpresa` (CNPJ liberado por usuário); admin vê todas.
- Perfis canônicos: `vendas`, `analise_entregas`, `supervisor`, `analise_compras`, `gerente` e `admin`. Um usuário pode combinar perfis (IDs separados por vírgula no campo legado `User.role`); `admin` é exclusivo. Perfis não administrativos veem só CNPJs em `UserEmpresa`; Admin vê todas as empresas ativas.

## Comandos
```bash
npm run dev          # dev server (porta 3000)
npm run build        # build produção (valida TS + prerender)
npx prisma migrate dev --name <x>   # migration
npx prisma generate  # regenera client (necessário após mudar schema)
npx tsx prisma/seed.ts  # cria admin (SEED_ADMIN_EMAIL/SENHA, default admin@trilink.com.br/admin123)
npm run roles:normalize # migra perfis legados para os valores canônicos
```

## Armadilhas conhecidas (NÃO repetir)
1. **Prisma 7 exige driver adapter**: `new PrismaBetterSqlite3({ url })` + client importado de `@/generated/prisma/client` (não `@prisma/client`). `prisma generate` após todo schema change.
2. **Better Auth**: model `Account` **precisa** do campo `issuer` (senão signUp falha silencioso); senha fica em `Account.password` (providerId `credential`), não em `User.password`. Rodar signUp **fora** do app com `secret`/`baseURL` iguais ao `.env`.
3. **Next 16**: arquivo é `proxy.ts` (não `middleware.ts`); `useSearchParams` exige `<Suspense>`; `allowedDevOrigins` no `next.config` para acesso de celular/IP.
4. **Datas**: input `type=date` entrega `AAAA-MM-DD` — converter para `DD/MM/AAAA` (dia/mês/ano!) antes de mandar à API do Syspro. Split correto: `[a,m,d] = v.split("-")` → `${d}/${m}/${a}`. Erro aqui → API responde **500**.
5. **Acesso externo (celular)**: servidor escuta 0.0.0.0; liberar no `trustedOrigins` (Better Auth) + `allowedDevOrigins` (Next) os IPs usados (Wi-Fi 192.168.x e Tailscale 100.x).
6. **npm no Windows** bloqueia install-scripts: `npm install-scripts approve <pkg>` (better-sqlite3 precisa do build nativo).
- **Empresa cadastrada** tem CNPJ + `empresaCodigo` que DEVE bater com o valor real do Syspro (`"1"`, `"2"` — não `"002"`). Código errado → filtro retorna 0 itens silenciosamente.
- **Identificação de produtos:** `produto_id` (vendas) e `produto_id_produto` (Kardex) formam a chave única e absoluta do relacionamento. Não faça vínculo por código ou descrição. O ID é estritamente interno e não deve aparecer em telas ou relatórios. O código auxiliar (`produto_cd_auxiliar`/`produto_codigo_auxiliar`) é o código exibido ao usuário.
- **Custos e margem (regra específica do domínio Syspro, não do Engineering Core):** aquisição é o valor da mercadoria junto ao fornecedor, para análise de compras, comparação de fornecedores e evolução dos preços pagos. Reposição é o custo efetivo informado pelo Syspro, com impostos e demais despesas incorporados; usar reposição no estoque gerencial, capital investido/parado, margem, rentabilidade, CMV gerencial e formação de preços. Nunca substituir um pelo outro nem somar novamente impostos/despesas já incorporados. Sem custo de reposição válido, indicar indisponibilidade ou cobertura parcial. Consulte [contrato local de custos](../../docs/custos-syspro.md).
- **Formato de data:** a API Syspro exige `DD/MM/AAAA`, mas os cálculos internos (janelas do Kardex, comparação de período, detecção de EDV) trabalham em `AAAA-MM-DD`. Normalize com `normalizarDataIso` antes de dividir janelas — data BR sem normalizar gera janela vazia e o Kardex volta sem saldo/marca, silenciosamente.
- **Devoluções:** `EDV` é devolução de venda e reduz quantidade/valor vendido. `EDC` é devolução de compra e nunca deve reduzir vendas. A rota `produto/venda` pode não retornar EDV; consulte o Kardex para obter essas devoluções.
- **O que é venda:** apenas `EVP` (cupom/PDV) e `EVD` (venda direta). `ENP` é reemissão fiscal (NF-e de uma venda já registrada) — categoria `fiscal`, nunca soma em venda, senão duplica receita e quantidade nos relatórios.
- **Custos de venda:** `produto_vlr_custo_aquisicao` e `produto_vlr_custo_reposicao` são preservados pelo normalizador e exibidos como custos médios no relatório de Compras; não tratar esses campos como preço de venda.
- **Limite de resposta da API:** respostas grandes são divididas recursivamente em janelas menores pelo utilitário consultarSysproAdaptativamente. Esse comportamento já é padrão em `obterVendas` e `obterMovimentosEstoque`; não implemente outro divisor dentro de telas ou rotas. O detector percorre a cadeia de `cause`, pois integrações podem embrulhar o `SysproApiError` original.
- **Relatório de Compras:** `demandaLiquida` = `max(0, vendida − devolvida)` alimenta curva ABC e cobertura e é a única coluna de quantidade exibida; `quantidadeLiquidaReal` (vendida − devolvida, pode ser negativa) permanece só no payload. `custoTotalMercadorias` = custo de reposição médio × quantidade líquida real, `margemBrutaPercentual` deriva dele e `coberturaCusto` mede a fatia da demanda dos produtos com estimativa de reposição (máx. 100%, denominador = demanda; não cobertura de linhas de venda). O lucro e a margem agregados usam somente receita líquida dos produtos com CMV estimado; saldo negativo não reduz capital gerencial.
- **Exportação:** `src/lib/exportar-compras.ts` concentra colunas/linhas (código e unidade em colunas próprias) e `exportarParaCSV` gera CSV UTF-8 com BOM e `;`. Números saem no padrão pt-BR (`1234,56`), sem separador de milhar, e o sanitizador de CSV injection libera números negativos (`-12,5`) — sem isso o Excel trata o valor como texto.
- **Decisão de compra (`src/lib/compras-compra.ts`):** `sugestaoCompra` = `max(0, médiaDiária × alvoDias − estoqueAtual)`, `situacaoEstoque` classifica em ruptura/crítica/abaixo/saudável/excesso/sem-demanda/sem-saldo e `resumirDecisaoCompra` soma sugestão, rupturas e capital parado. A cobertura alvo (15–90 dias) é parâmetro da tela, não vem do Syspro — sempre exibir que é premissa.

## Padrão único de indicadores (não criar variantes)
- **Faixa de contexto:** `@/components/analytics/metrics-strip` (`MetricsStrip`) é a ÚNICA faixa de indicadores do app — usada em Compras, Estoque, `/vendas`, panorama dos relatórios e visões analíticas. `ReportMetricStrip` (em `relatorios/report-toolbar.tsx`) é só um wrapper e delega para ela; `metrica-card.tsx` foi removido, não reintroduzir.
- **Card de decisão:** `@/components/analytics/action-metric-card` (`ActionMetricCard` = título/valor/descrição + `onClick` opcional). Use quando o número pede ação (clicar filtra a tabela); números de contexto vão na faixa.
- **Explicação obrigatória:** todo item da faixa passa `definicao` (vira tooltip). Métrica sem explicação de cálculo não entra.
- **Relatórios de vendas:** cada visão seleciona até quatro indicadores relevantes na faixa única superior, sem um panorama concorrente e, quando faz sentido, um bloco `ReportDiagnostics`. A visão de comparação entre períodos é `VisaoComparativoDimensao` + `src/lib/comparativo-dimensao.ts` (variação em valor/%, participação atual/anterior e Δ participação, com ordenação por impacto/crescimento/queda/participação). Reutilize-a para qualquer dimensão (departamento, UF, forma de pagamento) em vez de escrever tabela nova.
- **Sem relatório redundante:** antes de criar aba nova, verifique se a informação já vive numa aba existente. Descontos & Margem foi eliminada porque suas três visões (vendedor, departamento, forma de pagamento) duplicavam abas próprias — desconto virou coluna em Vendedores/Departamentos/Financeiro, e margem por produto vive em Vendas & Margem. Curva ABC não repete custo/lucro/margem.

## Layout padrão das telas de relatório
- **Uma barra, uma linha:** seletor de visão (esquerda) e ações da tabela — exportar, colunas, densidade (direita) — dividem a MESMA linha. Use `ReportVisaoProvider` + `ReportBarraVisao` (o provider envolve a visão inteira; a tabela ativa injeta as ações por portal na barra). A barra fica FORA do bloco condicional: visões sem tabela (comparativo sem período, vazio, carregando) precisam manter o seletor acessível.
- **Filtros da visão ficam à direita** (`controlesDireita`), junto das ações da tabela; nunca à esquerda, que é onde mora o seletor de visão. `FiltroRelatorio` usa largura fixa (`w-32`/`w-40`) — `w-full` quebra a barra em duas linhas.
- **Metadados no rodapé, não no cabeçalho:** período, comparação e horário ficam na linha de status inferior (`StatusRelatorio`, junto de universo e filtros). Textos curtos e truncamento (`min-w-0 truncate`) para não quebrar linha.
- Telas sem seletor de visão (Curva ABC, Margens, Compras) mantêm só as ações à direita — não invente seletor vazio.

## Onboarding de empresa nova (Syspro)
- **A origem do Syspro precisa estar em `SYSPRO_ALLOWED_ORIGINS`** (`src/lib/validations.ts` → `sanitizarSysproUrl`). Sem isso, salvar a empresa em Configurações falha com "A origem da API Syspro não está na allowlist". Editar `.env` **e** `.next/standalone/.env` e reiniciar (`deploy-local.sh --no-build`).
- **`empresa_codigo` é comparado com normalização** (`@/lib/empresa-codigo`: `"01"` = `"001"` = `"1"`). Antes, cadastro com zero à esquerda filtrava tudo e a tela mostrava zero vendas **sem erro**; se zerar, confira `empresa_codigo` no retorno da exportação antes de culpar token/rede. Editar a empresa limpa o cache de vendas (45s), então o ajuste reflete na hora.
- **Ordem de teste do cliente novo:** `produto/venda` (token + IIS + código) → `produto/kardex` (exige `codigoAuxiliar`) → `/api/dynamic/query` (usado pela Análise de Entrega).

## Enterprise Analytics (padrão visual)
- **Guia normativo:** `docs/design/enterprise-analytics.md`. Consulte antes de criar tela ou indicador.
- **Número é o herói:** indicador sem cartão — `border-t border-linha pt-3`, valor 22–26px `font-semibold`, rótulo 10,5px uppercase. `KpiCard` é a referência implementada.
- **Nada de gradiente/sombra/`hover:scale`** em conteúdo de dado; `Card` só para blocos com conteúdo próprio (tabela, gráfico).
- **`.num` obrigatório** em coluna de valor (`tabular-nums`), senão as colunas dançam ao atualizar.
- **Cor só com significado:** `text-positivo` / `text-negativo` / `text-atencao` (tokens `--positivo/--negativo/--atencao`); sparkline é forma → sempre neutra; delta sempre com seta + valor do período anterior (`vs. X`).
- **Gráficos só no Dashboard.** Relatório é tabular (Margem e Sazonalidade ficaram sem gráfico a pedido). Novo visual de tendência vira aba de Dashboard, não gráfico em relatório.
- **Gráficos:** Recharts via `src/components/analytics/grafico.tsx` (`Sparkline`, `GraficoLinha` e `GraficoBarras` com drill-down por clique; barras com `LabelList` no valor e rótulo de categoria em 190px). `isAnimationActive={false}` para não piscar em atualização; grade só horizontal em `var(--linha)`.
- **Stack decidida:** Recharts e animações CSS com tw-animate-css; Motion removido. TanStack Table 9 sustenta ReportTable e TanStack Query 5 sustenta as consultas autenticadas; consolidar os wrappers existentes sem caches paralelos. Kibo UI como referência de bloco, não dependência.

## Cache de consulta cliente
Aplicar [escalabilidade e observabilidade](references/scalability-observability.md) para as fronteiras QueryClient/servidor, chaves, cancelamento e atualização manual. Não recriar cache manual. Filtros de apresentação que não alteram a consulta remota ficam fora da chave; distinguir carregamento inicial de atualização com dados já disponíveis. Server Components de Dashboard, Oportunidades, Vendas e Relatórios resolvem sessão, empresas e período com `semVendas`, sem buscar/serializar a base bruta. O QueryClient da sessão vive no layout raiz e decide se precisa chegar ao backend. Margens não usa a base bruta, nem no Consultar. Preserve a revisão de autorização e o cache de servidor; revalide latência, bytes e número de requisições no candidato.

## Autoatendimento do usuário (senha)
- **O usuário troca a própria senha** pelo rodapé da sidebar (`AlterarSenhaDialog`, ícone de chave ao lado de "Sair"), com senha atual + nova + confirmação, mínimo de 8 e `revokeOtherSessions: true`.
- **Empresa vinculada e perfil de acesso são exclusivos do administrador** — nunca exponha esses campos no autoatendimento.
- Regras e tradução dos erros do Better Auth ficam em `src/lib/senha.ts` (testado), não dentro do componente.
- Better Auth rejeita `change-password` sem cabeçalho `Origin` (403 `MISSING_OR_NULL_ORIGIN`): teste a rota com `Origin` explícito, senão parece bug.

## Sugestão de compra (ruptura)
- **Média diária = demanda líquida ÷ dias COM estoque** (Kardex), nunca ÷ período inteiro — é o que corrige o ritmo de quem ficou em ruptura.
- **Amostra curta não projeta ritmo:** com menos de `MIN_DIAS_BASE_DEMANDA` (15) dias de estoque, a base vira o período avaliado. Sem esse piso, produto com 1 dia de estoque e 36 vendas gerava média 36/dia e sugestão de 3.240 peças.
- **Dias em ruptura é sobre dias avaliados, não sobre o período:** o produto só entra na conta a partir do 1º movimento. Exiba `ruptura/avaliados` na coluna — sem isso o usuário lê "36 dias em ruptura" como se fossem 36 de 90.
- Base sem saldo positivo em nenhum dia → `sem-base`, sugestão 0 (não inventar média).

## Análise de Entrega (padrão da tela)
- **Dois blocos de métricas, no máximo** — `AÇÃO · O que precisa de decisão` (Em aberto, Atrasados, Entregas em aberto em R$, Viagens perdidas) e `CONTEXTO · Desempenho do período` (Separação, Saída, Fechamento, Ciclo total). Sem bloco de equipe e sem "falhas de processo" separado; o colaborador já é coluna da tabela.
- **Filtros padrão na abertura:** `Pedidos · Somente entrega · Aberto · Todas as legendas · Todos os pedidos`. "Limpar filtros" volta exatamente para isso, e `Filtros ativos` só conta o que difere do padrão.
- **Status x legenda:** status vem de `PEDIDO.STATUS` (Aberto = nem CANCELADO nem FECHADO); legenda vem de `PEDIDO.STATUS2` e é o que a coluna **Legenda** exibe. Nunca derivar uma "situação" própria para a coluna, senão a tela contradiz o ERP.
- **Lançamento:** `NUMERO = 0` não é pedido. Fica fora de "Aberto", tem status próprio ("Em lançamento") e um chip clicável com a contagem ao lado do título. `NUMERO = 0` + cancelado conta como cancelado.
- **Métricas seguem o escopo estrutural** (documento, atendimento, status), não a busca nem o filtro de tempo — senão a faixa não fecha com a lista.
- **Cabeçalho do card é `sticky`** para os filtros não sumirem com 100 linhas por página. O `Card` do shadcn usa `overflow-hidden`, que anula `position: sticky`: passe `className="overflow-visible"` nesse card.
- **Sem texto técnico na tela:** nada de legenda de siglas no cabeçalho nem linha "Fonte: ... /api/dynamic/query" no rodapé. Isso vai para o "Como interpretar" (`relatorio-guia.tsx`), que precisa ser atualizado junto com qualquer mudança de coluna/filtro.

## Polimento visual (anti-ruído de bordas)
- **Borda só onde há affordance** (inputs, selects, botões, popovers). Painéis de agrupamento usam tom de fundo (`bg-muted/25`, `rounded-lg`) em vez de caixa com borda — borda em volta de tudo deixa a tela "quadriculada".
- **Card já tem `ring`** na base: não adicione `border` + `shadow` no `className` do Card (duplica o contorno). Use no máximo `shadow-2xs`.
- **Controles mutuamente exclusivos** (presets de data, seletor de visão, densidade) são pílulas segmentadas: container `rounded-lg bg-muted/40 p-0.5`, item ativo `bg-background shadow-2xs`, inativos `ghost` sem borda.
- **`MetricsStrip` é grade com separadores de 1px** (`grid gap-px bg-border/50`, colunas `minmax(9.5rem,1fr)`), não células com borda: colunas alinhadas e sem borda acumulada.
- **Período e Comparação lado a lado a partir de `lg`** (não `xl`), com `Comparar com` sem rótulo duplicado e sem repetir o intervalo — o intervalo comparado já aparece no rodapé. Botão `Consultar` com largura natural (`lg:w-auto lg:self-end`), nunca esticado.

## `ReportTable` é a tabela única do app
Capacidades da `src/components/relatorios/report-table.tsx` — use antes de montar `<Table>` na mão:
- ordenação por clique no cabeçalho (`value`), paginação interna, empty state;
- `acoes` (controles à esquerda da barra), `acoesExtras` (ações próprias à direita, ex. `ExportDropdown` com CSV pt-BR), `showExport={false}` quando o formato de exportação é customizado;
- `rodape={(linhas) => <TableRow>…</TableRow>}` para linha de totais — recebe o conjunto **filtrado completo**, não apenas a página;
- `renderDetalhe={(row) => Node}` para linha expansível (usada por nota em Vendas).
O contexto de relatório fornece o recorte para exportação. Em telas autônomas, `controlesTabela` habilita as ações de visualização do `ReportTable`; mantenha `preferenceId` estável, independente do título. Use `detalheEm="dialog"` para detalhes extensos: diálogo central no desktop, adaptativo no celular, com foco restaurado. Não criar um painel de detalhes por relatório.

**Migrados:** Compras (21 colunas + totais + export Excel próprio), Estoque (posição por produto, fila de atenção, Kardex detalhado, devoluções e transferências) e **Vendas** (notas com `renderDetalhe` abrindo os itens, `modoDetalhe` para Expandir/Recolher todas).
Nenhuma tabela manual restante: as telas não têm mais `<Table>` próprio, paginação paralela nem ordenação por clique duplicada.

## Fluxo de dados (segurança)
```
Usuário loga → seleciona CNPJ autorizado → Next identifica empresa_codigo
→ backend consulta API do Syspro → filtra por empresa_codigo → apresenta
```

### Navegação vem do catálogo central

O AppShell utiliza o catálogo de `src/lib/navigation.ts` para organizar navegação desktop/mobile e busca de comandos. Não copiar links ou permissões entre superfícies. Cada nova página deve ter rota canônica, permissão correspondente no servidor e preservar empresa/período quando aplicável. A Central de Oportunidades (`/oportunidades`) é a superfície exclusiva da carteira; o Dashboard mantém indicadores executivos sem duplicar seus sinais.

### Aba que depende de campo novo do SysproServer

Ao consumir campo recém-adicionado na rota (ex.: `fornecedor_nome`), trate a base antiga: se nenhum item traz o campo, mostre `FeedbackState` explicando que a empresa precisa atualizar o SysproServer. KPIs zerados parecem bug.

### Onde criar uma análise nova: Relatórios, não Dashboard

Pergunta de negócio → `Relatórios` (`/relatorios?aba=<id>`). Dashboard é só resultado/resumo; o usuário cobra o padrão ("não deveria ir para aba relatórios?").

Checklist para nova aba de relatório:
1. `src/components/relatorios/report-definitions.ts` — entra no union type de `id` e no array `REPORT_DEFINITIONS` (label, menuLabel, ícone, cor, desc);
2. `src/lib/navigation.ts` — item em `relatoriosVendas` (o `app-shell` **itera** essa lista; grupo VENDAS/COMPRAS/ENTREGA são blocos separados);
3. `src/components/relatorios-view.tsx` — `dynamic()` + render `{abaAtiva === "<id>" && <Aba .../>}`; a view recebe vendas do servidor (só `aba=margens` usa `semVendas`);
4. permissão `relatorios:visualizar` (perfil vendas não vê relatórios).

### Relatórios: não duplicar os KPIs da página

`RelatoriosView` já renderiza a faixa de KPIs do período (Faturamento, Pedidos/NF, Ticket médio, Margem bruta) para todas as abas. Aba nova **não** cria cards com esses mesmos números — some redundância visível e o usuário cobra. Use só `ReportMetricStrip` com métricas específicas daquela análise.

### Taxa sobre devolução/retorno: denominador é o total

Ao calcular taxa de devolução por fornecedor/produto, some o **vendido de todos os itens** do grupo; somar apenas os itens que tiveram devolução infla a taxa (apareceu 53% e 95% onde o real era 21% e 31%). Quando o grupo não vendeu no período, taxa = `null` e a tela mostra "—", não 0%.

### Devolução por fornecedor

Não existe no payload de vendas. Vem do Kardex pela rota `/api/relatorios/margens` (mesma `chaveConsulta({ relatorio: "margens", ... })` da aba Vendas & Margem — cache compartilhado, sem consulta extra). Ligue produto → fornecedor pelo código da venda e declare na tela/export que produtos não vendidos no período caem em "Sem fornecedor informado".

### ReportTable: preferência de colunas

Preferências de `ReportTable` são persistidas no servidor por conta e chave da tabela (v3 para relatório, v4 para avulsa). `preferenceId` é obrigatório e independente de título, e `legacyPreferenceId` deve ser um alias histórico explícito quando necessário. A chave atual tem precedência; migração copia a origem válida somente quando o destino não existe, sem apagar nem sobrescrever registros. Guardar `hiddenColumnIds` evita ocultar colunas novas; reconciliar apenas após carregar a identidade correspondente impede gravar o estado da visão anterior.

### Curva ABC: Produto × Fornecedor

A mesma métrica (faturamento/quantidade/lucro/custo) classifica produtos e fornecedores — `curvaAbcPorFornecedor()` em `analise-fornecedores.ts` usa `classificarCurvaABC` sobre o percentual acumulado anterior, igual à curva de produtos. Análises por fornecedor ficam aqui (curva) e em `Fornecedores` (carteira, itens, devoluções); não criar aba de curva dentro de Fornecedores.

### Grupo de estoque: `GERAL (1)` / `GERAL (2)`

`produto_grupo_estoque` do Kardex traz o **código do depósito** entre parênteses ("GERAL (2)"), e cada depósito tem saldo próprio. A configuração da empresa aceita:

| Config | Efeito |
|---|---|
| `GERAL` | todos os depósitos do grupo, somados |
| `GERAL (2)` | só aquele depósito |
| `GERAL (1);GERAL (2)` | soma os depósitos informados (exclui os não listados) |
| `GERAL;FISCAL` | mais de um grupo |

Regras: compare com `movimentoNoGrupoConfigurado()` (`src/lib/grupo-estoque.ts`) — nunca por string crua, que descarta 100% dos movimentos quando a base devolve `(N)`; e para o saldo **some o último saldo de cada depósito** do grupo, com a chave do mapa sendo o identificador cru do depósito, não o grupo normalizado.
