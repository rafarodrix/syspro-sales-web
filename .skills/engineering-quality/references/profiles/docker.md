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

## Capacidade, retenção e eficiência de imagens
- Inventariar por host: filesystem real (df), diretórios (du sem cruzar mounts), Docker system df -v, BuildKit por builder, logs, bind mounts, volumes, backups e inodes. Camadas compartilhadas e cache não são somáveis; medir espaço antes/depois. Não atribuir consumo global a um único consumidor.
- Build multi-stage com dependências de desenvolvimento somente na compilação; runtime usa instalação reproduzível de dependências de produção ou artefato standalone. Validar imports, binários nativos, workspaces, setup e worker. Reutilizar digest quando API e worker possuem o mesmo artefato; builds coordenados, tags por revisão e rollback verificável. Não assumir que tags duplicadas duplicam camadas. Considerar registry e build externo apenas com infraestrutura e custo justificados; o recurso Build Server do Dokploy documentado não suporta Compose. Validar fluxo real de pull/build, revisão e rollback antes de adotar.
- Preferir driver local com rotação nativa quando compatível com plataforma e coleta; json-file com max-size/max-file explícitos é alternativa compatível (10m/3 arquivos é ponto de partida local, não norma), preservar diagnóstico sanitizado e retenção externa quando requerida. Alterações de logging exigem recriação controlada de containers; não truncar arquivos ativos diretamente.
- Definir orçamento por host conforme capacidade e pico medido; referência inicial para VPS pequena, somente após medição: cache 10–15 GiB, alerta 75%, crítico 85%, bloquear novos builds a partir de 90% ou quando espaço disponível não cobrir pico estimado mais reserva. Verificar inodes. Não bloquear recuperação ou parada segura; exceção explícita, revisada e registrada.
- Configurar GC no builder efetivamente utilizado e conforme versão; não sobrescrever daemon.json existente nem reiniciar Docker automaticamente. Preferir GC nativo: driver docker utiliza configuração do daemon/defaultKeepStorage; driver docker-container utiliza buildkitd.toml com reservedSpace, maxUsedSpace e minFreeSpace quando suportados. Políticas customizadas podem substituir limites globais; não confundir meta de GC com garantia de espaço. manutenção manual somente com lock operacional, sem builds concorrentes, inventário antes/depois. Cache removível não equivale a espaço físico recuperado.
- Preservar imagens em uso, imagens de setup e pelo menos duas revisões anteriores recuperáveis por aplicação quando viável, considerando compatibilidade de schema e disponibilidade de registry. Remover apenas candidatos identificados e autorizados; a limpeza diária do Dokploy pode remover imagens antigas e containers parados: revisar comportamento da versão instalada e não combinar com outra rotina concorrente. não usar prune global indiscriminado. Proibir prune de volumes, remoção de bind mounts e exclusão de backups por rotina de cache.
- Backup: retenção por RPO/RTO, cópia externa protegida, restore descartável comprovado e exclusão apenas após confirmação de cópias recuperáveis. Nunca reduzir retenção apenas para liberar espaço.
- Registrar tamanho de imagens e pico real de build por revisão, crescimento de dados/logs e margem livre. Comparar antes/depois; validar build dos targets, config sem segredos, smoke e rollback. Política central não implica execução no host.

### Fontes e verificação
- Docker GC: https://docs.docker.com/build/cache/garbage-collection/
- Configuração BuildKit: https://docs.docker.com/build/buildkit/toml-configuration/
- Drivers de logs: https://docs.docker.com/engine/logging/configure/
- Compose build/pull policy: https://docs.docker.com/reference/compose-file/build/
- Node.js/OWASP: https://cheatsheetseries.owasp.org/cheatsheets/NodeJS_Docker_Cheat_Sheet.html
- Dokploy Web Server: https://docs.dokploy.com/docs/core/web-server
- Dokploy Build Server: https://docs.dokploy.com/docs/core/remote-servers/build-server
- Evidência comunitária complementar: https://github.com/Dokploy/dokploy/discussions/1929 e https://github.com/dokku/dokku/discussions/6726
Consultadas em 2026-12-09. Documentação atual não comprova compatibilidade da versão instalada; registrar versões e testar em host descartável. Relatos comunitários corroboram sintomas, não justificam copiar comandos destrutivos.

## Procedência de artefatos e isolamento de build
- Inventariar imagem base, digest, dependências, builder e contexto real; fixar versões/digests quando o fluxo de atualização e rollback comportar, com renovação revisada de patches. Não congelar vulnerabilidades por conveniência.
- Credenciais de compilação somente por mecanismo de secret/SSH mount suportado; não em ARG, ENV, camada, histórico, log ou atestação. Separar segredo runtime e build. Validar imagem final, contexto e metadata com valores sintéticos.
- Considerar SBOM e atestações BuildKit quando builder/registry e fluxo de deploy as preservarem; verificar digest, origem e insumos, não declarar nível SLSA por gerar arquivo. Comparar custo e compatibilidade no Dokploy instalado antes de habilitar. Não introduzir registry, scanner ou assinatura paralelos sem lacuna.
- Medir capacidade por filesystem e builder relevante; preflight Docker root não certifica bind mounts externos, volumes, outros builders ou espaço de backup. Nenhuma remoção automática. Testar restauração e rollback compatível, não só build.
Fontes: https://docs.docker.com/build/building/secrets/ ; https://docs.docker.com/build/metadata/attestations/ ; https://slsa.dev/spec/v1.2/ . Consultadas em 09/12/2026.
