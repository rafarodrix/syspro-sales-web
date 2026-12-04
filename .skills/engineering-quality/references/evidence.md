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
