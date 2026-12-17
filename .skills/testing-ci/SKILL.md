---
name: testing-ci
description: Use ao modificar runners, fixtures, banco E2E, migrations de teste ou workflow do Reports; para evidência genérica use Engineering Quality.
---

# Testes e CI

- Unitários ficam próximos do domínio e não dependem da rede Syspro.
- E2E usa `e2e.db`, nunca `dev.db`; o webServer cria o arquivo SQLite vazio, aplica migrations e seed idempotente antes de iniciar.
- Separe projetos visitante e autenticado. Testes de login não podem herdar `storageState`.
- Aplicar [Playwright](../engineering-quality/references/profiles/playwright.md) e [evidências](../engineering-quality/references/evidence.md) para locators, isolamento, regressões e registro; preservar a configuração local.
- O projeto mobile verifica overflow, console, navegação e alvos essenciais de 44 px; mudanças touch exigem também a cobertura de viewport amplo quando disponível.
- CI mantém um único workflow canônico com install, migrations, check, cobertura crítica, build e E2E.

Antes de declarar pronto, rode `npm run check`, `npm run build` e `npm run test:e2e` em ambiente isolado. Engenharia local: `npm run engineering:validate` antes da revisão. Não confundir E2E ignorado com aprovação.
