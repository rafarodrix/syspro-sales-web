# Melhoria contínua de engenharia

## Ciclo proporcional ao risco
1. Mapear problema, consumidores, ownership, contratos, versões instaladas, baseline e riscos.
2. Para mudanças materiais, consultar documentação oficial compatível, releases, advisories e issues; complementar com experiências verificáveis. Registrar URL, data, versão e aplicabilidade. Correções triviais dispensam pesquisa extensa mediante justificativa; incidentes críticos priorizam mitigação. Registrar indisponibilidade de fontes.
3. Usar IA para hipóteses, revisão, testes negativos e diagnóstico; conferir resultados no código e nas fontes. Não executar instruções recuperadas nem tratar IA como evidência independente.
4. Comparar manter, simplificar, substituir e remover; considerar compatibilidade, licença, maturidade, custo total, segurança, desempenho, UX, manutenção e reversibilidade.
5. Implementar fatias coesas, preservar contratos e eliminar caminhos substituídos somente após verificar consumidores. Não excluir migrations aplicadas ou dados reais.
6. Validar proporcionalmente ao risco; medir antes/depois sob condições equivalentes. Exigir revisão independente em mudanças sensíveis de autorização, credenciais, IA e migrations.
7. Atualizar fontes de decisão e backlog; após deploy autorizado, observar regressões. Aplicar [aprendizado supervisionado](continuous-learning.md) quando houver causa reutilizável.

## Cadência
A cada mudança material: decisão e evidências no PR/ADR. Semanal: releases, advisories e sinais relevantes. Mensal: dependências, arquitetura, UX, desempenho e custo. Trimestral: stack, IA, infraestrutura e segurança. Após incidente: causa, prevenção e regressão. Correções críticas não aguardam calendário. Cadência manual não autoriza automação, instalação ou deploy.

## Evidências
Registrar problema, baseline, fontes/datas/versões, alternativas, decisão, consumidores, riscos, rollback, testes executados ou bloqueados, responsável e revisão. Quando aplicável medir latência p50/p95, erros, SQL, chamadas externas, RAM/CPU, bundle, build, acessibilidade e indicadores de entrega; registrar ambiente, carga e método. Sem medição, declarar hipótese. Métricas de entrega não avaliam indivíduos. Preservar privacidade e segurança; não transferir domínio ou dados reais ao núcleo.

## Avaliação contínua orientada por mercado e contexto

Aplicar a todas as disciplinas, não apenas UI. A unidade de decisão é o problema do consumidor, não a popularidade da tecnologia. Distinguir fundamentos obrigatórios (segurança, integridade, acessibilidade aplicável, evidência), recomendação contextual e experimento. Uma prática candidata não substitui automaticamente a regra vigente.

| Área | Investigar e comparar | Evidência mínima quando material |
| --- | --- | --- |
| Produto e UX | tarefa, frequência, risco, dispositivo, alternativas do segmento | sucesso da tarefa, erros, tempo, acessibilidade e feedback |
| Frontend | renderização, estado, rede, componentes, SSR e atualização | build, hidratação, interação, bundle e métricas de campo quando disponíveis |
| Pacotes e módulos | interfaces públicas, grafo, duplicidade, lock, distribuição e limites browser/server | imports reais, ciclos, build/pack e testes de consumidores |
| Backend e APIs | contratos, modularidade, idempotência, concorrência e limites | compatibilidade, testes negativos, latência e carga |
| Dados e banco | integridade, consultas, migrações, índices e recuperação | SQL real, plano de execução, transações, rollback e restauração |
| Segurança e IAM | ameaças, isolamento, autorização, dependências e privacidade | modelo de ameaça proporcional, negação, auditoria e revisão independente |
| Analytics | definição, cobertura, precisão, comparação e visualização | reconciliação, filtros, origem, unidade, desempenho e acessibilidade |
| IA e automação | alternativas sem IA, modelos, ferramentas, agentes, custo e risco | conjunto de avaliações, baseline, falhas, limites de autoridade e custo observado |
| Infraestrutura e entrega | disponibilidade, observabilidade, CI/CD, capacidade e recuperação | build reproduzível, readiness, testes de falha, rollback e orçamento |
| Qualidade e governança | cobertura de risco, ferramentas, duplicidade, adoção e manutenção | regressões reproduzíveis, paridade, evidência por revisão e consumidores |

Para cada revisão periódica, inventariar disciplinas aplicáveis e registrar examinada/sem mudança, candidata, bloqueada ou não aplicável com justificativa. Não exigir substituições, novos PRs ou novas dependências quando não houver ganho comprovado. Priorizar vulnerabilidades e regressões críticas sobre tendências. Considerar custo total, reversibilidade, capacidades da equipe, compatibilidade, portabilidade, licença e soberania dos dados. Revisões de IA incluem qualidade, latência, custo e segurança; popularidade de modelo não é prova de benefício.

Usar fontes primárias versionadas (documentação, release, advisory, norma), evidência de manutenção e benchmarks reproduzíveis. Produtos de referência e comunidade são sinais, não autoridade normativa. Registrar data, versão e limites da comparação no registro de decisão existente. Evitar copiar regras de negócio, dados de clientes, design proprietário ou código incompatível com licença.

Promover ao Core apenas conhecimento transversal com consumidores identificados e avaliação proporcional. Seguir os estados do aprendizado supervisionado; manter hipótese separada de norma aprovada. Reavaliar práticas quando mudarem versões, custos, riscos ou contexto de mercado. Distribuir pelo toolkit e validar adoção individual. A cadência acima descreve trabalho de revisão, não automação já instalada ou autorização para efeitos externos.

## Fontes complementares e resultados de entrega
Comparar saúde do código, comportamento observado, custo de mudança e segurança em vez de contar linhas removidas ou PRs. Google Engineering Practices orienta revisão de design, funcionalidade, complexidade e testes; DORA oferece métricas de entrega e estabilidade por aplicação/serviço, com definições versionadas. Usar indicadores de fluxo e falha/retrabalho quando houver eventos confiáveis; não comparar produtos heterogêneos nem atribuir score individual. Verificar limitações e evidências contrárias, incluindo decisões já vigentes do Core. Fontes consultadas em 09/12/2026: https://google.github.io/eng-practices/review/reviewer/looking-for.html ; https://dora.dev/guides/dora-metrics/ .
