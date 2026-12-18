"use client";
import { useState } from "react";
import { simularPreco } from "@/lib/simulador-preco";
import { formatarMoeda,formatarPercentual } from "@/lib/formatters";
export function SimuladorPreco({custoInicial,precoInicial}:{custoInicial:number;precoInicial:number}){
 const [custo,setCusto]=useState(String(custoInicial>0?custoInicial: ""));
 const [preco,setPreco]=useState(String(precoInicial>0?precoInicial: ""));
 const [desconto,setDesconto]=useState("0"),[despesas,setDespesas]=useState("0"),[alvo,setAlvo]=useState("20");
 const resultado=simularPreco({custo:Number(custo),preco:Number(preco),desconto:Number(desconto),despesasPercentuais:Number(despesas),margemAlvo:Number(alvo)});
 const campos=[{rotulo:"Custo unitário de reposição",valor:custo,set:setCusto},{rotulo:"Preço de venda",valor:preco,set:setPreco},{rotulo:"Desconto (%)",valor:desconto,set:setDesconto},{rotulo:"Despesas de venda não inclusas (%)",valor:despesas,set:setDespesas},{rotulo:"Margem desejada (%)",valor:alvo,set:setAlvo}];
 return <details className="border-t border-linha pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Simular preço e desconto</summary><div className="space-y-3"><div className="grid grid-cols-2 gap-3">{campos.map(c=><label key={c.rotulo} className="text-xs">{c.rotulo}<input type="number" min="0" step="0.01" inputMode="decimal" className="mt-1 block min-h-11 w-full rounded-md border border-linha bg-background px-2 text-sm" value={c.valor} onChange={e=>c.set(e.target.value)}/></label>)}</div>
 {resultado?<dl className="grid grid-cols-2 gap-3">{[["Preço efetivo",formatarMoeda(resultado.liquido)],["Resultado unitário",formatarMoeda(resultado.resultado)],["Margem simulada",formatarPercentual(resultado.margem,2)],["Preço líquido mínimo",formatarMoeda(resultado.precoMinimo)],["Desconto máximo",resultado.descontoMaximo===null?"Reajuste necessário":formatarPercentual(resultado.descontoMaximo,2)]].map(([l,v])=><div key={l}><dt className="text-xs text-muted-foreground">{l}</dt><dd className="num font-medium">{v}</dd></div>)}</dl>:<p role="status" className="text-xs text-muted-foreground">Informe custo e preço positivos; desconto abaixo de 100% e despesas mais margem abaixo de 100%.</p>}
 <p className="text-xs text-muted-foreground">Simulação manual. Use o custo efetivo de reposição do Syspro. Informe somente despesas incidentes sobre a venda que ainda não compõem esse custo; não some novamente impostos, frete ou despesas de aquisição já incorporados. Não altera o ERP.</p></div></details>;
}
