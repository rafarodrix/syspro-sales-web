import { performance } from "node:perf_hooks";
import { analises360 } from "../src/lib/visao-360-analytics";
import type { VendaProduto } from "../src/lib/syspro-api";
const tamanhos=[30,365,1000,10000,50000];
const periodo={inicial:"2026-01-01",final:"2026-12-31"};
for(const n of tamanhos){
 const vendas:VendaProduto[]=Array.from({length:n},(_,i)=>({empresa_codigo:"1",nf_numero:String(i),cliente_nome:"Cliente "+i%1000,cliente_cidade:"Cidade",cliente_uf:"MG",produto_id:String(i%2000),produto_descricao:"Produto "+i%2000,produto_departamento:"Departamento "+i%20,produto_un:"UN",produto_qtde:1,produto_vlr_item:100,produto_vlr_total_item:100,produto_vlr_icms_stb:0,produto_vlr_desconto:0,produto_vlr_frete:0,produto_vlr_custo_reposicao:60,vendedor_nome:"Vendedor "+i%10,nf_dt_emissao:String(i%28+1).padStart(2,"0")+"/"+String(i%12+1).padStart(2,"0")+"/2026",nf_modelo:"55",nf_forma_pagto:"PIX"}));
 const tempos:number[]=[];let heapDelta=0;
 for(let rodada=0;rodada<4;rodada++){const antes=process.memoryUsage().heapUsed;const t=performance.now();const d=analises360(vendas,vendas,periodo);const elapsed=performance.now()-t;const depois=process.memoryUsage().heapUsed;
 if(Math.abs(d.evolucao.reduce((s,p)=>s+p.receita,0)-n*100)>0.01)throw Error("Receita não reconciliada");
 if(rodada>0){tempos.push(elapsed);heapDelta=Math.max(heapDelta,depois-antes);}
 }
 console.log(JSON.stringify({registros:n,medianaMs:tempos.sort((a,b)=>a-b)[1],heapDeltaObservadoBytes:heapDelta,rodadas:3,node:process.version,escopo:"agregação CPU; não mede DOM ou renderização"}));
}
