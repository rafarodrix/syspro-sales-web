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
