# Backup e recuperação do Reports

O instalador gera um backup consistente antes das migrations. O processo de produção gera outro ao iniciar e a cada 24 horas; falhas são registradas no log e a tentativa é repetida na próxima hora.

- DATABASE_URL deve identificar o arquivo SQLite da instalação.
- SYSPRO_BACKUP_DIR: diretório opcional (padrão: backups ao lado do banco). Configure ACL exclusiva da conta do serviço e administradores no Windows.
- SYSPRO_BACKUP_RETENTION_DAYS: 30 por padrão, entre 7 e 3650.
- O diretório deve ficar fora de public e de qualquer raiz servida por HTTP. Configure cópia externa protegida; backup no mesmo disco não protege contra perda do disco.
- Preserve SYSPRO_CREDENTIAL_KEY e BETTER_AUTH_SECRET em armazenamento seguro separado. Backups anteriores à contração podem conter credenciais em claro.

## Backup manual

Na raiz da instalação, execute `node scripts/backup-sqlite.cjs --required`. Confirme código de saída zero e arquivo final .backup.sqlite.

## Recuperação

1. Pare o processo PM2 do Reports e qualquer outro processo que acesse o banco.
2. Identifique o caminho efetivo de DATABASE_URL. Preserve o banco atual e arquivos -wal/-shm em diretório de quarentena; não os misture com o backup restaurado.
3. Valide o backup selecionado com SQLite integrity_check. Copie o arquivo para o caminho efetivo do banco, mantendo a cópia de segurança original intacta.
4. Restaure a configuração e chave correspondentes. Use a versão da aplicação compatível com o esquema restaurado; não inicie automaticamente uma versão incompatível.
5. Valide migrations, login, consultas e credenciais em instalação isolada antes de reabrir o acesso.

## Contração de credenciais

Com serviço parado e backup verificado, execute `npx tsx --env-file=.env prisma/contrair-credenciais.ts`. Somente após sucesso, defina SYSPRO_MIGRATION_CONFIRMED=yes e repita com --apply. A operação é transacional e idempotente. A coluna antiga permanece apenas para permitir migração dos bancos ainda não atualizados; o runtime não usa seu valor.

A eliminação física da coluna exige confirmar a migração de todas as instalações e remover todos os consumidores. Não execute DROP COLUMN manualmente.
