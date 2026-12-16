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

## Estrutura por módulo
Usar convenções Nest CLI: customers.module.ts, customers.controller.ts, customers.service.ts, customers.service.spec.ts; DTOs como create-customer.dto.ts quando DTO de classe for utilizado. Em módulos complexos, application/, domain/, infrastructure/ e transport/ opcionais; manter DI e exports explícitos, não criar interfaces/adapters sem fronteira real. Respeitar main.ts, configuração do CLI, paths de monorepo e descoberta do runner. Exemplo: src/modules/customers/customers.module.ts com controller e service locais, repository apenas quando necessário. Testar bootstrap, ciclos, DI e contrato. Referências: https://docs.nestjs.com/modules ; https://docs.nestjs.com/cli/usages .

## Perfil API independente ou monorepo com Next
Nest standalone mantém src/main.ts, app.module.ts e módulos por domínio; monorepo pode usar apps/api e apps/web com packages/contracts apenas quando compartilhamento real justificar. Nest é autoridade de autorização operacional, transações e persistência das capacidades que possui. Next não importa módulos/providers/entidades ORM nem escreve diretamente nesses dados. REST, tRPC ou outro transporte existente permanece; DTO e schema compartilhados são neutros, com validação no servidor. Configuração, segredos, build, health, migrations e lifecycle separados por aplicação; contratos compatíveis durante rollout. Testar integração real e indisponibilidade entre aplicações; não criar BFF obrigatório nem duplicar auth.
