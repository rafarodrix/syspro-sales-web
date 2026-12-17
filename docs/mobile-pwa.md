# Mobile e PWA — Syspro Reports
- Identidade no manifesto: Syspro Reports | Trilink. Mantém id e start_url anteriores para não criar outra instalação. Ícone instalado ainda é o gráfico existente: substituição por símbolo oficial depende de arte quadrada aprovada.
- Service worker registra somente em contexto seguro de produção. CacheStorage contém exclusivamente /offline.html, público, sem sessão; navegação usa rede e cai na contingência apenas por falha de transporte. Não intercepta APIs, POST, RSC, downloads nem imagens. Não usar skipWaiting ou reload automático. Atualização do app permanece por confirmação.
- Navegação rápida respeita permissões; Financeiro abre recebíveis, demais rotas no menu. Preserva período aplicado entre dashboard/vendas/relatórios, não parâmetros de busca. Preferência de sidebar isolada por usuário. Safe area lateral e grade compacta.
- Testar dispositivos físicos iOS/Android, modo standalone, atualização com duas abas, offline, retorno de conexão, troca de conta, cache inspecionado, teclado e orientação. Não considerar modo offline como acesso a dados.
- Pendências: ícone oficial quadrado, experiência completa do seletor por rota, persistência de contexto em compras/entregas/títulos, sincronização Core, notificações e benchmarks. Sem homologação executada.

## Segunda etapa
Diagnóstico manual do endpoint de versão, sem ERP, com cópia explícita. Seletor individual fora das rotas comerciais consolidadas. Financeiro recebe período válido do link e ativa filtro personalizado; não consulta automaticamente. Resolução de luminosidade por preferência persistida e media query, script estático antes da pintura, sem segundo provider ativo. Validar status bar em dispositivos reais. Compartilhamento e ícone oficial ainda pendentes.

## Gate pré-merge
PDF executivo preparado em memória e compartilhado por gesto independente via Web Share API (capability check), com download explícito; demais exportadores podem usar modo arquivo, mas seus menus permanecem anteriores. Descartar resultado obsoleto após nova consulta. Logout remove preferência de empresa ativa; respostas protegidas recebem no-store e navegação SW usa rede sem cache HTTP. Teste E2E de cache e offline registra worker explicitamente no ambiente dev; validar também produção, duas abas, atualização e sessões reais. Benchmark: REPORTS_BENCHMARK_URL=http://127.0.0.1:31987 node scripts/benchmark-pwa.mjs (login, transferência do documento, tempos e número de recursos; não mede memória ou dashboard). Não declarar homologado sem execução.

## Compartilhamento comum
Menu ExportDropdown pode preparar File e exibir diálogo explícito. Integrado a ExportarVisao (relatórios analíticos), Vendas e PDF comercial do dashboard. Relatórios somente CSV permanecem CSV. Chave de exportação evita exibir arquivo com contexto diferente; não substitui validação de escopo no backend. PDF executivo mantém fluxo próprio. Proposta de integração com portal em docs/platform-integration-proposal.md, sem mudança arquitetural nesta entrega.

## Revisão de invalidação
Menu de exportação remonta sessão ao alterar chave, loading ou disabled; resultados de instância desmontada são ignorados. Bloqueio síncrono evita geração duplicada. PDF executivo descartado quando snapshot de domínio muda; painel só abre sem consultas pendentes. Tooltip de contribuição aceita payload ausente. Domínios 360 já independentes do resultado de vendas. CI e dispositivos físicos ainda precisam confirmar comportamento.

## Refinamento de dezembro — primeira entrega
Filtros de visão em Drawer responsivo, busca e ações compactas; agrupamento de Participantes no painel. Gatilhos de exportação e visualização mantêm nome acessível. Manifest e metadata preservam identidade técnica (id, scope, start_url). Navegação e paginação compactadas, avisos reduzidos e safe areas do Drawer revisadas. Worker e política de cache não alterados. Homologação pendente, inclusive consumidores que dependiam de filtros inline e dispositivos reais.

## Acabamento integrado — PR #32
Mantém identidade, start_url, scope, estratégia network-only e ativação segura do worker. Atualiza somente a contingência pública (cache v3) para a marca Syspro Reports e safe areas. AppShell inclui atalho de teclado para o conteúdo; Drawer preserva safe areas também em tablets e controles de toque. Tabelas analíticas usam até oito colunas iniciais, mantendo as demais configuráveis. Validação de regressão e dispositivos físicos pendente; não há aprovação de build ou E2E registrada nesta etapa.

## Revisão técnica incremental
Referências: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Best_practices ; https://web.dev/learn/pwa/service-workers ; https://web.dev/learn/pwa/update . Manter worker nativo, sem skipWaiting e sem cache autenticado. Navigation Preload não habilitado: exige validação do contrato no-store e medição em produção antes de alterar a navegação. Bloqueio síncrono da instalação e do compartilhamento evita reentrada; checagem de versão tem intervalo mínimo de 60 segundos entre tentativas, sem bloquear a pintura. Botões respeitam redução de movimento. Homologação ainda necessária.

## Rodada premium — ciclo de vida e anúncios
Registro inicial do SW pode falhar quando a conexão está indisponível. Reutilizar listeners online/visibilitychange para nova tentativa, sem concorrência e somente em contexto seguro de produção; não alterar política de cache ou ativação. Consulta de worker em espera limitada a páginas visíveis e sem sobreposição. Avisos de conexão e atualização mantêm regiões live montadas para anunciar transições, sem declarar recuperação do servidor a partir de navigator.onLine. Validação em navegador e dispositivos reais pendente. ECONNRESET do teste offline ainda sem causa comprovada; não suprimir mensagens.
