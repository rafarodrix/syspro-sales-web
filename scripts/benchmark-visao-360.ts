import { performance } from "node:perf_hooks";
import { analises360 } from "../src/lib/visao-360-analytics";
import { linhasDetalhes360,celulasDetalhes360 } from "../src/lib/visao-360-detalhes";
import { resumoVendas,consolidarProdutosVenda } from "../src/lib/vendas";
import type { VendaProduto } from "../src/lib/syspro-api";
const tamanhos=[30,365,1000,10000,50000];
const periodo={inicial:"2026-01-01",final:"2026-12-31"};
for(const empresas of [1,5])for(const n of tamanhos){
 const vendas:VendaProduto[]=Array.from({length:n},(_,i)=>({empresa_codigo:String(i%empresas+1),nf_numero:String(i),cliente_nome:"Cliente "+i%1000,cliente_cidade:"Cidade",cliente_uf:"MG",produto_id:String(i%2000),produto_descricao:"Produto "+i%2000,produto_departamento:"Departamento "+i%20,produto_un:"UN",produto_qtde:1,produto_vlr_item:100,produto_vlr_total_item:100,produto_vlr_icms_stb:0,produto_vlr_desconto:0,produto_vlr_frete:0,produto_vlr_custo_reposicao:60,vendedor_nome:"Vendedor "+i%10,nf_dt_emissao:String(i%28+1).padStart(2,"0")+"/"+String(i%12+1).padStart(2,"0")+"/2026",nf_modelo:"55",nf_forma_pagto:"PIX"}));
 const resumo=resumoVendas(vendas),produtos=consolidarProdutosVenda(vendas);
 const tempos:number[]=[],exportacao:number[]=[];let heapDelta=0,totalLinhas=0;
 for(let rodada=0;rodada<4;rodada++){
  const antes=process.memoryUsage().heapUsed;const t=performance.now();
  const d=analises360(vendas,vendas,periodo,{produtos,faturamentoAtual:resumo.faturamento,faturamentoAnterior:resumo.faturamento});
  const elapsed=performance.now()-t;
  const inicioExport=performance.now();
  const linhas=linhasDetalhes360({empresa:"Fixture",periodo,comparacao:periodo,vendas,anteriores:vendas,produtos,resumo,resumoAnterior:resumo});
  const celulas=celulasDetalhes360(linhas,"xlsx");
  const tempoExport=performance.now()-inicioExport,depois=process.memoryUsage().heapUsed;
  totalLinhas=celulas.length;
  const receita=linhas.filter(l=>l[0]==="Evolução diária — atual"&&l[4]==="Faturamento").reduce((s,l)=>s+Number(l[5]??0),0);
  if(Math.abs(d.evolucao.reduce((s,p)=>s+p.receita,0)-resumo.faturamento)>0.01||Math.abs(receita-resumo.faturamento)>0.01)throw Error("Receita não reconciliada");
  if(rodada>0){tempos.push(elapsed);exportacao.push(tempoExport);heapDelta=Math.max(heapDelta,depois-antes);}
 }
 console.log(JSON.stringify({registros:n,empresas,linhasExportadas:totalLinhas,medianaAgregacaoMs:tempos.sort((a,b)=>a-b)[1],medianaPreparoExportacaoMs:exportacao.sort((a,b)=>a-b)[1],heapDeltaObservadoBytes:heapDelta,rodadas:3,node:process.version,escopo:"CPU com resumo e produtos pré-calculados; não mede DOM, serialização XLSX ou renderização PDF"}));
}
