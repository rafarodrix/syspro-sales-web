# Docker e Compose
## Pré-requisitos
Inventariar Dockerfile, targets, Compose, volumes, rede, versão, healthchecks, recursos e procedimentos do produto. Não assumir nomes de targets. Nenhuma operação em host real sem autorização.
## Build
Multi-stage quando adequado; copiar manifestos antes das fontes para aproveitar cache, instalar lockfile reproduzível, separar build/runtime e limitar contexto com dockerignore. Não incluir toolkit privado, credenciais, caches ou dumps na imagem. Preferir usuário restrito e processo principal com sinais corretos. Não executar migrations durante build.
## Runtime
Configuração e secrets externos ao código; volumes persistentes explícitos, roles restritas, health/readiness coerentes com dependências. Não usar healthcheck superficial como prova de integridade. Validar portas, redes e proxy; não expor banco sem necessidade. Medir CPU/RAM/IO e limites antes de adicionar serviços.
## Release
Validar compose config sem divulgar segredos, build de cada target real, instalação limpa e atualização em ambiente descartável. Backup e restore testado; migration autorizada separadamente; planejar rollback compatível com schema. Não reiniciar banco/provedor para corrigir interface sem diagnóstico.
## CI/CD
Local First para toolkit; checks remotos essenciais preservados. Draft agrupa mudanças, cancelar runs superados quando política permitir; billing não é sucesso. Dokploy/Vercel seguem configuração local, não criar nova infraestrutura por padrão.
## Aceite
Registrar versões, SHA, imagens, health, smoke funcional, consumo medido, evidência de recuperação e bloqueios. Build não prova deploy nem integração PostgreSQL real.

## Compose e Dokploy: atualização de um clique
Quando aplicável, serviço de setup de execução única, dependências explícitas, banco persistente privado, configuração por serviço, credenciais administrativas somente no setup. Novo deploy deve executar setup da nova revisão; health/readiness e condição service_completed_successfully não garantem que escritores da revisão anterior pararam. Coordenar exclusão mútua, fencing e backup no mecanismo apropriado ao produto, sem docker.sock. Não alterar volumes nem recriar banco para solucionar erro de aplicação. Validar upgrade real descartável e retorno de todos os serviços, não só instalação limpa. Auto Deploy é decisão independente de merge e deve preservar autorização e gates. Registrar revisão implantada, etapas de setup, estado dos containers, journal, smoke com role restrita e lacunas. Ver [template de atualização](../../templates/compose-upgrade.md).
