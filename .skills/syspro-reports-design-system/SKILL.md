---
name: syspro-reports-design-system
description: Use para alterações de interface, identidade, componentes e composição analítica do Reports; não para testes ou decisões de engenharia sem impacto visual.
---

# Design System — SysproERP Reports

A Engineering Quality e o perfil analytics-reporting são a autoridade transversal. O [Design System local](../../docs/design-system.md) é proprietário da identidade Trilink Reports, catálogo de componentes, tokens, tabelas, filtros, navegação, aparência e composição dos relatórios. Não copiar CSS, cores ou bibliotecas de outros consumidores.

## Roteiro seletivo

Para interação adaptativa, consultar [mobile e acessibilidade](references/mobile-accessibility.md); para custo de renderização, [performance local](../syspro-erp-reports/references/frontend-performance.md).

- Antes de criar componente, consultar o catálogo local e inventariar consumidores reais; reutilizar a primitiva existente. Não criar componente concorrente.
- Para página, formulário ou tabela, selecionar somente o contrato pertinente do Core: [página](../engineering-quality/templates/page.md), [formulário](../engineering-quality/templates/form.md), [tabela](../engineering-quality/templates/data-table.md) e [UX](../engineering-quality/references/ui.md). Aplicar os fundamentos obrigatórios da Quality.
- Para relatórios, consultar o contrato local de indicadores, filtros, totais, exportação e glossário; preservar a semântica de negócio e a coleção filtrada completa, sem inventar paginação remota.
- Para navegação, PWA e empresa, consultar Web-first e troca de contexto no documento local; para temas, consultar aparência institucional e pessoal. Não enviar entidades completas ao cliente, persistir cache privado ou confundir comparação pendente com zero.
- Para validação, consultar [qualidade analítica](../../docs/analytics-quality.md) e a configuração local de testes. Registrar evidência de execução; deploy exige autorização separada.

As regras específicas e armadilhas de implementação estão no documento proprietário, não em uma segunda lista normativa nesta skill.
