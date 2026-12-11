# Decisão explícita e cache assíncrono
- Uma linha retornada por consulta de permissão não comprova concessão: exigir decisão explicitamente verdadeira, negar ausência, false, null e erro. Distinguir recurso ausente em escopo autorizado de escopo negado sem revelar existência protegida.
- Cache e requisições em voo devem respeitar identidade, escopo e geração. Ao trocar usuário, revogar ou invalidar, impedir que resposta antiga repovoe cache, substitua UI ou remova requisição nova. Testar troca A→B e logout/login antes de resolver promessa A; testar invalidação e nova requisição em paralelo. Não depender somente de limpar Map; autorização server-side continua obrigatória.
- Falso positivo de scanner exige verificação de procedência e valor. Preferir fingerprint histórico ou regra estrita por campo/path e formato gerado; não liberar todo arquivo, classe de segredo ou string hexadecimal. Preservar detecção de credencial real e revisar exceção após atualização.

## Consolidação de adaptadores autorizados
Reusar resolução de identidade, contexto e autorização server-side existente em rotas equivalentes; manter permissão específica, negação por padrão, limite de bytes, schema, respostas e ausência de efeitos em negativa. Operações de troca de contexto não exigem necessariamente contexto ativo anterior; verificar acesso ao destino sem confiar no ID fornecido. Não unificar permissões distintas por similaridade textual. Testar anônimo, escopo inválido, escalada de papel, revogação, payload e sucesso com o contrato real.

