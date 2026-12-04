# Template — atualização automatizada via Compose
- Inventário: revisão, targets, serviços, escritores, banco e versão, volumes, secrets, rede e recursos.
- Autoridade: autorização de promoção separada de merge; ambiente descartável para qualificação.
- Preflight: manifesto, journal/prefixo imutável, capacidade de backup, compatibilidade de versões.
- Coordenação: lock exclusivo, impedir novas escritas, drenar sessões, confirmar ausência de escritores e transações pendentes; recuperação de estado após interrupção.
- Backup: dados, roles, segredos, integridade, proteção, retenção, cópia externa, restore isolado.
- Migration: somente pendentes, transação/lock conforme ferramenta, sem modificar histórico.
- Verificação: schema, journal, ACL por operação, credenciais, smoke autenticado; liberar runtime apenas se consistente.
- Falha: não apagar volumes, não conceder acesso amplo, não forçar journal; procedimento de recuperação e rollback compatível.
- Aceite: instalação limpa, upgrade de versão publicada, repetição idempotente, falha antes/depois de backup, interrupção, concorrência, restore e smoke. Registrar resultados por SHA; não inferir aprovação.
