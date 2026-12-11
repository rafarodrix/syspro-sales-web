# Engenharia de dados
## Fronteira
Distinguir dados de origem, normalização, registros de domínio, projeções analíticas e exportação. Proprietário e consumidores explícitos; contrato de schema, identidade, unidade, granularidade, fuso, cobertura, vigência, qualidade, retenção e classificação de acesso. Não criar lake, warehouse ou broker por moda.
## Pipeline e qualidade
- Preservar origem, versão, identificador e transformação quando permitido; separar dado medido, estimado, calculado e ausente. Null, zero, atraso, erro e dado parcial não são equivalentes.
- Validar tipos, ranges do domínio, chaves, unicidade, integridade referencial, completude, atualização e reconciliação com origem. Testes de distribuição e volume são sinais, não autorização para descartar registros válidos.
- Processamento incremental idempotente: registrar pendências recuperáveis, checkpoint transacional, replay seletivo, ordenação e concorrência; preservar correções e histórico. Reutilizar [operações](operations.md) e perfil de banco instalado. Definir política de eventos tardios, duplicados e mudança de schema; evitar overwrite silencioso.
- Linhagem: registrar conjunto de entrada/saída, transformação/versão, execução, janela, resultado e falhas, sem dados sensíveis nos logs. OpenLineage é referência de interoperabilidade, não serviço obrigatório. Manter histórico conforme finalidade e direito de exclusão; não perpetuar dados pessoais em snapshots.
- Reconciliar métricas, detalhes e exportações usando [analytics](analytics.md). Definir orçamento de atraso e tolerância por domínio, não thresholds universais.
## Aceite
Fixtures de duplicação, atraso, falha parcial, mudança de unidade, valor ausente, schema incompatível, reprocessamento, isolamento entre titulares e correção histórica. Testar SQL/constraints em banco descartável e medir volume realista, custo e recuperação. Dados de teste sintéticos ou autorizados e minimizados. Fontes: https://openlineage.io/docs/spec/ ; https://www.nature.com/articles/sdata201618 (FAIR, princípios de procedência e reutilização, não obrigação de tornar dados privados públicos).
