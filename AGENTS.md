<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# SysproERP Reports — regras do projeto

Aplicação web **local** de consulta de vendas do Syspro ERP (Next.js 16 + Prisma 7 + Better Auth + SQLite). Produto: `SysproERP Reports`.

## Skills do projeto (carregar ANTES de tarefas relacionadas)
Este repo versiona skills próprias em `.skills/` (formato SKILL.md). Consulte-as conforme o tema:

- **`.skills/syspro-erp-reports/SKILL.md`** — arquitetura, estrutura, comandos e **armadilhas** do app. Leia antes de QUALQUER mudança de código.
- **`.skills/syspro-api-exporta/SKILL.md`** — API de exportação do Syspro: URLs (com/sem IIS), datas DD/MM/AAAA, rotas, campos. Consulte ao mexer em consultas.
- **`.skills/syspro-reports-design-system/SKILL.md`** — identidade e componentes locais em alterações de UI; consultar docs/design-system.md.
- **`.skills/syspro-erp-reports-deploy/SKILL.md`** — instalar/atualizar o app no servidor do cliente (PM2 + standalone + .env de produção).
- **`.skills/syspro-mcp/SKILL.md`** — conectar o MCP do Syspro (endpoint `/syspro` :3333, auth Bearer GUID) ao Hermes/Grok/ChatGPT; guia completo em `.skills/syspro-mcp/guia-configuracao.md`.

## Referências técnicas locais — sob demanda
- Alteração de rotas, persistência ou fronteiras: [arquitetura local](.skills/syspro-erp-reports/references/architecture-local.md).
- Renderização, bundle ou consultas analíticas: [performance](.skills/syspro-erp-reports/references/frontend-performance.md).
- Layout adaptativo e ergonomia: [mobile e acessibilidade](.skills/syspro-reports-design-system/references/mobile-accessibility.md).
- Runners, fixtures, E2E e CI: [testes locais](.skills/syspro-erp-reports/references/testing-ci.md).
- Cache, concorrência Syspro e operação: [escalabilidade e observabilidade](.skills/syspro-erp-reports/references/scalability-observability.md).

Estas referências não são skills independentes. Carregue somente as pertinentes; preserve as duas skills gerenciadas e as cinco especializações locais.

## Regras rápidas
- **Navegador nunca chama a API do Syspro** — sempre via backend (`app/api/*`), que filtra por `empresa_codigo`.
- **Multi-empresa por usuário**: cada usuário vê só os CNPJs em `UserEmpresa`; admin vê tudo.
- Datas para a API do Syspro: **DD/MM/AAAA** (nunca ISO/AAAA-MM-DD) — input date converte com split `[a,m,d]`.
- Valide com `npx tsc --noEmit` e `npm run build` antes de declarar pronto; teste o fluxo real (login + consulta).
- Ignore o ruído de tipo de node_modules que aparece quando o lint roda por arquivo isolado; o check do projeto é o que vale.
- Alterações visuais precisam passar pelo projeto Playwright `mobile` em 390×844.

## Engineering Core — Local First
Carregar `engineering-governance` para decisão transversal, escopo, branches ou adoção de tecnologia; `engineering-quality` para implementação, diagnóstico ou validação técnica. Combinar somente quando ambas as responsabilidades ocorrerem. Consulta factual de domínio isolada não exige as duas; carregar referências específicas sob demanda, sem percorrer todo o catálogo. A descoberta automática de `.skills/` depende do cliente: se não comprovada, usar leitura explícita e registrar a diferença. Engineering Core é a referência normativa transversal de UI/UX, acessibilidade e qualidade; aplicar o perfil analytics-reporting. Preservar regras específicas do Reports, identidade e arquitetura local. Usar `syspro-reports-design-system` como implementação local, não como padrão concorrente. Inventariar consumidores de cada primitiva antes de alterações e validar todas as rotas afetadas, conforme docs/ui-consolidation.md. Não editar cópias gerenciadas. Executar npm run engineering:install e npm run engineering:validate; antes de revisão, engineering:validate:full em ambiente descartável. Não tratar validação local como aprovação remota. Catálogo em docs/engineering-catalog.md.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
