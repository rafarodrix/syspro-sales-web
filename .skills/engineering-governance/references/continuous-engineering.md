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
