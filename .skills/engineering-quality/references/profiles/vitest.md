# Vitest
Confirmar runner, configuração, workspaces, ambiente e scripts. Escolher teste que prova comportamento; regressão deve falhar antes da correção quando reproduzível.
- Arrange/act/assert com fixtures independentes, casos positivos/negativos/limites. Testar invariantes e saída, não copiar implementação em asserts.
- Mock apenas fronteira externa que não é objeto do teste; restaurar mocks, timers e estado entre casos. Fake timers para retry/timeout e relógio determinístico; testar ordem e efeitos assíncronos sem sleep real.
- Não mockar autorização, transação ou constraint cuja garantia se pretende provar. Banco descartável com conexões independentes para concorrência; não usar credenciais reais.
- Cobertura indica caminhos executados, não correção. Não diminuir thresholds ou ignorar testes para aprovar; investigar flakiness e recursos compartilhados.
Aceite: comando real, contagem pass/fail/skipped, código de saída, versão, SHA e lacunas; executar testes relacionados e ampliar conforme risco.
Fontes: [Mocking](https://vitest.dev/guide/mocking), [Timers](https://vitest.dev/guide/mocking/timers), [Testing in Practice](https://vitest.dev/guide/learn/testing-in-practice). Confirmar versão.
