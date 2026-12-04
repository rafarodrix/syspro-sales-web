# Proposta futura: Reports e plataforma de documentação
Estado: proposta, não decisão de migração. O Reports permanece instalável localmente e opera com dados autorizados do Syspro. O repositório documentacao-syspro possui apps/web, apps/api e autorização por empresa. Compartilhar componentes não implica banco, credenciais ou processos comuns.
1. Inventariar componentes, versões e contratos de tema, navegação, autenticação e exportação nos dois repositórios. Engineering Core define governança; extrair biblioteca de UI versionada apenas para componentes efetivamente comuns.
2. Unificar descoberta de módulos e identidade visual. Manter acesso a documentação pública independente da autenticação de relatórios.
3. Avaliar federação OIDC com clientes e audiências explícitas, mapeamento usuário/empresa e autorização local em cada serviço. Não compartilhar cookies ou segredos de sessão.
4. Manter Reports local como padrão até decisão explícita de implantação. Para experiência central, avaliar conectividade autorizada por instalação, sem publicar a API ERP nem transferir dados de clientes sem autorização. PWA central não deve cachear dados protegidos.
5. Piloto com navegação entre documentação e Reports; homologar logout, troca de empresa, offline, isolamento e disponibilidade. Somente depois avaliar monorepo ou integração de deployment. Não usar iframe como solução de autenticação.
