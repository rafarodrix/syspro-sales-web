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
