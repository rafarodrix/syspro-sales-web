# Mobile e PWA — Syspro ERP
- Identidade no manifesto: Syspro ERP | Trilink. Mantém id e start_url anteriores para não criar outra instalação. Ícone instalado ainda é o gráfico existente: substituição por símbolo oficial depende de arte quadrada aprovada.
- Service worker registra somente em contexto seguro de produção. CacheStorage contém exclusivamente /offline.html, público, sem sessão; navegação usa rede e cai na contingência apenas por falha de transporte. Não intercepta APIs, POST, RSC, downloads nem imagens. Não usar skipWaiting ou reload automático. Atualização do app permanece por confirmação.
- Navegação rápida respeita permissões; Financeiro abre recebíveis, demais rotas no menu. Preserva período aplicado entre dashboard/vendas/relatórios, não parâmetros de busca. Preferência de sidebar isolada por usuário. Safe area lateral e grade compacta.
- Testar dispositivos físicos iOS/Android, modo standalone, atualização com duas abas, offline, retorno de conexão, troca de conta, cache inspecionado, teclado e orientação. Não considerar modo offline como acesso a dados.
- Pendências: ícone oficial quadrado, experiência completa do seletor por rota, persistência de contexto em compras/entregas/títulos, sincronização Core, notificações e benchmarks. Sem homologação executada.

## Segunda etapa
Diagnóstico manual do endpoint de versão, sem ERP, com cópia explícita. Seletor individual fora das rotas comerciais consolidadas. Financeiro recebe período válido do link e ativa filtro personalizado; não consulta automaticamente. Resolução de luminosidade por preferência persistida e media query, script estático antes da pintura, sem segundo provider ativo. Validar status bar em dispositivos reais. Compartilhamento e ícone oficial ainda pendentes.
