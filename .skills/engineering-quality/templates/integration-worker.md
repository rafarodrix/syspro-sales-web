# Integração e worker
## Gatilho
Webhook, polling, job ou efeito externo.
## Pré-requisitos e fontes de verdade
Contrato/provedor, escopo, segredo, estado persistido, idempotência, limites e necessidade de runtime.
Consultar skill proprietária e versões instaladas; adaptar ao contrato real.
## Procedimento
Validar assinatura/entrada; persistir recebimento quando necessário; deduplicar; lease se necessário; timeout/cancelamento; retry limitado com jitter; confirmar efeito antes de checkpoint; reconciliar efeito incerto; logs redigidos.
## Exemplo conceitual
Exemplo: evento duplicado encontra chave persistida; falha transitória reagenda; permanente termina com diagnóstico.
## Antipadrões
Retry infinito, ACK prematuro, fila sem limite, efeito incerto repetido, serviço extra sem necessidade.
## Testes e aceite
Testar replay, corrida, restart, revogação, timeout, 429, falha permanente e recuperação; fake clock quando aplicável.
## Evidência
Registrar SHA, ambiente, comandos, casos aprovados/falhos e limites. Não declarar execução inexistente nem autorizar produção.

## Interface de acompanhamento
Distinguir autorização de credencial, disponibilidade do provedor, fila, execução, última persistência e cobertura. Não inferir sucesso de importação a partir de credencial cadastrada ou job solicitado. Exibir erro sanitizado e horário real; distinguir itens reprocessados de novos. Polling com cancelamento, visibilidade, ausência de sobreposição e limite; não manter loop de polling desnecessário. Revogação com confirmação, autorização e contrato de preservação/exclusão explícito.
