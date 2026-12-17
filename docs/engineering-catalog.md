# Catálogo de engenharia vigente

| Skill | Origem |
| --- | --- |
| `engineering-governance` | Engineering Core (gerenciada) |
| `engineering-quality` | Engineering Core (gerenciada) |
| `frontend-performance` | Produto |
| `mobile-accessibility` | Produto |
| `scalability-observability` | Produto |
| `syspro-api-exporta` | Produto |
| `syspro-erp-reports` | Produto |
| `syspro-erp-reports-deploy` | Produto |
| `syspro-mcp` | Produto |
| `syspro-reports-design-system` | Produto |
| `testing-ci` | Produto |
| `web-code-quality` | Produto |

Cenários declarados em `.skills-evaluations.json`; não homologados sem observações reais.

## Autoridade e carregamento seletivo

As duas skills gerenciadas possuem autoridade sobre engenharia transversal. As dez skills locais especializam domínio, integração, operação e contratos de implementação; não constituem dez padrões concorrentes. Carregar apenas as pertinentes ao trabalho.

| Responsabilidade local | Fonte proprietária |
| --- | --- |
| Domínio, fórmulas, arquitetura do produto | syspro-erp-reports |
| API, formatos e integração | syspro-api-exporta |
| UI, identidade e catálogo | docs/design-system.md, roteado por syspro-reports-design-system |
| Consultas e cache local | scalability-observability |
| Renderização e desempenho local | frontend-performance |
| Ergonomia e validação visual | mobile-accessibility |
| Rotas, persistência e fronteiras locais | web-code-quality |
| Runners, banco E2E e CI | testing-ci |
| Instalação e operação | syspro-erp-reports-deploy |
| Integração MCP | syspro-mcp |

Revisão canônica: engineering.config.json e engineering.lock.json, com pin npm isolado correspondente. Não editar cópias gerenciadas manualmente. A presença dos arquivos e a leitura explícita via AGENTS não demonstram descoberta automática pelo cliente; registrar observações reais por cliente antes de declarar homologação. Remover uma skill somente após mapear consumidores, migrar regras exclusivas e atualizar catálogo, rotas e cenários com evidência de paridade.
