# Consolidação de formulários e ações operacionais
- Dimensionar campos pela informação esperada: data, hora, códigos e valores não precisam preencher toda a coluna. Respeitar conteúdo localizado, zoom, teclado e largura disponível. Reutilizar variantes do componente compartilhado; não criar limites arbitrários por tela.
- Edições rápidas e confirmações usam diálogo centralizado compartilhado; painel lateral somente com benefício contextual demonstrado. Preservar foco, Escape, confirmação de descarte, rolagem interna e adaptação mobile.
- Separar mudanças operacionais reversíveis de encerramento, cancelamento, estorno e outras mutações críticas. Usar ação contextual explícita, confirmação proporcional ao risco, autorização e validação no servidor; não confundir voltar do formulário com cancelar entidade.
- Remover duplicidade de botões, títulos, indicadores e subtotais sem diferença semântica. Feedback de sucesso pode ser breve e temporário após confirmação da gravação; falhas acionáveis permanecem acessíveis, sem converter erro em sucesso ou vazio.
- Dropdowns respeitam viewport visual e teclado virtual; a lista rola independentemente, sem deslocar formulário ou ancestrais ao revelar opção ativa. Preservar navegação, foco e semântica; testar listas extensas, diálogos aninhados e viewports estreitos. Não substituir primitivas de posicionamento estáveis sem evidência.
- Antes de manter uma aba de histórico, identificar a fonte proprietária e a necessidade do usuário. Remover projeções redundantes somente após inventário de consumidores e preservação de acesso aos dados necessários. Auditoria persistida não é histórico visual nem movimentação de estoque; preservar registros e controles. Consultas de auditoria devem ser autorizadas, somente leitura, paginadas, vinculadas por identificadores relacionais e distinguir evento ausente de falha; não inferir eventos a partir do estado atual ou combinar referências por substring.

## Seleção da superfície de edição
Escolher por complexidade, risco, frequência e necessidade de consultar o contexto, não por preferência estética ou número fixo de campos.
- Inline: alteração pontual reversível, feedback e autorização explícitos.
- Modal compacto: confirmação ou edição curta; foco inicial seguro em operações críticas.
- Painel lateral modal: edição contextual intermediária; fundo permanece inerte, não prometer interação simultânea.
- Painel não modal ou split view: inspeção e comparação simultâneas; navegação e foco independentes, sem aria-modal.
- Página dedicada: edição extensa, múltiplas etapas, conteúdo complexo ou navegação própria.
- Popover: filtros e seleções breves; evitar empilhar superfícies.
Reutilizar a infraestrutura existente; não criar um componente ou motor por categoria sem necessidade demonstrada.

## Rascunhos e adaptação
Registrar alterações reais, inclusive seletores controlados, campos dinâmicos e remoções. Fechar por botão, Escape, navegação ou atualização deve preservar o rascunho ou solicitar descarte explícito quando aplicável. Não confirmar descarte após gravação bem-sucedida; bloquear fechamento enquanto a mutação está em curso. Falha e conflito preservam valores. Não persistir segredos ou dados sensíveis em armazenamento local por padrão. beforeunload é proteção complementar, não garantia contra encerramento do navegador.
Em desktop, dimensionar pelo conteúdo; em mobile, edição contextual pode ocupar a tela inteira, com cabeçalho, região de rolagem e ações acessíveis acima da safe area e teclado. Confirmações curtas podem permanecer compactas; bottom sheet apenas para seleção temporária simples. Testar foco, teclado, zoom, orientação, viewport estreito, erro, conflito, descarte, retorno à lista e mudança de escopo.
Referências para revisão: [WAI-ARIA modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [Carbon patterns](https://carbondesignsystem.com/patterns/), [WCAG 2.2](https://www.w3.org/TR/WCAG22/). São orientações de escolha, não comprovação universal de superioridade nem homologação de consumidores.
