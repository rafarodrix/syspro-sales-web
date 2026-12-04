---
name: engineering-quality
description: Use para revisão, implementação verificável, segurança, frontend, backend, dados, integrações e infraestrutura; não autoriza produção.
---
# Qualidade de engenharia
## Antes de implementar
Identifique comportamento esperado, fronteira, consumidores, versões instaladas e riscos. Leia AGENTS e a skill proprietária do produto. Não deduza que uma tecnologia existe por estar neste catálogo. Reproduza defeitos, estabeleça critérios observáveis e fixtures sintéticas. Não invente resultados nem substitua controles reais por mocks permissivos.
## Roteamento obrigatório
Carregue a referência correspondente antes de editar a fronteira:
- Testes, revisão e CI: [evidências](references/evidence.md); [Vitest](references/profiles/vitest.md) e [Playwright](references/profiles/playwright.md) conforme runner instalado.
- Identidade, autorização, dados protegidos ou credenciais: [segurança](references/security.md) e [teste de autorização](templates/authorization-test.md); [Better Auth](references/profiles/better-auth.md) quando instalado.
- Dashboards, gráficos, métricas e séries temporais: [analytics](references/analytics.md) e [template de dashboard](templates/analytics-dashboard.md); preservar contratos e evidências de domínio.
- Interface: [UX](references/ui.md) e, se React/Next instalado, [perfil frontend](references/profiles/nextjs.md). Escolha [página](templates/page.md), [formulário](templates/form.md) ou [tabela](templates/data-table.md).
- APIs: [contrato](templates/api-contract.md); NestJS instalado exige [perfil NestJS](references/profiles/nestjs.md). APIs protegidas exigem também segurança.
- Contratos, DTOs, schemas e fronteiras TypeScript: [TypeScript/Zod](references/profiles/typescript-zod.md) conforme stack instalada.
- Persistência: carregar [PostgreSQL](references/profiles/postgresql.md) quando for o banco e o perfil do ORM instalado: [Drizzle](references/profiles/drizzle.md) ou [Prisma](references/profiles/prisma.md).
- Worker/webhook: [operação](references/operations.md) e [worker](templates/integration-worker.md).
- Build/container/release: [operação](references/operations.md) e [Docker](references/profiles/docker.md), se aplicável; [template de atualização](templates/compose-upgrade.md) para upgrades automatizados.
## Gates
Execute checks proporcionais localmente; agrupe em draft e preserve proteções remotas. Teste sucesso, falha, limites, regressão e autorização negativa. Integração real exige ambiente descartável. Separe código escrito, teste executado, homologação e deploy. Billing, skipped e revisão visual não equivalem a aprovação. Registre SHA, ambiente, comandos, resultados e bloqueios. Não instalar dependências, expor segredos ou executar produção sem autorização. Antes de concluir, revise consumidores, links, duplicações e riscos.

## UI adaptativa
Mudança de tema, tokens, navegação mobile ou PWA exige referência UX e perfil frontend aplicável; teste matriz de temas e responsividade, e revise segurança do cache/isolamento quando houver instalação. A regra central não substitui identidade nem skill de domínio. Registrar evidência de homologação real separadamente de código, teste simulado e auditoria estática.
