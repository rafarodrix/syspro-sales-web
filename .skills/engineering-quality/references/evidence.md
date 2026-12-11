# Evidência de entrega
## Plano
Confirmar HEAD, ambiente, comandos reais e critérios observáveis. Reproduzir defeito antes de corrigir quando possível. Escolher menor teste que demonstre comportamento e ampliar quando a fronteira mudar. Testes unitários para funções puras/contratos; integração descartável para autorização real, constraints, concorrência e rollback; E2E para interação e fluxos críticos.
## Execução
Fixtures sintéticas independentes. Testar sucesso, falha, limite, negativa, regressão e ausência de efeitos. Não substituir controle testado por mock permissivo. Em Playwright, preferir locators por papel/nome, labels e identificadores estáveis; asserts que aguardam condição observável, sem sleeps arbitrários. Isolar sessão, banco, ordem e estado dos testes; traces e screenshots em falha sem dados sensíveis. Vitest e outros runners conforme versão instalada; fake clock para retry quando adequado.
## Gates e CI
Local First para toolkit privado; preservar lint, typecheck, testes, integração, segurança e build aplicáveis. Draft agrupa mudanças e evita execução prematura conforme política. Skipped, falha de billing, ausência de runner e scanner sem achado não são aprovação. Não reduzir cobertura para passar. Scanners e grafo complementam testes; investigar consumidores dinâmicos antes de remover código. Revisão independente para mudanças sensíveis; recuperação viável antes de release.
## Registro
SHA, ambiente/versões, comando, código de saída, aprovados/falhos/skipped, duração e lacuna. Diferenciar código escrito, execução, homologação e deploy. Medir baseline e resultado de requests, SQL, CPU/RAM, bundle, contexto ou custo conforme objetivo. Comparar avaliações com/sem skill com mesma revisão, modelo, versão, ferramentas, ambiente, orçamento e fixtures; registrar referências efetivamente lidas e métricas observadas. Sem runtime, avaliação pendente.
Fonte: [Playwright Best Practices](https://playwright.dev/docs/best-practices).

## Evidência de deploy e regressão
Registrar separadamente build, instalação, upgrade, backup verificado, restore ensaiado, journal, health, smoke autenticado, integração externa real e recuperação de falha. Sucesso de um não implica sucesso dos demais. Logs sem etapas não provam billing nem falha de teste; classificar como desconhecido até evidência. Exceção administrativa de merge não é aprovação técnica, não altera gates automaticamente e não autoriza deploy. Regressões corrigidas por mudança de privilégio exigem teste positivo da consulta completa e negativo de dados protegidos, com a role efetiva.

## Inventário e runners
- Declarar entrypoints externos reais (Docker/Compose, scripts de setup/upgrade, tarefas CLI, rotas por convenção e smoke tests), com origem e consumidor verificável. Não apagar infraestrutura para zerar scanner, nem ignorar famílias indiscriminadamente; revisar importações transitivas e dependências antes da remoção. Confirmar instalação limpa e auditoria após alterar lockfile.
- Quando Node Test Runner e Vitest coexistirem, separar descoberta por runner e garantir que o comando agregado e CI executem ambos. Excluir arquivos do runner incorreto não pode reduzir cobertura; registrar contagens separadas, falhas e skips. Um TAP aprovado com erro de descoberta no outro runner não é gate aprovado.

## Estratégia de Testing/QA orientada a risco
- Distribuir testes pelo menor nível capaz de provar o requisito: funções puras, contrato, integração real descartável e E2E para jornadas críticas. A pirâmide é heurística, não proporção fixa. Evitar duplicar asserts sem novo risco coberto; preservar testes de borda, negativas e invariantes.
- Mapear risco e requisito ao teste, fixture, runner e evidência. Para fórmulas, unidades e cálculos, usar vetores independentes do algoritmo, limites, propriedades e tolerâncias justificadas. Property-based/mutation testing são candidatos quando bugs escapam da suíte; não instalar sem medir ganho. Cobertura de linhas não prova correção.
- Flaky: registrar primeira falha, tentativas, ambiente, seed e causa; retry não converte instabilidade em aprovação. Quarentena excepcional com responsável, prazo e controle compensatório, nunca desabilitar gate crítico silenciosamente.
- Medir tempo de feedback e falhas por camada; paralelizar apenas com isolamento. Testes visuais e de contrato não substituem testes de dados, autorização, concorrência e recuperação reais. Revisar mocks e comparar comportamento do consumidor, não só implementação.
Fonte complementar: https://martinfowler.com/articles/practical-test-pyramid.html ; https://playwright.dev/docs/best-practices . Investigar runner e contexto antes de escolher estratégia.
