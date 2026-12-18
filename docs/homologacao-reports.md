# Homologação final dos relatórios

Executar em ambiente autorizado, com Node 26 e npm 12 do projeto e revisão do Engineering Core fixada pelo repositório. Não executar carga em produção sem autorização. Não registrar nomes, documentos, identificadores de clientes, tokens ou dados brutos nos resultados compartilhados.

## Roteiro operacional

| Frente | Evidência |
|---|---|
| Latência | Medir por domínio períodos de 7, 30, 90 e 365 dias, uma empresa e múltiplas empresas autorizadas. Separar primeira consulta, repetição com cache e atualização explícita. Registrar tamanho da base, amostras, p50, p95, falhas e quantidade de chamadas. Comparar com main sob as mesmas condições; amostras pequenas não sustentam uma conclusão de p95. |
| Kardex | Conferir chamadas de exportação e complementação de horários, movimentos e chaves conciliadas, incluindo registros sem horário. Comparar valores, saldo e ordenação com o ERP. Chaves e movimentos não têm necessariamente cardinalidade igual: não derivar percentual de cobertura desses dois contadores. |
| Interface e preferências | Chromium e WebKit: desktop e mobile/PWA, teclado, tema claro/escuro, 32 combinações de aparência pelo gate do Core. Conferir hierarquia indicadores → ações da visão → busca/filtros → dados → rodapé; alternar tabela/lista, alterar colunas e densidade, reabrir na mesma conta em outro contexto/dispositivo. Confirmar isolamento por usuário e empresa. |
| Dashboard | Validar cinco destaques e respectivos valores com a base consultada. Abrir diagnósticos, confirmar lucro/margem cobertos no gráfico e tabela quando existir custo de reposição válido, ausência sem custo e distinção de cobertura parcial. Comparar com o ERP e conferir arredondamentos. |
| Exportações | Em cada visão, aplicar filtros, ordenação e colunas, baixar CSV/Excel/PDF disponíveis. Comparar linhas, chaves, totais e cobertura com a visão filtrada inteira, não só a página corrente; conferir títulos e recorte e PDF renderizado. |
| Memória/cache | Observar carga fria e quente, navegação repetida, cancelamento e expiração após TTL configurado. Registrar máximos de RSS do processo, peso/entradas/ativos de cache, expirações/remoções por limite e reconciliação de consultas compartilhadas. Confirmar ausência de mistura entre empresas/sessões. |

## Comandos e evidências

```sh
npm run engineering:validate:full
npm run engineering:validate:alignment
npm run test:e2e
npm run test:e2e:core
npm run benchmark:dashboard
npm run benchmark:table
node scripts/resumir-latencia-syspro.mjs < reports.jsonl
```

O resumo lê logs JSONL autorizados e informa amostras e percentis por evento/domínio, contagens de cache e Kardex. RSS é do processo inteiro; não é o tamanho do cache. Separar arquivos de logs por cenário e versão antes de comparar, evitando misturar períodos e perfis de carga. Os benchmarks sintéticos medem processamento local, não tempos reais do ERP, DOM ou serialização final dos documentos. Não afirmar ganho real sem medidas equivalentes, sem perda de correção e com repetição suficiente.

## UXF01–UXF05 — refinamentos do PR #40

- UXF01: seletores comerciais, produtos e rentabilidade usam o seletor existente; aguardar leitura de preferência autenticada. Agrupar os seis KPIs em 2 colunas a partir de 360px, 1 abaixo disso, 3 no tablet e 6 em telas largas; o destaque primário conserva a marca visual e sparklines não disputam espaço com valores em células pequenas. Cabeçalhos de gráficos e diagnósticos mantêm semântica e expansão controlada.
- UXF02: cinco destaques com uma única apresentação, cobertura indicada na margem, comparação de lucro/margem só com cobertura completa em ambos os recortes. Nenhum cálculo comercial alterado.
- UXF03: série sem observações não renderiza eixos vazios; tabela continua disponível quando há dias consultados. Estados de indisponibilidade não são erros de transporte. Rentabilidade inclui estado da base (completa, parcial, não confirmada, indisponível) também nos arquivos.
- UXF04: exportação de todos os grupos do Kardex junto ao conjunto de resultados, mantendo exportações individuais e sem repetir contagem no cabeçalho de grupo; ação de títulos precede faixas de vencimento; atalhos da carteira no padrão segmentado. Identidade de preferências e paginação preservadas.
- UXF05: alvos de toque em sidebar e menu de aparência também no viewport amplo, espaçamento de rótulos e conteúdo longo, e controles de expansão associados ao conteúdo. Nenhuma mudança de tokens, paletas ou service worker; contraste e PWA real continuam no UXF06.
- UXF06: executar todos os comandos e cenários acima no HEAD final. Assertions de comparação parcial, alternância de métrica e base de custo preparadas nesta rodada; validar visualmente os valores e exportações com o ERP.
