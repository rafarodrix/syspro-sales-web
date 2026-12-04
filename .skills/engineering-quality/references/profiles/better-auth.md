# Better Auth e sessões
## Descoberta
Confirmar versão instalada, adapter, configuração, cookies, origem pública, proxy, autoridade de sessão, plugins e consumidores. Ler documentação correspondente; não presumir que opções atuais existam na versão local.
## Procedimento
- Manter identidade central e autorização de domínio independente da sessão. Cookie-cache é otimização com janela de validade; operações sensíveis e revogação exigem autoridade conforme política local. Não tratar cache como prova de permissão.
- Verificar URL pública, callback, trusted origins explícitas, cookies e headers do proxy confiável. Não desativar origin/CSRF checks para resolver erro. Não confiar em forwarded headers arbitrários.
- Separar sessão ausente/revogada de timeout, 5xx e resposta inválida. Falha indisponível bloqueia acesso protegido, sem logout destrutivo automático quando o contrato distingue os estados.
- OAuth/OIDC: preservar state/PKCE/nonce conforme fluxo, callback registrado, validação de issuer/audience/assinatura/expiração. Usar implementação do provedor, não protocolo artesanal. Verificar vínculo de conta e identidade do usuário; email sozinho não prova autorização.
- Segredos segregados, configuração write-only quando aplicável, logs sem cookies/tokens. Não copiar credenciais de produção para fixtures.
## Diagnóstico e aceite
Reproduzir callback, troca de escopo, expiração, cache obsoleto, revogação, falha upstream e login anônimo. Testar acesso direto à API e efeito negado; validar proxy/cookies em ambiente autorizado. Confirmar atualização/rollback sem invalidar contas inadvertidamente. Preservar contrato específico de cada produto.
Fontes: [Security](https://better-auth.com/docs/reference/security), [Session management](https://better-auth.com/docs/concepts/session-management), [Options](https://better-auth.com/docs/reference/options), [Cookies](https://better-auth.com/docs/concepts/cookies). Consultadas em 2026-12-03; confirmar versão instalada.
