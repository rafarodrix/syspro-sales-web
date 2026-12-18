import { distribuicaoGrafico } from "@/lib/distribuicao-grafico";
import { analises360, rotuloBaseRentabilidade } from "@/lib/visao-360-analytics";
import { agregarMetricasDiarias, rankearProdutosConsolidados, analiseEmpresas, calcularDestaques, type ProdutoConsolidado, type ResumoVendas } from "@/lib/vendas";
import { serieEvolucaoDashboard } from "@/lib/dashboard-series";
import type { VendaProduto } from "@/lib/syspro-api";
import type { PeriodoAnalitico } from "@/lib/analytics-contract";
import { coberturaRentabilidade } from "@/lib/analytics-contract";
import { formatarMoeda,formatarNumero,formatarPercentual } from "@/lib/formatters";

export const COLUNAS_DETALHES_360=["Painel","Recorte / categoria","Empresa / escopo","Referência","Indicador","Valor","Unidade","Disponibilidade"] as const;
export type LinhaDetalhe360=[painel:string,categoria:string,empresa:string,referencia:string,indicador:string,valor:number|null|string,unidade:string,disponibilidade:"Disponível"|"Indisponível"];
export type ContextoDetalhes360={
 empresa:string;periodo:PeriodoAnalitico;comparacao?:PeriodoAnalitico;
 vendas:VendaProduto[];anteriores:VendaProduto[]|null;
 produtos:readonly ProdutoConsolidado[];resumo:ResumoVendas;resumoAnterior:ResumoVendas|null;
};
const janela=(p:PeriodoAnalitico)=>p.inicial+" a "+p.final;

/** Exporta a coleção das análises, não os pontos amostrados nem documentos brutos. */
export function linhasDetalhes360(c:ContextoDetalhes360):LinhaDetalhe360[]{
 const {empresa,periodo,vendas,anteriores,produtos,resumo,resumoAnterior}=c;
 const d=analises360(vendas,anteriores,periodo,{produtos,faturamentoAtual:resumo.faturamento,faturamentoAnterior:resumoAnterior?.faturamento});
 const linhas:LinhaDetalhe360[]=[
  ["Consulta","Período atual",empresa,"","Recorte aplicado",janela(periodo),"","Disponível"],
  ["Consulta","Comparação",empresa,"","Período de comparação",c.comparacao?janela(c.comparacao):null,"",c.comparacao&&anteriores!==null?"Disponível":"Indisponível"],
 ];
 const add=(painel:string,categoria:string,indicador:string,valor:number|null,unidade:string,origem=empresa,referencia="")=>{
   const v=typeof valor==="number"&&Number.isFinite(valor)?valor:null;
   linhas.push([painel,categoria,origem,referencia,indicador,v,unidade,v===null?"Indisponível":"Disponível"]);
 };
 const diaria=(registros:VendaProduto[],p:PeriodoAnalitico,rotulo:string)=>{
  const dias=agregarMetricasDiarias(registros);
  for(const [metrica,nome,unidade] of [["faturamento","Faturamento","BRL"],["notas","Documentos","documentos"],["ticket","Ticket médio","BRL/documento"]] as const){
   for(const ponto of serieEvolucaoDashboard(dias,[],metrica,p))add("Evolução diária — "+rotulo,ponto.data,nome,ponto.total,unidade,empresa,janela(p));
  }
 };
 diaria(vendas,periodo,"atual");
 if(anteriores!==null&&c.comparacao)diaria(anteriores,c.comparacao,"comparação");
 else add("Evolução diária — comparação",c.comparacao?janela(c.comparacao):"Sem período confirmado","Comparação",null,"");
 for(const p of d.evolucao){
  add("Rentabilidade diária",p.data,"Receita",p.receita,"BRL");
  add("Rentabilidade diária",p.data,"Receita coberta",p.receitaCoberta,"BRL");
  add("Rentabilidade diária",p.data,"Lucro bruto coberto",p.lucro,"BRL");
  add("Rentabilidade diária",p.data,"Margem bruta coberta",p.margem,"%");
  add("Rentabilidade diária",p.data,"Cobertura de custo",p.cobertura,"%");
  linhas.push(["Rentabilidade diária",p.data,empresa,"","Base de custo",rotuloBaseRentabilidade(p),"",p.receitaCoberta===null?"Indisponível":"Disponível"]);
 }
 for(const [rotulo,ponte] of [["Ponte de receita — gráfico",d.waterfall],["Ponte de receita — detalhada",d.waterfallCompleto]] as const){
  if(!ponte){add(rotulo,"Comparação","Disponibilidade",null,"");continue;}
  for(const p of ponte){add(rotulo,p.rotulo,p.tipo==="total"?"Total":"Contribuição",p.valor,"BRL");add(rotulo,p.rotulo,"Saldo acumulado",p.fim,"BRL");}
 }
 for(const [titulo,pareto] of [["Pareto de produtos",d.produtos],["Pareto de clientes",d.clientes]] as const){
  add(titulo,"Universo de receita positiva","Total elegível",pareto.total,"BRL");
  add(titulo,"Categorias excluídas","Sem receita positiva",pareto.excluidos,"categorias");
  for(const [visao,pontos] of [["gráfico",pareto.pontos],["detalhes",pareto.detalhes]] as const){
   for(const p of pontos){
    const nome=titulo+" — "+visao,origem=p.empresa??empresa,ref=[p.referencia,p.unidade].filter(Boolean).join(" · ");
    add(nome,p.rotulo,"Receita",p.valor,"BRL",origem,ref);
    add(nome,p.rotulo,"Participação acumulada",p.acumulado,"%",origem,ref);
   }
  }
 }
 const diasSemana=["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
 for(const p of d.sazonalidade){
  const categoria=p.mes+" · "+diasSemana[p.indice];
  add("Sazonalidade",categoria,"Receita média por ocorrência",p.ocorrencias>0?p.faturamentoMedioPorOcorrencia:null,"BRL");
  add("Sazonalidade",categoria,"Ocorrências",p.ocorrencias,"dias");
 }
 for(const p of d.matriz){
  const ref=[p.referencia,p.unidade].filter(Boolean).join(" · ");
  add("Matriz receita × margem",p.rotulo,"Receita",p.receita,"BRL",p.empresa??empresa,ref);
  add("Matriz receita × margem",p.rotulo,"Margem bruta",p.margem,"%",p.empresa??empresa,ref);
 }
 add("Matriz receita × margem","Universo","Produtos elegíveis",d.matriz.length,"produtos");
 add("Matriz receita × margem","Universo","Produtos avaliados",d.totalProdutos,"produtos");
 for(const p of rankearProdutosConsolidados(produtos,Number.MAX_SAFE_INTEGER)){
  const ref=[p.codigo,p.un].filter(Boolean).join(" · "),origem=p.empresaNome??empresa;
  add("Ranking de produtos",p.produto,"Faturamento",p.faturamento,"BRL",origem,ref);
  add("Ranking de produtos",p.produto,"Participação na receita positiva",p.percentual,"%",origem,ref);
  add("Ranking de produtos",p.produto,"Lucro bruto coberto",p.faturamentoComCusto>0?p.lucroBruto:null,"BRL",origem,ref);
  add("Ranking de produtos",p.produto,"Cobertura de custo",p.faturamentoComCusto>0?p.coberturaCusto:null,"%",origem,ref);
  add("Ranking de produtos",p.produto,"Margem com cobertura completa",coberturaRentabilidade(p.coberturaCusto,p.faturamentoComCusto)==="complete"?p.margemBruta:null,"%",origem,ref);
 }
 for(const p of rankearProdutosConsolidados(produtos.filter(p=>p.faturamentoComCusto>0),Number.MAX_SAFE_INTEGER,"lucro")){
  const ref=[p.codigo,p.un].filter(Boolean).join(" · "),origem=p.empresaNome??empresa;
  add("Ranking por lucro coberto",p.produto,"Lucro bruto coberto",p.lucroBruto,"BRL",origem,ref);
  add("Ranking por lucro coberto",p.produto,"Participação no lucro positivo",p.percentual,"%",origem,ref);
  add("Ranking por lucro coberto",p.produto,"Cobertura de custo",p.coberturaCusto,"%",origem,ref);
 }
 for(const p of analiseEmpresas(vendas)){
  add("Participação por empresa",p.nome,"Faturamento",p.faturamento,"BRL",p.nome);
  add("Participação por empresa",p.nome,"Participação",p.percentual,"%",p.nome);
  add("Participação por empresa",p.nome,"Documentos",p.pedidos,"documentos",p.nome);
  add("Participação por empresa",p.nome,"Margem bruta coberta",p.coberturaCusto>0?p.margemBruta:null,"%",p.nome);
 }
 const destaques=calcularDestaques(vendas,resumo);
 if(destaques.melhorDia){add("Destaques",destaques.melhorDia.data,"Melhor dia — faturamento",destaques.melhorDia.total,"BRL");add("Destaques",destaques.melhorDia.data,"Documentos",destaques.melhorDia.pedidos,"documentos");}
 if(destaques.maiorVenda)add("Destaques",destaques.maiorVenda.cliente,"Maior documento faturado",destaques.maiorVenda.total,"BRL",empresa,destaques.maiorVenda.numero);
 for(const [rotulo,item] of [["Vendedor com maior faturamento",destaques.topVendedor],["Departamento líder",destaques.topDepartamento],["Forma de pagamento predominante",destaques.topPagamento]] as const){
  if(item){add("Destaques",item.nome,rotulo,item.total,"BRL");add("Destaques",item.nome,rotulo+" — participação",resumo.faturamento>0?item.percentual:null,"%");}
 }
 for(const [painel,itens] of [["Departamentos",resumo.porDepartamento],["Vendedores",resumo.porVendedor]] as const){
   for(const i of itens){add(painel,i.nome,"Faturamento",i.total,"BRL");add(painel,i.nome,"Participação",i.percentual,"%");}
 }
 const pagamentos=distribuicaoGrafico(resumo.porFormaPagamento);
 for(const i of resumo.porFormaPagamento){add("Formas de pagamento",i.nome,"Faturamento",i.total,"BRL");add("Formas de pagamento",i.nome,"Participação",pagamentos.percentual(i.total),"%");}
 return linhas;
}

/** Números permanecem numéricos no XLSX; CSV usa separador decimal brasileiro. */
export function celulasDetalhes360(linhas:readonly LinhaDetalhe360[],formato:"csv"|"xlsx"|"pdf"):(string|number)[][]{
 return linhas.map(([painel,categoria,empresa,ref,indicador,valor,unidade,estado])=>{
  const exibido=valor===null?(formato==="pdf"?"—":""):typeof valor==="string"?valor:formato==="xlsx"?valor:formato==="csv"?String(valor).replace(".",","):unidade==="%"?formatarPercentual(valor,1):unidade.startsWith("BRL")?formatarMoeda(valor):formatarNumero(valor,0);
  return [painel,categoria,empresa,ref,indicador,exibido,unidade,estado];
 });
}
