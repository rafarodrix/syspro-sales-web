# API e contrato
## Gatilho
Endpoint, comando ou alteração de contrato.
## Pré-requisitos e fontes de verdade
Consumidores, transporte, schema, proprietário da persistência, autoridade e limites.
Consultar skill proprietária e versões instaladas; adaptar ao contrato real.
## Procedimento
Validar entrada/saída; resolver identidade/escopo; handler fino → caso de uso → adapter → DTO; transação no proprietário; mapear erros; atualizar exports e clientes; I/O externo fora de locks quando possível.
## Exemplo conceitual
Exemplo: PATCH distingue ausente/null; comando de transição verifica estado/versão e idempotência conforme domínio.
## Antipadrões
Entidade ORM exposta, autorização client-side, múltiplos POSTs para efeito atômico, HTTP interno sem necessidade.
## Testes e aceite
Testar inválido, anônimo, proibido, inexistente, conflito, sucesso, erro real e rollback quando houver escrita.
## Evidência
Registrar SHA, ambiente, comandos, casos aprovados/falhos e limites. Não declarar execução inexistente nem autorizar produção.
