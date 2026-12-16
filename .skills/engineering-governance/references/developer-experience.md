# Developer Experience e plataforma interna
## Objetivo
Reduzir atrito de desenvolvimento e entrega sem retirar controles. Tratar toolkit e templates como produto interno: consumidores, tarefas, problemas observados, feedback, documentação e manutenção. Golden paths são caminhos recomendados e adaptáveis, não dependência compulsória de plataforma.
- Inventariar tarefas frequentes (setup, teste focal, teste completo, diagnóstico, sync, release, rollback). Reutilizar scripts e CLI existentes antes de criar wrappers, portal, serviço ou orquestrador.
- Comandos previsíveis, opções explícitas, dry-run quando houver escrita, erros acionáveis com código de saída, saída estruturada quando útil; evitar segredos, efeitos implícitos e fallback permissivo. Documentar versões, pré-requisitos, limites e recuperação; distinguir execução local, CI e produção.
- Manter instalação reproduzível com lock, ferramentas privadas fora de runtime, ambientes descartáveis e caminho de atualização reversível. Validar plataformas realmente utilizadas, sem impor tecnologia.
- Medir tempo até primeira execução válida, tempo de feedback, retrabalho, bloqueios, sucesso de tarefas e satisfação do consumidor. Não usar volume de commits, tokens ou score como produtividade individual. Comparar baseline e mudança em tarefas equivalentes; registrar custo de manutenção e exceções.
- Aceite: instruções reproduzidas por consumidor, erros comuns diagnosticáveis, execução idempotente quando aplicável, ausência de efeitos em dry-run e regressões de segurança. Não afirmar homologação por documentação.
Fonte: https://dora.dev/capabilities/platform-engineering/ . Adaptar à escala e às necessidades reais dos produtos.

## Baseline institucional Node.js
Para projetos Node do ecossistema, adotar série 26 LTS (baseline inicial 26.15.0), npm 12 (inicial 12.2.3), e tipagens Node 26 quando utilizadas. Fixar versões coerentes entre ambiente local, engines, packageManager, CI, build e runtime de containers. Atualizar patches por revisão controlada. Homologação é individual: verificar engines e peers, dependências nativas, ORM, lock reproduzível, testes e smoke em ambiente descartável. Não impor upgrades incompatíveis de frameworks ou compiladores; registrar bloqueio, exceção temporária e recuperação. Não usar resolução permissiva de peers nem prereleases como padrão. Não declarar adoção ou ganho sem evidência da revisão exata. Distribuir pelo fluxo gerenciado existente.

## Consolidação candidata de auditorias
Comparar Knip, jscpd e dependency-cruiser existentes por versão fixada, configuração, cobertura e tempo. Inventariar entrypoints dinâmicos e infraestrutura antes de remover; revisar falsos positivos, não baixar gates nem duplicar scanners. Qualificar Biome somente por paridade de regras e resultados. Preservar lock e execução reproduzível; nenhuma ferramenta nova é obrigatória por este registro.
