# Página operacional
## Gatilho
Nova rota, redesign ou revisão de fluxo.
## Pré-requisitos e fontes de verdade
Ator/objetivo, autorização, design system, dados e componentes existentes.
Consultar skill proprietária e versões instaladas; adaptar ao contrato real.
## Procedimento
Definir rota e fronteira server/client; reutilizar shell e cabeçalho; organizar ação primária, filtros, conteúdo e estados; carregar apenas módulos necessários; preservar foco e navegação.
## Exemplo conceitual
Exemplo: consulta autorizada → DTO mínimo → cabeçalho/toolbar → tabela → estado de falha com retry.
## Antipadrões
Shell paralelo, métricas fictícias, pré-carga indiscriminada, acesso por visibilidade.
## Testes e aceite
Testar permitido/negado, vazio, erro, teclado, mobile/desktop, temas e console; registrar QA e build quando aplicável.
## Evidência
Registrar SHA, ambiente, comandos, casos aprovados/falhos e limites. Não declarar execução inexistente nem autorizar produção.

## Checklist adaptativo adicional
Reutilizar shell e tokens semânticos, navegação adequada ao fluxo e ResponsiveModal equivalente; verificar 44px touch, safe areas/dvh, foco e ausência de conteúdo coberto. Testar temas, paletas, contraste e zoom/reflow. Quando instalável, verificar manifesto, experiência standalone, offline neutro e cache estritamente público conforme perfil Next.js/PWA. Não criar layout ou provider de tema paralelo.

## Aceite de shell e preferências
Se a barra inferior for permanente, medir posição antes/depois da rolagem, acesso ao último conteúdo, safe areas, foco, teclado e orientação. Se houver central de configurações, concentrar nela preferências de aparência e instalação quando coerente com produto; não duplicar providers, acionadores ou listeners. Verificar render inicial SSR e persistência conforme contrato. Aplicar critérios e registrar limitações de dispositivo real.

## Critérios de identidade
Definir uma ação/indicador principal, superfícies por agrupamento real, acentos semânticos e linguagem natural. Não repetir título no shell. Evitar cartões dentro de cartões. Preferir linhas e divisórias; manter foco, contraste e controles. Métricas têm unidade secundária e contexto validado, nunca inferido de dados ausentes. Testar vazio, carregamento, erro e cobertura parcial em mobile e desktop.
