# Catálogo de engenharia vigente

| Skill | Origem |
| --- | --- |
| `engineering-governance` | Engineering Core (gerenciada) |
| `engineering-quality` | Engineering Core (gerenciada) |
| `syspro-api-exporta` | Produto |
| `syspro-erp-reports` | Produto |
| `syspro-erp-reports-deploy` | Produto |
| `syspro-mcp` | Produto |
| `syspro-reports-design-system` | Produto |

Cenários declarados em `.skills-evaluations.json`; não homologados sem observações reais.

## Autoridade e carregamento seletivo

As duas skills gerenciadas possuem autoridade sobre engenharia transversal. As cinco skills locais especializam domínio, integração, operação e contratos de implementação; não constituem dez padrões concorrentes. Carregar apenas as pertinentes ao trabalho.

| Responsabilidade local | Fonte proprietária |
| --- | --- |
| Domínio, fórmulas, arquitetura do produto | syspro-erp-reports |
| API, formatos e integração | syspro-api-exporta |
| UI, identidade e catálogo | docs/design-system.md, roteado por syspro-reports-design-system |
| Consultas e cache local | [scalability-observability](../.skills/syspro-erp-reports/references/scalability-observability.md) |
| Renderização e desempenho local | [frontend-performance](../.skills/syspro-erp-reports/references/frontend-performance.md) |
| Ergonomia e validação visual | [mobile-accessibility](../.skills/syspro-reports-design-system/references/mobile-accessibility.md) |
| Rotas, persistência e fronteiras locais | [web-code-quality](../.skills/syspro-erp-reports/references/architecture-local.md) |
| Runners, banco E2E e CI | [testing-ci](../.skills/syspro-erp-reports/references/testing-ci.md) |
| Instalação e operação | syspro-erp-reports-deploy |
| Integração MCP | syspro-mcp |

Revisão canônica: engineering.config.json e engineering.lock.json, com pin npm isolado correspondente. Não editar cópias gerenciadas manualmente. A presença dos arquivos e a leitura explícita via AGENTS não demonstram descoberta automática pelo cliente; registrar observações reais por cliente antes de declarar homologação. Remover uma skill somente após mapear consumidores, migrar regras exclusivas e atualizar catálogo, rotas e cenários com evidência de paridade.

As cinco referências técnicas foram migradas dos antigos pontos de entrada preservando seu conteúdo operacional e ajustando os links relativos. Os seis cenários originais preservam critérios e agora exigem referências locais quando aplicáveis. Não interpretar esta conciliação como evidência de ativação real.
