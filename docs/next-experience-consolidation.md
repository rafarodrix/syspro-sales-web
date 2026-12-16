# Próxima consolidação — Syspro Reports

## Baseline
Main d6dc7d8, contendo a consolidação anterior homologada no HEAD 01a0206 (576 testes unitários, 50 E2E, cobertura crítica aprovada e zero vulnerabilidades no audit). Esta branch inicia somente com planejamento; não representa deploy nem homologação de novos ajustes.

## Backlog
| ID | Frente | Prioridade | Critério de entrega |
| --- | --- | --- | --- |
| OPS01 | Better Auth Secret e URL | P0 antes do deploy | Verificar BETTER_AUTH_SECRET forte e BETTER_AUTH_URL correta no ambiente real, sem registrar segredos; validar login, sessão e callbacks. |
| TECH01 | ESLint 9 descontinuado | P1 | Avaliar migração para ESLint 10 ou versão suportada, compatibilidade com Next.js e plugins; atualizar lockfile e validar regras sem desabilitar controles. |
| TECH02 | prebuild-install descontinuado | P1 | Identificar dependência transitiva com npm explain, avaliar alternativa suportada sem overrides arriscados; monitorar se não houver solução compatível. |
| PERF01 | LCP dos logos | P1 | Auditar logos acima da dobra, carregamento eager/prioridade quando apropriado, dimensões, tema e evitar downloads redundantes. |
| UI01 | Hierarquia visual | P1 | Revisar títulos, espaçamento, densidade, contraste e consistência claro/escuro. |
| UI02 | Organização das telas | P1 | Revisar navegação, agrupamento, filtros, barras de ações e redução de verbosidade. |
| UI03 | Tabelas e preferências | P1 | Revisar largura, alinhamento, responsividade, paginação, ordenação e exportação; preservar preferências e escopo. |
| UI04 | Drawers e formulários | P1 | Uniformizar cabeçalho, ações, conteúdo, foco, acessibilidade, estados e comportamento mobile. |
| UI05 | Dashboards e relatórios | P1 | Ajustes finos de indicadores, gráficos, diagnósticos e drill-down; remover duplicidades, sem inventar métricas. |
| UI06 | Estados de interface | P1 | Uniformizar loading, erro, vazio, feedback e transições. |
| PERF02 | Performance e organização | P1 | Revisar carregamento sob demanda, consultas, renderizações, imports e código sem consumidores, com evidência. |
| ERP01 | Campos futuros de Separação | Dependente ERP | Confirmar campos de linhas, SKUs, unidades e início efetivo; manter indisponíveis até contrato real homologado. |
| ERP02 | Marcas dos produtos | P1 / dados reais | Validar produto_marca opcional com dados reais por empresa; não confundir fornecedor e marca nem inferir informação ausente. |
| CORE01 | Engineering Core | P1 | Conferir revisão vigente, reutilizar componentes oficiais, evitar estruturas paralelas. |
| QA01 | Homologação | P0 para merge | Rodada local integral ao fechar o lote: lint, typecheck, unitários, cobertura crítica, build, audit, E2E; auditoria visual desktop/mobile, claro/escuro, dados reais autorizados e isolamento. |

## Diretrizes
- Preservar a baseline já homologada; entregas maiores e coesas, sem refatorações paralelas.
- Priorizar ajustes finos de interface e organização, não expansão indiscriminada de funcionalidades.
- Separar pendências de produção de melhorias de código; OPS01 é requisito de deploy e não pode ser adiado por este backlog.
- Não habilitar CI remoto automaticamente; seguir validação local e registrar evidências por SHA.
- PR permanece em rascunho até implementação e homologação. Nenhum segredo, dado de cliente ou credencial na documentação.
