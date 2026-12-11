import { analiseEvolucaoVendas, analiseContribuicaoVariacao, consolidarProdutosVenda, rankearProdutosConsolidados, type ProdutoConsolidado, analiseClientes, analiseSazonalidade, valorItem } from "@/lib/vendas";
import type { VendaProduto } from "@/lib/syspro-api";
import type { PeriodoAnalitico } from "@/lib/analytics-contract";
import { coberturaRentabilidade } from "@/lib/analytics-contract";
import { situacaoEstoque, rotuloSituacao } from "@/lib/compras-compra";
import type { ItemRelatorioCompras } from "@/lib/relatorio-compras";
export type Barra360 = {rotulo:string;valor:number};
export function pareto360(itens: Barra360[], limite=10) {
 const positivos=itens.filter(i=>Number.isFinite(i.valor)&&i.valor>0).sort((a,b)=>b.valor-a.valor);
 const total=positivos.reduce((s,i)=>s+i.valor,0);
 const outros=positivos.slice(limite).reduce((s,i)=>s+i.valor,0);
 const grupos=[...positivos.slice(0,limite),...(outros>0?[{rotulo:"Demais categorias",valor:outros}]:[])];
 let acumulado=0;
 return {total,excluidos:itens.length-positivos.length,pontos:grupos.map(i=>({...i,acumulado:total>0?(acumulado+=i.valor)/total*100:0}))};
}
export function contribuicao360(anterior:number,atual:number,itens:Barra360[],limite=8) {
 const principais=[...itens].sort((a,b)=>Math.abs(b.valor)-Math.abs(a.valor)).slice(0,limite);
 const residual=atual-anterior-principais.reduce((s,i)=>s+i.valor,0);
 let saldo=anterior;
 const pontos=[{rotulo:"Anterior",inicio:0,fim:anterior,valor:anterior,tipo:"total"}];
 for(const i of [...principais,...(Math.abs(residual)>0.000001?[{rotulo:"Demais / ajuste",valor:residual}]:[])]) {
  const inicio=saldo;saldo+=i.valor;pontos.push({...i,inicio,fim:saldo,tipo:"delta"});
 }
 pontos.push({rotulo:"Atual",inicio:0,fim:atual,valor:atual,tipo:"total"});
 return pontos;
}
export function cobertura360(itens:ItemRelatorioCompras[],alvo:number):Barra360[] {
 const grupos=new Map<string,number>();
 for(const i of itens){const rotulo=rotuloSituacao(situacaoEstoque(i,alvo));grupos.set(rotulo,(grupos.get(rotulo)??0)+1);}
 return [...grupos].map(([rotulo,valor])=>({rotulo,valor}));
}
export function analises360(vendas:VendaProduto[],anteriores:VendaProduto[]|null,periodo:PeriodoAnalitico, compartilhado?: { produtos: readonly ProdutoConsolidado[]; faturamentoAtual: number; faturamentoAnterior?: number }) {
 const evolucao=analiseEvolucaoVendas(vendas,periodo).diario.map(i=>({data:i.periodo,receita:i.faturamento,lucro:coberturaRentabilidade(i.coberturaCusto,i.faturamentoComCusto)==="complete"?i.lucroBruto:null,margem:coberturaRentabilidade(i.coberturaCusto,i.faturamentoComCusto)==="complete"?i.margemBruta:null,cobertura:i.faturamentoComCusto>0?i.coberturaCusto:null}));
 const produtos=rankearProdutosConsolidados(compartilhado?.produtos ?? consolidarProdutosVenda(vendas),Number.MAX_SAFE_INTEGER);
 const clientes=analiseClientes(vendas).itens;
 const diagnostico=anteriores===null?null:analiseContribuicaoVariacao(vendas,anteriores,"departamento",8);
 const waterfall=diagnostico&&anteriores!==null?contribuicao360(compartilhado?.faturamentoAnterior ?? anteriores.reduce((total, venda) => total + valorItem(venda), 0),compartilhado?.faturamentoAtual ?? vendas.reduce((total, venda) => total + valorItem(venda), 0),[...diagnostico.crescimento,...diagnostico.queda].map(i=>({rotulo:i.nome,valor:i.diferenca}))):null;
 const sazonalidade=analiseSazonalidade(vendas,periodo).porMesDiaSemana;
 return {evolucao,waterfall,produtos:pareto360(produtos.map(i=>({rotulo:i.produto,valor:i.faturamento}))),clientes:pareto360(clientes.map(i=>({rotulo:i.nome,valor:i.faturamento}))),sazonalidade,
 matriz:produtos.filter(p=>p.faturamento>0&&coberturaRentabilidade(p.coberturaCusto,p.faturamentoComCusto)==="complete").map(p=>({id:p.id,rotulo:p.produto,receita:p.faturamento,margem:p.margemBruta})),totalProdutos:produtos.length};
}
