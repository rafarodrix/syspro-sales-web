# Tabela e filtros
## Gatilho
Listagem, relatório ou consulta paginada.
## Pré-requisitos e fontes de verdade
Contrato real de busca, filtros, limites, ordenação, totais, exportação e escopo.
Consultar skill proprietária e versões instaladas; adaptar ao contrato real.
## Procedimento
Reusar toolbar/tabela; ordem estável com desempate; total filtrado distinto do contador global; respeitar coleção local quando contrato autorizado não for remoto; cancelar respostas superadas; preservar filtros; cabeçalho no vazio, retry no erro.
## Exemplo conceitual
Exemplo: filtro → consulta autorizada → items/total → paginação; exportar coleção filtrada conforme contrato.
## Antipadrões
Somar página como total global, primeira página como universo relacional, erro convertido em vazio.
## Testes e aceite
Testar zero itens, mudança de filtro/página, troca de escopo, revogação, exportação, teclado, mobile e falha upstream.
## Evidência
Registrar SHA, ambiente, comandos, casos aprovados/falhos e limites. Não declarar execução inexistente nem autorizar produção.

## Alternativa mobile
Quando a tabela não couber sem perda de usabilidade, projetar cards/lista com os mesmos dados e ações; compartilhar filtros, paginação, totais e handlers. Preservar a tabela para desktop, expor uma única representação por viewport e manter ações de 44px onde aplicável. Testar equivalência dos resultados, texto longo, moeda/unidades, dados ausentes, seleção, erro e duplicidade de requisição. Não substituir tabela por cards quando comparação entre colunas for o objetivo principal.

## Editor transacional
Definir modo listagem vs editor: paginação remota sem segundo recorte; editor preserva todas as linhas e foco. Identificar linha por chave de negócio completa; quantidade/valor/desconto com aritmética decimal e validação de domínio. Confirmar combobox com Enter sem submit pai; fluxo seleção → quantidade → preço/desconto (se autorizado) → pesquisa. Testar SKU repetido agrupável e não agrupável, conflitos, erro, reenvio, total e ações por permissão.

## Contrato de paginação e preferências — aprendizado Reports
- Declarar modo local, remoto ou editor. Em modo local, derivar coleção filtrada → ordenação estável → intervalo → linhas renderizadas de um único motor de paginação; contador e controles usam os mesmos limites. Em modo remoto, usar o total autorizado do servidor, sem segundo recorte. Mudar tamanho reinicia página; redução do conjunto limita página inválida. Não impor tamanhos fixos globais.
- Identidade da tabela é estável e independente de rótulos traduzidos, ordem de renderização ou referência de arrays. Definir escopo da preferência por conta, tenant e visão; empresa/unidade somente quando necessário. Preferências locais não conferem autorização. Validar tamanho, ordenação, densidade e IDs de colunas; não permitir ocultar ações obrigatórias ou todas as colunas de dados. Não gravar defaults antes da restauração; impedir alterações conflitantes durante hidratação. Definir política explícita para migração, novas colunas e restauração do padrão.
- Separar filtros de consulta (alteram universo autorizado) dos filtros locais (alteram recorte). Mostrar contexto aplicado e alterações pendentes. Totais e exportação devem declarar o recorte; exportação filtrada inclui todas as páginas autorizadas, respeita a ordem/colunas conforme contrato, e não produz arquivo silenciosamente incompleto. Exportação remota grande exige limites ou job autorizado; não buscar todas as páginas sem controle.
- Teste obrigatório quando alterar paginação: fixture maior que o maior tamanho selecionável; verificar linhas efetivas, primeiro/último intervalo, próxima/anterior, tamanho após navegação, redução por filtro, zero registros, reload e isolamento entre identidades/contas. Verificar exportação pelo conteúdo do arquivo e não só pelo clique. Testar preferências inválidas e storage indisponível. Para modos remotos, verificar requisição, total e ausência de recorte duplo. Registrar resultados observados, não apenas existência do teste.

## Listagens operacionais — refinamento Portal
- Uma barra de ferramentas com busca, filtros e colunas; filtros ativos removíveis e limpeza atômica. Um único contador de intervalo no rodapé; omitir anterior/próxima se houver uma única página válida, preservando seletor de tamanho e recuperação de página inválida.
- Navegação por link semântico no assunto, retorno restrito à rota interna esperada, parâmetros preservados e restauração de rolagem após dados disponíveis. Preferências visuais não autorizam acesso. Testar retorno por teclado, histórico e link direto.
- Superfícies background/card/muted e separadores semânticos; ícones de status com rótulo, sem depender exclusivamente de cor. Menu contextual para ações secundárias; não selecionar primeira linha automaticamente sem intenção. Não oferecer ordenação da página como se fosse ordenação global.
- Evidência de origem: Portal, Tickets PR358 e branch refactor/tasks-enterprise-polish. Padrões implementados, homologação integrada ainda pendente; distribuição somente após gates e evidências.

## Interações adaptativas
Compartilhar política de clique, teclado e seleção entre tabela e cards; impedir ativação da linha a partir de controles internos. Não depender exclusivamente de duplo clique. Testar paridade desktop/mobile sem duplicar consulta ou alterar paginação e totais.


## Indicadores e ações — consolidação operacional
- Indicadores do universo filtrado e total da paginação usam a mesma definição de filtros, escopo autorizado e predicados de domínio. Agregar no servidor antes de limitar/recortar linhas; não recalcular sobre a página nem refiltrar localmente uma resposta remota. Documentar quando um indicador usa recorte diferente. Ausência de resposta não é zero.
- Testar fixture com múltiplas páginas e situações distintas; alternar página e tamanho sem alterar indicadores, aplicar filtros e verificar equivalência com consulta integral. Testar falha, troca de unidade e resposta superada.
- Controles de filtros salvos e colunas devem ser compactos, identificáveis e acessíveis, preservando preferências. Ações críticas ficam separadas da edição inline; validar autorização e transição no servidor. Uma representação alternativa só permanece quando atende necessidade distinta comprovada.


## TABLECORE — personalização contextual de tabelas
Contrato transversal para listagens em que a personalização melhora uma tarefa real; não impor a editores transacionais, tabelas pequenas, cards, dashboards ou documentos. Produto define colunas, permissões, unidade de consulta, defaults e capacidades. Reutilizar o DataTable e o armazenamento de preferências existentes; não instalar outra biblioteca nem introduzir dependência de runtime do toolkit.

| ID | Contrato | Aceite |
| --- | --- | --- |
| TABLECORE01 | Identificadores de tabela/visão e coluna estáveis, não derivados de labels, índices, locale ou montagem. | Renomear rótulo e reordenar definição sem perder preferência; IDs duplicados detectados. |
| TABLECORE02 | Visibilidade controlada por catálogo autorizado, com defaults explícitos e opção de exibir/ocultar apenas colunas elegíveis. | Preferência não expõe campo proibido; cabeçalhos, células e ações permanecem coerentes. |
| TABLECORE03 | Larguras por ID, valores finitos e limites locais coerentes com conteúdo, viewport e zoom; unidade declarada; evitar escrita/renderização custosa a cada pixel. | Mouse, toque, teclado e alternativa numérica ou botões; limitar valores inválidos; restaurar largura. |
| TABLECORE04 | Escopo por produto, identidade autenticada, tabela/visão e tenant/unidade quando necessários; um proprietário e um backend de preferências por capacidade. | Troca A/B, unidade, reload, storage indisponível, resposta atrasada e concorrência; nenhuma autorização derivada de preferência. |
| TABLECORE05 | Restaurar configuração padrão da visão, distinguindo reset de largura/colunas e reset geral; não apagar outras preferências ou filtros sem intenção explícita. | Restaurar defaults atuais, persistir/limpar apenas a chave alvo, preservar demais tabelas; sem efeitos de negócio. |
| TABLECORE06 | Ordem por IDs elegíveis, preservando grupos/pinning/ações fixas; drag opcional, alternativa de clique/toque e teclado com foco preservado. | Ordem após reload; colunas novas/removidas; mover sem arraste e sem modificar ordenação dos registros. |
| TABLECORE07 | Densidade como variante local sem reduzir legibilidade, foco ou alvos necessários. | Compacta/confortável quando úteis; mobile, zoom, alto contraste e linhas longas. |
| TABLECORE08 | Visualizações salvas com IDs e filtros tipados/limitados, sem snapshots de registros, segredos ou valores sensíveis não aprovados para persistência. | Revalidar filtros/escopo ao aplicar; distinguir rascunho de consulta aplicada; preservar capacidade de limpar. |
| TABLECORE09 | Ordenação restaurada apenas para campos e direções autorizados, determinística e com desempate; local/remota conforme contrato. | Sem ordenar apenas página remota; informar ordenação por coluna oculta ou normalizar explicitamente; aria-sort coerente. |
| TABLECORE10 | Proteger identificadores/ações/campos obrigatórios definidos pelo consumidor, inclusive ao restaurar estado adulterado; nunca permitir zero colunas de dados quando necessárias. | Estado inválido, tentativa de ocultação e alteração de permissão não removem ação obrigatória autorizada nem revelam campo proibido. |
| TABLECORE11 | Separar estado visual de consulta, total e exportação. Definir se exporta colunas visíveis ou seleção explícita, nunca inferir autorização da UI. | Arquivo contém universo filtrado autorizado completo conforme contrato, não apenas página; campos proibidos excluídos; limites/job quando necessários. |
| TABLECORE12 | Versão de esquema e reconciliação de preferências: manter IDs conhecidos, descartar desconhecidos, deduplicar ordem, limitar larguras, acrescentar novas colunas segundo defaults declarados; migração explícita quando IDs mudam. | Fixtures de versão antiga, JSON inválido, campos novos, removidos e renomeados, rollback; não sobrescrever preferências durante hidratação. |
| TABLECORE13 | Auditoria por consumidor antes de adoção: SHA, versão, componente, tarefas, contrato existente, lacuna, risco, adaptação e evidência. | Classificar existente, parcial, aplicável, não aplicável ou não verificado; não confundir ausência de resultado de busca com ausência de funcionalidade. |

### Estado e persistência
- Uma fonte controlada por fatia (visibilidade, larguras, ordem, densidade, sort, filtros, visualizações); não espelhar props em estado concorrente. Separar interação transitória (resize em andamento) de preferência confirmada. Definir precedência de URL, preferências restauradas e defaults; URL/consulta explícita não deve ser sobrescrita silenciosamente.
- Armazenamento local é suficiente para preferência visual no mesmo navegador; servidor é opção se há necessidade de sincronização entre dispositivos, com autenticação e escopo resolvidos no servidor, validação de payload, patch por campos e revisão/conflito definidos. Não criar dois escritores sem política de reconciliação. Falha de storage mantém navegação funcional e não alega persistência. Eventos entre abas somente se necessários, filtrados pela chave/escopo atual; não reaplicar eventos antigos nem provocar loop de escrita. Não gravar antes da hidratação e descartar resultado tardio de escopo anterior.
- Preferências não são autorização. Catálogo e exportação recebem somente campos autorizados; esconder uma coluna não protege dados enviados ao cliente. Validar também filtros/ordenação que poderiam inferir informação restrita. Não persistir credenciais, tokens, registros ou PII indevida em storage.
- UI: um controle de personalização integrado à toolbar existente; nomes acessíveis, foco recuperável, status de atualização, sem duplicar menus. Redimensionar/reordenar sem depender de arraste (WCAG 2.2, 2.5.7 e teclado); não exigir DnD ou role=grid para tabela sem interação de grid. Cabeçalhos semânticos e associação correta com células; testar toque, teclado e zoom.

### Matriz de verificação
Testes puros: normalização idempotente, IDs duplicados, desconhecidos, campos novos, versão, valores inválidos, limites, ordem parcial/duplicada, coluna obrigatória, reset e isolamento. Integração: hidratação, escopo alterado durante leitura/escrita, falha de storage/API, concorrência quando aplicável, consulta e exportação com várias páginas e autorização negativa. Navegador: visibilidade efetiva de cabeçalho/célula, largura computada, ordem DOM, foco, alternativa ao arraste, viewport estreito e desktop, tema/contraste e reload. Medir custo de resize antes de virtualizar; virtualização/pinning somente por necessidade comprovada. Registrar resultados por SHA; não inferir homologação da existência de testes.

Referências de investigação (consultar versão instalada antes de usar APIs): https://tanstack.com/table/latest/docs/framework/react/guide/column-visibility ; https://tanstack.com/table/latest/docs/framework/react/guide/column-sizing ; https://tanstack.com/table/latest/docs/framework/react/guide/column-ordering ; https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements ; https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event ; https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage . Não impor TanStack ou versão específica aos consumidores.

### USERPREF — perfil autenticado e continuidade entre dispositivos
Quando a continuidade entre logins/dispositivos é requisito real, preferir o armazenamento pessoal existente no backend como fonte oficial. Manter estado visual transitório no cliente; cache local é opcional e segregado, não confirma gravação. Não importar tecnologia, schema ou escopo de outro produto. Separar preferências pessoais de configuração institucional e autorização.
- Definir chave estável por proprietário autenticado, escopo autorizado e recurso. Justificar granularidade de organização/unidade; não obrigar repetir configuração entre filiais sem necessidade. Derivar proprietário no servidor, limitar payload/IDs, validar versão e excluir informações operacionais sensíveis. Não oferecer acesso administrativo implícito às preferências alheias.
- Carregar preferências essenciais no contexto autenticado e demais recursos sob demanda ou em lote; evitar N+1. Preservar o arraste existente quando atende à tarefa. Atualizar estado transitório durante interação conforme custo medido; persistir ao concluir, nunca requisitar por pixel.
- PATCH seletivo, revisão otimista ou mecanismo equivalente; ausente preserva, reset explícito remove apenas a fatia. Em conflito, recuperar versão atual e reconciliar somente intenção pendente quando seguro; limitar retry. Não descartar mudanças concorrentes silenciosamente. Em falha, distinguir estado visual local de confirmação remota.
- Importar preferências locais apenas com prova de escopo, validação e ausência de configuração remota; preservar a remota quando existir. Nunca transportar entre contas nem escolher arbitrariamente uma filial como origem de configuração organizacional. Limpar dados locais substituídos somente após confirmação e paridade.
- Aceite: dois usuários, organizações distintas, troca de conta durante leitura/gravação, sessão revogada, dois dispositivos e revisão concorrente, reset seletivo, falha de storage/API, reconciliação de catálogo e persistência após novo login. Verificar drag, teclado e número de requisições. Origem AutoCar #62, HEAD 285e300: contrato, migration candidata e repositório em draft; execução e integração ainda pendentes. Não declarar homologação nem distribuição.
