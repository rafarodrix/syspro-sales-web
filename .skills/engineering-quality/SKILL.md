---
name: engineering-quality
description: Use para implementar, investigar defeitos, revisar código, testar e verificar segurança, frontend, backend, dados, integrações e infraestrutura; não usar para consulta de domínio isolada ou decisão documental sem verificação técnica; não autoriza produção.
---
# Qualidade de engenharia
## Antes de implementar
Identifique comportamento esperado, fronteira, consumidores, versões instaladas e riscos. Leia AGENTS e a skill proprietária do produto. Não deduza que uma tecnologia existe por estar neste catálogo. Reproduza defeitos, estabeleça critérios observáveis e fixtures sintéticas. Não invente resultados nem substitua controles reais por mocks permissivos.
Para defeitos, separar sintoma, hipótese, reprodução e causa comprovada. Preferir regressão que falhe antes da correção e passe depois; se reprodução não for possível, registrar limitação e não declarar causa confirmada. Não mascarar falhas com retry, fallback ou enfraquecimento de validação. Para alteração material, confrontar requisitos e diff com os critérios de aceite e encaminhar expansão de escopo à Governance.
## Roteamento obrigatório
Consulte o [índice por disciplina](references/index.md) somente quando a fronteira não estiver clara. Antes de editar, carregue a referência correspondente e os fundamentos obrigatórios; não percorra todos os perfis.
- Testes, revisão e CI: [evidências](references/evidence.md); [Vitest](references/profiles/vitest.md) e [Playwright](references/profiles/playwright.md) conforme runner instalado.
- Identidade, autorização, dados protegidos ou credenciais: [índice segurança](references/security.md), [fundamentos](references/security/foundations.md), capítulos pertinentes e [teste de autorização](templates/authorization-test.md); [Better Auth](references/profiles/better-auth.md) quando instalado.
- Dashboards, gráficos, métricas e séries temporais: [analytics](references/analytics.md) e [template de dashboard](templates/analytics-dashboard.md); preservar contratos e evidências de domínio.
- Frontend: [engenharia frontend](references/frontend.md). Interface: [índice UX](references/ui.md) e referências pertinentes (fundamentos obrigatórios) e, se React/Next instalado, [perfil frontend](references/profiles/nextjs.md). Escolha [página](templates/page.md), [formulário](templates/form.md) ou [tabela](templates/data-table.md).
- Backend: [engenharia backend](references/backend.md). APIs: [contrato](templates/api-contract.md); NestJS instalado exige [perfil NestJS](references/profiles/nestjs.md). APIs protegidas exigem também fundamentos de segurança e capítulos pertinentes.
- Contratos, DTOs, schemas e fronteiras TypeScript: [TypeScript/Zod](references/profiles/typescript-zod.md) conforme stack instalada.
- Pipelines, contratos e qualidade de dados: [engenharia de dados](references/data-engineering.md).
- Modelagem relacional, constraints e concorrência: [Database Engineering](references/database-engineering.md); [Firebird](references/profiles/firebird.md) quando instalado.
- Persistência: carregar [PostgreSQL](references/profiles/postgresql.md) quando for o banco e o perfil do ORM instalado: [Drizzle](references/profiles/drizzle.md) ou [Prisma](references/profiles/prisma.md).
- Worker/webhook: [índice operação](references/operations.md), [integrações](references/operations/integrations.md) e [worker](templates/integration-worker.md).
- Build/container/release: [índice operação](references/operations.md), [deploy/recuperação](references/operations/deployment-recovery.md), capítulos pertinentes e [Docker](references/profiles/docker.md), se aplicável; [template de atualização](templates/compose-upgrade.md) para upgrades automatizados.
- Computação no cliente, exportações e Web Workers: [Client Computing](references/frontend.md#client-computing--engenharia-de-execução-no-dispositivo), com política de execução da governança e qualificação de build real.
## Gates
Execute checks proporcionais localmente; agrupe em draft e preserve proteções remotas. Teste sucesso, falha, limites, regressão e autorização negativa. Integração real exige ambiente descartável. Separe código escrito, teste executado, homologação e deploy. Billing, skipped e revisão visual não equivalem a aprovação. Registre SHA, ambiente, comandos, resultados e bloqueios. Não instalar dependências, expor segredos ou executar produção sem autorização. Antes de concluir, revise consumidores, links, duplicações e riscos.

## UI adaptativa
Mudança de tema, tokens, navegação mobile ou PWA exige [fundamentos UX](references/ui/foundations.md), [Design System](references/ui/design-system.md), referências específicas do [índice UX](references/ui.md) e perfil frontend aplicável; teste matriz de temas e responsividade, e revise segurança do cache/isolamento quando houver instalação. A regra central não substitui identidade nem skill de domínio. Registrar evidência de homologação real separadamente de código, teste simulado e auditoria estática.
