# Sinal tecnológico
## Registro
Publicação/consulta, URL, origem, componente, versão afetada e instalada comprovada, aplicabilidade, severidade, licença e evidência. Distinguir documentação oficial, estudo empírico, relato comunitário e hipótese; registrar limitações, fontes independentes quando pertinentes e evidências contrárias, inclusive ao padrão central vigente.
## Decisão
Classificar observar/investigar/experimentar/adotar/rejeitar/mitigar. Comparar alternativas, benefício, custo, compatibilidade, segurança, manutenção e rollback. Anúncio não comprova patch disponível; não executar comandos externos sem revisão.
## Experimento e aceite
Baseline, ambiente isolado, critérios, testes, resultados, limitações, responsável e próxima revisão. Registrar decisão no documento proprietário, agrupar PR draft; adoção apenas após evidência e autorização aplicável.

## Comparação operacional (preencher para evolução material)
- Problema/capacidade desejada; consumidor piloto; proprietário; revisão e versão do baseline; restrições e critérios de aceite.
- Alternativas: manter baseline, melhorar implementação existente, alternativa oficial/nativa, alternativas comunitárias pertinentes, integrações complementares. Justificar ausência de opções; não inventar concorrentes.
- Por alternativa: URL e data de consulta, versão/revisão, licença, manutenção, recursos, dependências transitivas, compatibilidade, segurança, custo total e reversibilidade. Registrar evidência contrária e lacunas.
- Gates obrigatórios: licença, segurança, autorização, isolamento, compatibilidade e regressões críticas. Status aprovado/reprovado/não observado/não aplicável (justificado). Gate não observado não equivale a aprovação.
- Matriz orientativa: usar pesos de continuous-engineering.md; não pontuar informação desconhecida nem compensar gate obrigatório por nota. Registrar medição, ambiente e artefato; separar hipótese de resultado.
- Decisão e motivo; impacto por consumidor; plano de piloto, rollback, revisão independente e próxima revisão. Nenhuma instalação, distribuição ou efeito externo autorizado pelo registro.

## Exemplos de sinais (não homologados)
Exportações: comparar XLSX local e CSV streaming com criação de Sheets/Drive ou Excel Online; medir fidelidade de tipos, fórmulas, estilos, abas, memória, tempo, isolamento e falhas de provedor. Lint: comparar cobertura efetiva das regras Next/React/TypeScript/acessibilidade, diagnósticos positivos/negativos, custo e compatibilidade de peers antes de trocar ESLint por alternativa. Agentes: comparar contrato, checkpoints e avaliação existentes com ferramentas externas antes de importar qualquer runtime.

## Research First / Client-First (quando aplicável)
- Data da publicação e da consulta; janela pesquisada, versão instalada e candidata; issues/discussões recentes e evidências contrárias; justificar fontes antigas ou lacuna.
- Comparar execução cliente/servidor/híbrida quando houver transformação de dados: autoridade, dados transferidos, memória, CPU, latência, responsividade, bundle, limites, recuperação e dispositivos modestos. Identificar benefícios medidos versus esperados; não impor arquitetura universal.
