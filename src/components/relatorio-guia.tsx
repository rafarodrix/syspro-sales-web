"use client";

import {
  Info,
  Lightbulb,
  HelpCircle,
  CheckCircle2,
} from "lucide-react";
import { useReportFooter } from "./report-footer-context";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

/**
 * Guia "Como ler este relatório" — camada de explicação da Central de
 * Relatórios. Cada relatório tem: um resumo (o que mostra), como ler
 * (o que observar primeiro) e dicas de ação (o que fazer com o achado).
 */

export interface GuiaRelatorio {
  /** Resumo em 1-2 frases — o que este relatório mostra */
  resumo: string;
  /** Pontos de atenção — o que observar primeiro nos números */
  comoLer: string[];
  /** Dica de ação — decisão que o achado pode apoiar */
  dica?: string;
  /** Termos do relatório que merecem explicação (termo -> definição) */
  glossario?: { termo: string; definicao: string }[];
}

export const GUIAS_RELATORIOS: Record<string, GuiaRelatorio> = {
  "curva-abc": {
    resumo:
      "Classifica produtos ou fornecedores em A, B e C conforme a métrica selecionada. ABC/XYZ combina quantidade vendida e regularidade semanal.",
    comoLer: [
      "Classe A: itens que concentram aproximadamente os primeiros 80% da métrica selecionada.",
      "Classe C: faixa final após 95% do acumulado; baixa participação não comprova estoque parado.",
      "ABC/XYZ consulta 8, 12 ou 26 semanas, terminando na data final comercial. A classificação por quantidade separa empresa e unidade; X: CV até 50%, Y: acima de 50% até 100%, Z: acima de 100%.",
      "A contribuição para a variação mostra quais produtos adicionaram ou retiraram mais receita entre os períodos.",
    ],
    dica: "Use a classe A como base para reposição prioritária e para negociar com fornecedores (são os itens que mais movimentam).",
    glossario: [
      { termo: "Curva ABC / Pareto", definicao: "Ordenação decrescente pela métrica escolhida. Classe A: acumulado anterior abaixo de 80%; B: abaixo de 95%; C: restante." },
      { termo: "Faturamento líquido", definicao: "Valor final da venda já com desconto abatido (e frete/outros somados)." },
      { termo: "Dependência do portfólio (Top 10/20)", definicao: "% da receita concentrada nos 10 e nos 20 produtos mais vendidos. Acima de 80% no Top 20, o resultado depende de poucos itens." },
      { termo: "Produtos em alta", definicao: "Produtos que venderam nos dois períodos (atual e anterior) e tiveram o maior crescimento de receita em R$ no atual." },
    ],
  },
  clientes: {
    resumo:
      "Compara faturamento, frequência e regularidade dos clientes; permite consultar o mix e as notas de cada resultado.",
    comoLer: [
      "Se poucos clientes representam grande parte do faturamento, a operação depende muito deles — a perda de um único cliente seria sentida.",
      "Na base PDV, o cliente 'CONSUMIDOR' concentra o balcão — a análise de concentração ganha sentido principalmente nas vendas faturadas (convênio/NF-e).",
      "Compare a frequência com a média e a mediana da carteira. A grade mensal distingue compras regulares de compras concentradas em um único mês.",
      "O diagnóstico de carteira separa recorrentes, clientes presentes só no atual e clientes sem compra no atual. Esses grupos descrevem apenas as duas janelas comparadas — não comprovam aquisição ou perda definitiva.",
      "Clientes sem compra no período atual aparecem no comparativo quando compraram no anterior. Isso não comprova perda do cliente; compra só no atual não comprova aquisição.",
    ],
    dica: "Para os clientes Top, avalie criar condições específicas (prazo, tabela) — são os que mais garantem previsibilidade de receita.",
    glossario: [
      { termo: "Sintético", definicao: "Uma linha por cliente. Classe ABC, participação e acumulado usam o ranking completo por faturamento, mesmo ao filtrar ou reordenar. Ticket médio por nota." },
      { termo: "Analítico", definicao: "Notas, produtos consolidados ou produtos por mês dos clientes selecionados. Clique na nota para abrir seus itens; clique no mês da grade de frequência para detalhar aquele mês." },
      { termo: "Comparação automática", definicao: "Meses completos usam o mesmo número de meses completos anteriores. Outros intervalos usam os dias imediatamente anteriores. O seletor também permite mês anterior, ano anterior ou datas personalizadas; os limites ficam visíveis antes de consultar." },
      { termo: "Dias com compra", definicao: "Datas distintas de emissão por cliente, contando várias notas no mesmo dia uma vez. Não mede visitas físicas. Consumidor genérico é excluído." },
      { termo: "Frequência", definicao: "Dias com compra divididos pelos meses completos selecionados, incluindo meses sem compra. Em janelas parciais, a taxa é normalizada por 30 dias. Comparações entre períodos usam taxas por 30 dias." },
      { termo: "Intervalo médio", definicao: "Média dos intervalos entre dias consecutivos de compra dentro do período atual; exige pelo menos duas datas distintas." },
      { termo: "Identificação e recência", definicao: "Identidade comercial por empresa, nome normalizado, cidade e UF; ainda sujeita a homônimos. Última compra observada nas janelas consultadas; dias sem compra medidos até o final do período atual." },
    ],
  },
  sazonalidade: {
    resumo:
      "Revela a evolução diária e mensal das vendas, além da distribuição por dia da semana e quinzena.",
    comoLer: [
      "Na visão por dia da semana, compare a média de faturamento por ocorrência (ex.: média de cada segunda-feira). Isso evita favorecer um dia apenas porque apareceu mais vezes no intervalo.",
      "Comercial é o valor da nota; Líquido é o que sobra após tributos. Use Comercial para comparar com o cliente e Líquido para margem e repasse fiscal.",
      "Quando a margem aparece com *, parte dos itens ficou sem custo confiável (venda fracionada em KG/MT ou produto sem custo na base) — confira a cobertura no rodapé.",
      "A visão por quinzena divide o período entre os dias 1–15 e 16–fim do mês; ela mostra distribuição interna, não comparação com um período anterior.",
    ],
    dica: "Escale a operação (caixa, reposição) pelos dias de maior movimento e reserve ações promocionais para os dias fracos.",
    glossario: [
      { termo: "Sazonalidade", definicao: "Padrão de variação das vendas por dia da semana, quinzena ou época." },
      { termo: "Valor bruto", definicao: "Quantidade × preço unitário do item, antes de desconto e acréscimo." },
      { termo: "Comercial", definicao: "Bruto − descontos + acréscimos (frete, seguro e outros). É o valor que o cliente paga na nota." },
      { termo: "Líquido (Syspro)", definicao: "Total líquido informado pelo Syspro, já após tributos e retenções. Por isso não fecha sempre com bruto − descontos + acréscimos; a diferença é fiscal, não erro de cálculo." },
      { termo: "Custo de reposição", definicao: "Custo unitário × quantidade vendida. O Syspro não envia o fator de embalagem: quando a conta resultaria em custo acima de 3× o valor do item (ex.: produto vendido em KG com custo por saco), o custo é descartado em vez de inflar o resultado." },
      { termo: "Cobertura de custo", definicao: "Parcela do valor que tem custo confiável. Margem marcada com * foi calculada apenas sobre essa parcela; o restante ficou fora por unidade incompatível ou custo não informado." },
      { termo: "Unidade de medida (UN, KG, SC)", definicao: "A API devolve a unidade de venda do item (`produto_un`), não o fator de embalagem. Quantidades de unidades diferentes não devem ser somadas; para custo por KG seria necessário o fator de conversão do produto." },
      { termo: "Evolução diária", definicao: "Consolida faturamento, notas, ticket médio e descontos por data de emissão da NF. Registros sem data válida não entram nesta visão." },
      { termo: "Evolução mensal", definicao: "Consolida os mesmos indicadores por mês de emissão, facilitando a comparação da tendência no período selecionado." },
      { termo: "Visão por dia da semana", definicao: "Mostra a média de faturamento e de pedidos por ocorrência de cada dia da semana no calendário selecionado, além dos totais. Normaliza diferenças na quantidade de segundas, terças etc. dentro do período." },
      { termo: "Visão por quinzena", definicao: "Agrupa as vendas emitidas entre os dias 1–15 e 16–fim de cada mês do período selecionado." },
    ],
  },
  departamentos: {
    resumo:
      "Detalha o faturamento por departamento/categoria, com os itens que compõem cada um — mostra o mix de produtos do negócio.",
    comoLer: [
      "Departamentos com maior faturamento são o coração do negócio; os menores podem ser complemento ou oportunidade não explorada.",
      "Observe SKUs distintos, pedidos/NF, ticket médio e participação; quantidades físicas agregadas entre UN, KG, CX etc. não são comparáveis.",
      "Use o comparativo para identificar quais departamentos ganharam ou perderam participação.",
    ],
    dica: "Use o mix para decidir onde concentrar estoque, espaço e verba de compra.",
    glossario: [
      { termo: "Mix de vendas", definicao: "Proporção da receita vinda de cada departamento/categoria." },
      { termo: "Sintético", definicao: "Uma linha por produto e unidade comercial, com quantidade e faturamento consolidados." },
      { termo: "Taxa de desconto", definicao: "Fórmula: desconto concedido ÷ (faturamento líquido + desconto) × 100. É a taxa sobre o valor antes do desconto." },
      { termo: "Analítico", definicao: "Histórico das linhas de venda por documento, cliente e produto." },
    ],
  },
  vendedores: {
    resumo:
      "Ranking da equipe: faturamento, ticket médio, quantidade de vendas e taxa de desconto de cada vendedor.",
    comoLer: [
      "Olhe o ticket médio junto do faturamento: vendedor com ticket alto vende melhor o valor, não só o volume.",
      "Cruzando com a taxa de desconto, identifica-se quem vende com menor ou maior concessão comercial; sem custo/CMV não é possível concluir margem.",
      "Compare pedidos e ticket médio entre os períodos para interpretar a evolução da receita.",
    ],
    dica: "Metas individuais fazem mais sentido quando consideram o perfil de cada um (balcão vs. venda direta).",
    glossario: [
      { termo: "Ticket médio", definicao: "Faturamento ÷ número de notas (vendas) do vendedor no período." },
      { termo: "Taxa de desconto", definicao: "Fórmula: desconto concedido ÷ (faturamento líquido + desconto) × 100. É a taxa sobre o valor antes do desconto." },
      { termo: "Visão sintética", definicao: "Ranking consolidado por vendedor com pedidos, clientes identificados, SKUs distintos, ticket, desconto e faturamento. Consumidores genéricos não entram em clientes únicos." },
      { termo: "Produtos por vendedor", definicao: "Mostra o mix de produtos vendido por cada vendedor, com quantidade, notas, descontos e faturamento no período." },
      { termo: "Visão analítica", definicao: "Detalhe por nota/NF do período, filtrável por vendedor — mostra o que compõe os números do ranking." },
    ],
  },
  geografico: {
    resumo:
      "Distribui as vendas por cidade/UF e mostra o frete rateado — de onde vêm os clientes e quanto custa atendê-los.",
    comoLer: [
      "Concentração em poucas cidades significa mercado regional dependente — expansão passa por diversificar praças.",
      "Frete alto em cidades distantes pode elevar o custo de atendimento de pedidos pequenos — avalie valor mínimo de pedido por região.",
      "A contribuição geográfica mostra quais cidades adicionaram ou retiraram mais receita na comparação selecionada.",
    ],
    dica: "Se uma praça distante gera pouco faturamento e muito frete, considere política de entrega mínima ou parceiro logístico local.",
    glossario: [
      { termo: "UF", definicao: "Unidade Federativa do endereço do cliente, obtida do campo cliente_uf da API. Registros sem UF são agrupados como '—'." },
      { termo: "Visão por UF", definicao: "Faturamento, pedidos, clientes e cidades consolidados por estado; clique em uma UF para detalhar suas cidades." },
      { termo: "Visão por cidade", definicao: "Detalhamento das cidades do período, opcionalmente limitado a uma UF selecionada." },
      { termo: "Visão sintética", definicao: "Resumo agregado em uma linha por UF ou cidade." },
      { termo: "Visão analítica", definicao: "Detalhe no nível da nota fiscal, filtrável por cidade." },
    ],
  },
  compras: {
    resumo:
      "Cruza as vendas do período com as devoluções de venda (EDV) e o saldo do Kardex para decidir o que comprar: demanda, estoque, cobertura, valorização e sugestão de compra.",
    comoLer: [
      "A curva ABC aqui é calculada pela demanda líquida (quantidade), não pelo faturamento — nas compras o que importa é quanto repor, não quanto rendeu.",
      "Ruptura e crítica são o foco do dia: produto com demanda e estoque zerado já está perdendo venda.",
      "Capital parado indica onde o dinheiro está travado (cobertura acima do dobro do alvo ou produto sem demanda no período).",
      "A cobertura alvo é escolhida na tela (15 a 90 dias) e é a única premissa do relatório: a sugestão de compra depende dela.",
      "Os cards de decisão respeitam os filtros aplicados na tabela; os números da faixa de base são do período inteiro.",
    ],
    dica: "Comece pelas rupturas de curva A, depois críticas — e use o excesso/sem demanda para negociar devolução ou queima antes de comprar mais.",
    glossario: [
      { termo: "Demanda para compras", definicao: "Fórmula: máximo entre 0 e (quantidade vendida − quantidade devolvida em EDV). Limitar a zero evita que produto só devolvido apareça como demanda negativa." },
      { termo: "Curva ABC (por demanda)", definicao: "Fórmula: percorre os produtos em ordem decrescente de demanda líquida e olha o percentual já acumulado antes do item. Acumulado < 80% = A; < 95% = B; restante = C." },
      { termo: "Estoque atual", definicao: "Saldo (kardex_qtde_saldo) do movimento mais recente encontrado no Kardex até hoje, inclusive depois do fim do período consultado. Produto sem movimento aparece como 'sem saldo localizado'." },
      { termo: "Média diária", definicao: "Fórmula: demanda líquida ÷ dias com estoque disponível no período (reconstruídos do Kardex). Sem dias em ruptura a base é o período inteiro. Amostra curta não projeta ritmo: com menos de 15 dias de estoque a base vira o período avaliado, senão 1 dia com 36 vendas geraria 36 por dia." },
      { termo: "Dias em ruptura", definicao: "Mostrado como ruptura/avaliados: dias sem saldo positivo sobre os dias que o produto pôde ser avaliado. O produto só entra na conta a partir do primeiro movimento no período — quem foi cadastrado no meio da janela tem menos dias avaliados que o período inteiro." },
      { termo: "Cobertura", definicao: "Fórmula: estoque atual ÷ média diária, em dias. Usa a mesma média da sugestão (dias com estoque), então cobertura e sugestão nunca se contradizem. Sem demanda ou sem saldo, fica vazia." },
      { termo: "Cobertura alvo", definicao: "Premissa informada na tela (15, 30, 45, 60 ou 90 dias). Não vem do Syspro: é o horizonte de atendimento desejado para a compra." },
      { termo: "Situação de estoque", definicao: "Ruptura = estoque ≤ 0 com demanda; Crítica = cobertura abaixo de metade da alvo; Abaixo do alvo = cobertura menor que a alvo; Saudável = entre a alvo e o dobro; Excesso = acima do dobro da alvo; Sem demanda = nenhuma demanda no período; Sem base de estoque = Kardex sem saldo positivo em nenhum dia do período (base sem controle de estoque); Sem saldo = Kardex sem saldo para o produto." },
      { termo: "Sugestão de compra (un)", definicao: "Fórmula: arredonda para cima (média diária × cobertura alvo − estoque atual), nunca abaixo de zero. Produto com dias em ruptura é projetado no ritmo de quando havia estoque, mas só quando essa base tem pelo menos 15 dias; abaixo disso vale o período avaliado." },
      { termo: "Custo sugestão", definicao: "Fórmula: sugestão de compra × custo de reposição médio. Estimativa gerencial do investimento para atingir a cobertura alvo, não cotação do fornecedor. Sem custo de reposição, o valor fica indisponível (exceto quando não há sugestão)." },
      { termo: "Custo aquisição / reposição (médio)", definicao: "Média ponderada do custo por unidade vendida no período (produto_vlr_custo_aquisicao e produto_vlr_custo_reposicao). Aquisição refere-se ao valor junto ao fornecedor; reposição é o custo efetivo informado pelo Syspro, incluindo impostos e despesas incorporados. Não substituir um pelo outro, nem adicionar esses componentes novamente." },
      { termo: "Estoque a custo aquisição / reposição", definicao: "Fórmula: custo médio × saldo não negativo. Reposição é o capital gerencial; aquisição é apenas referência complementar para compras. Sem custo válido ou saldo localizado, a valorização fica indisponível." },
      { termo: "Venda líquida real", definicao: "Fórmula: valor vendido − valor devolvido em EDV, usando o total líquido do item (desconto abatido, frete/outros somados)." },
      { termo: "Margem", definicao: "Fórmula: (venda líquida real − custo de reposição × quantidade líquida) ÷ venda líquida real. Usa apenas reposição. No agregado, a margem usa somente a receita líquida dos produtos com estimativa de CMV; a cobertura da demanda mostra a base estimada, não a cobertura de linhas de venda." },
      { termo: "CMV gerencial (reposição)", definicao: "Fórmula: custo de reposição médio × quantidade líquida real (considera EDV). É uma estimativa gerencial pelo custo das vendas no período, não o CMV contábil. Não usa aquisição como fallback." },
      { termo: "Capital parado", definicao: "Soma do estoque a custo de reposição dos produtos em excesso e sem demanda. É dinheiro imobilizado sem giro no período." },
      { termo: "Devoluções EDV", definicao: "Somente o grupo EDV (emissão de devolução de venda) reduz quantidade e valor vendidos. EDC é devolução de compra e não abate vendas." },
      { termo: "Vínculo venda ↔ Kardex", definicao: "Feito exclusivamente pelo ID interno do produto (produto_id ↔ produto_id_produto). Código auxiliar e descrição aparecem na tela, mas não são usados para casar registros." },
    ],
  },
  entregas: {
    resumo:
      "Acompanha cada DAV etapa por etapa — separação, saída para entrega e fechamento — medindo o tempo gasto em CADA etapa, para mostrar onde o processo trava e onde a operação perde dinheiro.",
    comoLer: [
      "Cada alerta mede só a etapa dele: separação (venda → separado), saída (separado → saída) e fechamento (saída → fechamento).",
      "Verde = dentro do limite; vermelho = estourou; âmbar com reticências = etapa ainda em andamento (tempo medido até agora).",
      "A tela abre em 'Somente entrega' e 'Aberto': pedidos de balcão (retirada) e entregues ficam fora, porque não passam pelo fluxo de entrega.",
      "A coluna Legenda é a legenda do próprio Syspro (STATUS2): Pendente, Em separação, Separado, Em entrega, Entregue, Desistência.",
      "'Viagens perdidas' são pedidos que saíram para entrega e voltaram como desistência — custo de entrega sem receita.",
      "O Syspro registra o fim da separação ('Separado'), não o início — por isso a etapa de separação cobre separação + conferência juntas.",
    ],
    dica: "Comece pelos 'Atrasados' e olhe o percentual no prazo de cada etapa: a etapa com mais pedidos fora do limite é onde a operação perde tempo. 'Fechamento' costuma ser o gargalo real.",
    glossario: [
      { termo: "Pedido x orçamento", definicao: "O Syspro grava os dois no mesmo cadastro: TP_PEDIDO = 'PV' é pedido de venda e 'DAV-OR' é orçamento. A tela abre somente com pedidos; orçamentos ficam no filtro de documento e recebem a etiqueta 'orç'." },
      { termo: "Em lançamento", definicao: "Documento sem número (NUMERO = 0) ainda não é pedido: está em digitação no caixa ou foi cancelado antes de virar pedido. Fica fora do padrão 'Aberto' e aparece no chip ao lado do título e no filtro de status." },
      { termo: "Documento em aberto", definicao: "Status diferente de CANCELADO e de FECHADO, com número de pedido válido. É o padrão da tela." },
      { termo: "Atendimento", definicao: "ENTREGA = SIM vai para entrega; ENTREGA = NÃO é balcão (o cliente retira). Só a entrega passa por saída e fechamento, por isso o padrão é 'Somente entrega'." },
      { termo: "Legenda", definicao: "STATUS2 do pedido no Syspro, exibida como está no ERP. O filtro de legenda usa exatamente esse campo, então o filtro e a coluna nunca divergem." },
      { termo: "Venda (D)", definicao: "Horário em que o pedido foi registrado (PEDIDO.HR_VENDA). É a origem de todos os cálculos." },
      { termo: "Separado (H)", definicao: "Horário em que a separação/conferência terminou (PEDIDO.HR_SEPARADO). O início da separação não é registrado pelo Syspro." },
      { termo: "Alerta separação", definicao: "Fórmula: separado (H) − venda (D). Limite 15 min. Como o início da separação não existe no Syspro, este tempo cobre separação + conferência." },
      { termo: "Saída (J)", definicao: "Horário em que a entrega saiu para a rua (ENTREGA.HR_SAIDA)." },
      { termo: "Alerta saída", definicao: "Fórmula: saída (J) − separado (H). Limite 30 min." },
      { termo: "Fechamento (L)", definicao: "Horário de finalização da DAV (PEDIDO.HR_FECHAMENTO). Quando o pedido está aberto o Syspro repete o horário da venda; a tela descarta esse valor." },
      { termo: "Alerta fechamento", definicao: "Fórmula: fechamento (L) − saída (J). Limite provisório de 50 min, ainda a definir." },
      { termo: "Ciclo total", definicao: "Fórmula: saída (J) − venda (D). Sem limite: mede o tempo total do cliente até a mercadoria sair." },
      { termo: "Atrasados", definicao: "Pedidos em aberto que estouraram o limite em separação, saída ou fechamento, ou que continuam parados sendo de um dia anterior." },
      { termo: "Viagens perdidas", definicao: "Pedidos que saíram para entrega e voltaram como DESISTENCIA. O detalhe mostra o valor que deixou de ser recebido." },
      { termo: "Taxa de desistência", definicao: "Fórmula: desistências com saída ÷ pedidos que saíram para entrega × 100." },
      { termo: "Entregas em aberto", definicao: "Pedidos de entrega que ainda não foram entregues nem cancelados, com o valor em jogo na operação." },
      { termo: "Em andamento", definicao: "Etapa que começou e ainda não terminou: o tempo é medido do início até agora e aparece com reticências. Vale só para pedidos do dia." },
      { termo: "Percentual no prazo", definicao: "Fórmula: pedidos concluídos dentro do limite da etapa ÷ pedidos com a etapa medida. Etapas em andamento não entram na conta." },
    ],
  },
  margens: {
    resumo:
      "Mostra o lucro bruto e a margem de cada produto antes e depois das devoluções de venda (EDV), usando o custo de reposição informado pela API.",
    comoLer: [
      "A margem 'depois EDV' é a que vale para gestão: é o que sobrou de receita após o cliente devolver.",
      "O impacto das EDVs mostra quanto o lucro caiu por devolução — se for grande em poucos produtos, o problema é específico, não geral.",
      "Produtos vendidos sem custo informado ficam fora do cálculo e aparecem separados em 'faturamento sem custo' — nunca estime custo por conta própria.",
      "Margem negativa em produto de giro alto é sinal de preço desatualizado ou custo subiu sem repasse.",
      "Este relatório não depende de saldo de estoque: ele só olha vendas, devoluções e custo.",
    ],
    dica: "Cruze os produtos com margem negativa da curva A com a análise de compras: normalmente é preço de tabela antigo que precisa de reajuste antes de repor.",
    glossario: [
      { termo: "Custo de reposição (médio)", definicao: "Fórmula: média ponderada de produto_vlr_custo_reposicao pelas unidades vendidas no período. É o único custo usado para margem comercial (inclui impostos, frete e outras despesas)." },
      { termo: "Lucro bruto antes EDV", definicao: "Fórmula: valor vendido − (custo de reposição médio × quantidade vendida)." },
      { termo: "Lucro bruto depois EDV", definicao: "Fórmula: venda líquida real − (custo de reposição médio × quantidade líquida real), onde quantidade líquida real = vendida − devolvida." },
      { termo: "Margem antes EDV", definicao: "Fórmula: lucro bruto antes EDV ÷ valor vendido × 100." },
      { termo: "Margem depois EDV", definicao: "Fórmula: lucro bruto depois EDV ÷ venda líquida real × 100. É a margem que aparece no card principal e nos filtros." },
      { termo: "Impacto das EDVs", definicao: "Fórmula: lucro depois EDV − lucro antes EDV. Equivale ao custo das unidades devolvidas menos o valor devolvido: negativo quando a devolução custou mais que o custo da mercadoria." },
      { termo: "Faturamento sem custo", definicao: "Soma da venda líquida dos produtos em que a API não informou custo de reposição. Fica fora de todo cálculo de lucro e margem." },
      { termo: "Cobertura de custo", definicao: "Fórmula: faturamento dos itens com custo ÷ faturamento líquido total × 100. Abaixo de 100% significa que parte da receita não entra na margem." },
      { termo: "Margem negativa / baixa", definicao: "Negativa: margem depois EDV < 0. Baixa: margem entre 0% e 20%. Ambas exigem custo de reposição informado para serem classificadas." },
      { termo: "Devoluções EDV", definicao: "Somente o grupo EDV do Kardex (emissão de devolução de venda) reduz quantidade e valor. EDC é devolução de compra e não entra." },
      { termo: "Consolidação por empresa", definicao: "Quando mais de uma filial é selecionada, cada linha traz a empresa de origem. A seleção respeita apenas as empresas liberadas para o seu usuário." },
    ],
  },
  financeiro: {
    resumo:
      "Separa o faturamento por forma de pagamento declarada e por tipo de documento fiscal, em visões independentes.",
    comoLer: [
      "Forma de pagamento dominante indica o perfil do cliente (cartão/pix = balcão; convênio = venda faturada).",
      "NF-e (modelo 55) = venda direta/faturada; NFC-e (modelo 65) = venda de balcão. A proporção entre elas define o tipo de operação.",
    ],
    dica: "Se o convênio/NF-e é relevante, a gestão de prazo e inadimplência merece tanta atenção quanto a venda de balcão.",
    glossario: [
      { termo: "NF-e (modelo 55)", definicao: "Nota Fiscal eletrônica — venda faturada (empresa para empresa)." },
      { termo: "NFC-e (modelo 65)", definicao: "Nota de balcão/consumidor final (PDV), emitida no caixa." },
      { termo: "Forma de pagamento", definicao: "Meio informado na nota fiscal, como Pix, cartão, dinheiro ou faturado. Mede o mix declarado, não liquidação financeira." },
      { termo: "Taxa de desconto", definicao: "Fórmula: desconto concedido ÷ (faturamento líquido + desconto) × 100. É a taxa sobre o valor antes do desconto." },
      { termo: "Visão por documento fiscal", definicao: "Agrupa as notas por modelo de emissão, como NF-e (55) e NFC-e (65)." },
      { termo: "PDV", definicao: "Ponto de Venda — operação de balcão, com cupom fiscal." },
    ],
  },
};

/** Termos exibidos no Panorama do período (comuns a todos os relatórios). */
const TERMOS_PANORAMA = [
  { termo: "Faturamento", definicao: "Valor final das vendas do período, com descontos abatidos e frete/seguro/outros somados." },
  { termo: "Pedidos / NF", definicao: "Quantidade de notas fiscais emitidas no período — cada documento conta como uma venda." },
  { termo: "Ticket médio", definicao: "Faturamento do período ÷ número de notas. Valor médio de cada venda." },
  { termo: "Clientes identificados", definicao: "Clientes distintos identificados que compraram no período. Consumidores genéricos de balcão são excluídos para tornar a comparação comercial mais representativa." },
  { termo: "Variação vs. período anterior", definicao: "Compara o valor atual com o período escolhido no seletor. Quando a base anterior é zero, o sistema mostra 'Sem base' em vez de atribuir artificialmente +100%." },
  { termo: "Consolidação por empresa", definicao: "Exibida quando duas ou mais empresas são selecionadas. Mantém os totais de cada unidade separados para explicar a participação no resultado consolidado; os rankings abaixo continuam representando o grupo selecionado." },
];

// Todo relatório usa o Panorama, então todo guia ganha os termos correspondentes.
// Exceção: Compras e Vendas & Margem têm tela própria (sem Panorama), então não herdam esses termos.
const GUIAS_SEM_PANORAMA = new Set(["compras", "margens", "entregas"]);
for (const [chave, guia] of Object.entries(GUIAS_RELATORIOS)) {
  if (GUIAS_SEM_PANORAMA.has(chave)) continue;
  const existentes = new Set((guia.glossario ?? []).map((item) => item.termo));
  guia.glossario = [
    ...(guia.glossario ?? []),
    ...TERMOS_PANORAMA.filter((item) => !existentes.has(item.termo)),
  ];
}

/** Tooltip inline para explicar termos no cabeçalho de tabelas/cards */
export function TermoExplicado({
  termo,
  definicao,
  icone: Icone = Info,
}: {
  termo: string;
  definicao: string;
  icone?: LucideIcon;
}) {
  return (
    <span className="group relative inline-flex cursor-help items-center gap-1 border-b border-dotted border-muted-foreground/50">
      {termo}
      <Icone className="size-3 text-muted-foreground" />
      <span className="pointer-events-none absolute bottom-full left-1/2 z-[100] mb-2 hidden w-72 max-w-[calc(100vw-2rem)] -translate-x-1/2 whitespace-normal rounded-lg border border-border bg-popover p-3 text-[length:var(--texto-xs)] font-normal leading-relaxed text-popover-foreground shadow-xl group-hover:block">
        {definicao}
      </span>
    </span>
  );
}

/** Glossário recolhível — listado no rodapé do conteúdo de cada relatório */
export function GlossarioRelatorio({
  itens,
  guia,
  relatorioLabel,
}: {
  itens: { termo: string; definicao: string }[];
  guia: GuiaRelatorio;
  relatorioLabel: string;
}) {
  const destino = useReportFooter();
  const conteudo = (
    <Dialog>
      <div className="no-print flex min-w-0 items-center">
        <DialogTrigger asChild>
          <button type="button" className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary sm:min-h-8 any-pointer-coarse:min-h-11">
            <HelpCircle className="size-4 shrink-0" aria-hidden="true" />
            Ajuda e definições<span className="sr-only"> · {relatorioLabel}</span>
          </button>
        </DialogTrigger>
      </div>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Ajuda · {relatorioLabel}</DialogTitle>
          <DialogDescription>{guia.resumo}</DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-4">
        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Lightbulb className="size-3.5" />
            Como interpretar este relatório
          </h3>
          <ul className="space-y-1">
            {guia.comoLer.map((item) => (
              <li key={item} className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-primary/60" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          {guia.dica ? (
            <div className="rounded-md bg-atencao/10 px-3 py-2 text-xs leading-relaxed text-atencao">
              <span className="font-bold">Dica: </span>{guia.dica}
            </div>
          ) : null}
        </section>
        {itens.length > 0 ? (
          <section className="border-t border-border/60 pt-3">
            <h3 className="mb-2 text-xs font-bold text-foreground">Definições dos termos</h3>
            <dl className="divide-y divide-linha">
              {itens.map((item) => (
                <div key={item.termo} className="grid min-w-0 gap-1 py-2 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:gap-4">
                  <dt className="break-words text-xs font-semibold text-foreground">{item.termo}</dt>
                  <dd className="min-w-0 break-words text-xs leading-relaxed text-muted-foreground">{item.definicao}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
      </div>
      </DialogContent>
    </Dialog>
  );
  return destino ? createPortal(conteudo, destino) : conteudo;
}
