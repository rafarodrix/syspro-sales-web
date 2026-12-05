import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { montarBaseComercial } from "../src/lib/comercial-produtos";
import { montarRelatorioCompras } from "../src/lib/relatorio-compras";
import { montarAnaliseMargens } from "../src/lib/analise-margens";
import type { VendaProduto } from "../src/lib/syspro-api";
import type { MovimentoKardex } from "../src/lib/kardex";
const periodo = { inicial: "2026-01-01", final: "2026-12-31" };
for (const n of [1000, 10000, 50000]) {
  const vendas = Array.from({length:n}, (_,i) => ({
    produto_id: String(i%2000), produto_codigo_auxiliar: String(i%2000), produto_descricao: "Produto "+i%2000,
    produto_un: "UN", produto_qtde: 2, produto_vlr_total_liquido: 100, produto_vlr_custo_reposicao: 30,
  } as VendaProduto));
  const movimentos = Array.from({length:n*3}, (_,i) => ({
    produtoIdProduto: String(i%2000), produtoCodigoAuxiliar: String(i%2000), produtoDescricao: "Produto "+i%2000,
    grupoDocumento: i%10===0?"EDV":"EVP", grupoEstoque:"GERAL (1)", documento:String(i),
    dataMovimento: "2026-10-"+String(i%28+1).padStart(2,"0"), quantidadeMovimentada:i%10===0?1:-1,
    valorTotal:50, saldo:i%50, produtoMarca:"Marca "+i%10,
  } as MovimentoKardex));
  const antigo = () => montarAnaliseMargens([{empresaId:"e1",empresaNome:"Empresa",relatorio:montarRelatorioCompras(vendas,movimentos,periodo)}]);
  const novo = () => montarAnaliseMargens([{empresaId:"e1",empresaNome:"Empresa",relatorio:{itens:montarBaseComercial(vendas,movimentos,periodo)}}]);
  const a=antigo(), b=novo();
  assert.deepEqual(b.resumo,a.resumo);
  assert.equal(b.itens.length,a.itens.length);
  b.itens.forEach((item,i)=>{ for(const chave of Object.keys(item) as (keyof typeof item)[]) assert.deepEqual(item[chave],a.itens[i][chave]); });
  const temposA:number[]=[], temposB:number[]=[];
  const medir=(fn:()=>unknown, tempos:number[])=>{const t=performance.now();fn();tempos.push(performance.now()-t);};
  for(let i=0;i<5;i++){if(i%2===0){medir(antigo,temposA);medir(novo,temposB);}else{medir(novo,temposB);medir(antigo,temposA);}}
  const mediana=(v:number[])=>v.sort((a,b)=>a-b)[2];
  console.log(JSON.stringify({vendas:n,movimentos:n*3,legadoMs:mediana(temposA),novoMs:mediana(temposB),paridade:true,node:process.version,escopo:"CPU com dados sintéticos; não mede rede"}));
}
