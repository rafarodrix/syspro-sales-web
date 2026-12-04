# Drizzle
Confirmar versão, dialect, schema proprietário, configuração e journal reais. Aplicar perfil PostgreSQL quando for o banco.
- Schema tipado com constraints físicas; migration gerada/revisada e registrada conforme cadeia local. Não editar histórico aplicado, renumerar journal ou usar push em produção.
- Usar instância/pool proprietário; passar a mesma tx a todos os repositórios do agregado. Não chamar conexão global dentro de operação que exige atomicidade.
- Queries parametrizadas e projeção explícita; joins e count conforme filtros; não carregar todas as colunas por conveniência. Manter precisão monetária e snapshots conforme domínio.
- Validar geração, journal, migration em banco vazio e upgrade descartável. Testar rollback, FK, corrida e conflito com banco real; mock não demonstra integridade.
- Baseline e comparação de instalações seguem documentação específica; não generalizar exceções de um produto.

## Fronteira ORM e erros
- Erros do driver podem estar encapsulados em cause. Identificar SQLSTATE na cadeia de causas com limite ou detecção de ciclos; mapear apenas códigos/constraints esperados ao erro de domínio, após rollback; propagar outros erros sem divulgar SQL ou parâmetros ao cliente. Testar inclusão e atualização conflitantes em banco real.
- Validar compatibilidade do objeto com o driver/ORM antes de gravar JSONB: mapas de protótipo nulo vindos de parsers podem não ser aceitos por verificações de entidade. Materializar DTO próprio, preservando conteúdo e proteção contra poluição de protótipo na origem. Não usar conversão genérica para esconder tipos inválidos. Testar persistência e leitura fiel do conteúdo, concorrência e rollback.
