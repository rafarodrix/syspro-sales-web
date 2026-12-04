# NestJS
## Pré-requisitos
Identificar módulo proprietário, transporte vigente (REST/tRPC/outro), DI, contratos, versão e dependências. Não criar módulo global ou novo transporte para contornar fronteiras.
## Implementação
- Controller/router valida payload e limites, resolve contexto autenticado, chama caso de uso e mapeia DTO/erro. Não expor entidade persistida nem implementar regra comercial na borda.
- Services orientados ao caso de uso; ports/adapters explicitam dependências. Imports e exports mínimos; mapear ciclos de módulos/providers. Não usar forwardRef como correção automática de arquitetura; separar responsabilidades primeiro.
- Guards e autorização central não substituem validação de escopo da operação. Interceptors para observabilidade/redação conforme contrato, filters para erros; preservar correlation ID. Não transformar falha em sucesso.
- Validar payload externo e assinatura de webhook antes do efeito. Raw body apenas quando necessário. Limitar payload, timeout, cancelamento, retry e concorrência.
- Transação no proprietário da persistência; chamadas externas fora de locks quando possível. Idempotência persistida e reconciliação para efeitos incertos.
## Exemplo
Contrato Zod → controller → contexto autorizado → application/use case → porta de repositório → adapter existente → DTO. Não importar implementação backend no frontend. Atualizar exports e consumidores juntos.
## Validação
Testar bootstrap sem ciclos, contrato inválido, 401/403, escopo forjado, inexistência, conflito, sucesso e falha real. Testes unitários não substituem transação real descartável. Executar comandos reais do workspace e verificar grafo, build e logs redigidos.
