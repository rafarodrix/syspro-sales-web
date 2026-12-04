# Migração de servidores Syspro

Estado: expansão do schema e utilitário de migração; consumidores ainda não migrados. Não executar em produção como implantação isolada.

1. Parar todos os escritores, realizar backup consistente do SQLite (incluindo WAL quando aplicável) e testar restauração.
2. Configurar DATABASE_URL explicitamente e uma chave aleatória de 32 bytes em hexadecimal em SYSPRO_CREDENTIAL_KEY. Guardar a chave em armazenamento seguro separado do banco; sua perda impede a recuperação dos tokens.
3. Em cópia de homologação, executar prisma generate e prisma migrate deploy.
4. Executar npm run servers:preflight. Resolver origens inválidas, conflitos e autenticação parcial antes de prosseguir. Nenhum token será exibido.
5. Somente após confirmar backup e parada dos escritores, configurar SYSPRO_MIGRATION_CONFIRMED=yes e executar npm run servers:migrate. O utilitário é transacional e pode ser repetido enquanto as configurações originais não mudarem. Não sobrescreve credenciais existentes divergentes.
6. Validar vínculos, testes de conexão e equivalência das consultas antes de trocar consumidores e remover campos antigos.

A fase de expansão preserva os dados antigos exclusivamente para migração e rollback. Não é uma arquitetura de fallback. Não reabrir escritores antigos após a migração sem concluir a troca dos consumidores; alterações posteriores podem tornar os vínculos inconsistentes. A fase de contração, integração da criptografia nas rotas e rotação de chave ainda está pendente.

A chave não deve ser registrada em logs, comandos versionados, imagens Docker ou banco. AES-256-GCM usa nonce aleatório, autenticação e AAD vinculada ao ID do servidor. O envelope v1 não é um mecanismo de rotação automática.
