"use client";
import { useState,useEffect,useRef } from "react";
import { Button } from "@/components/ui/button";
import { selecionarEstoqueProduto } from "@/lib/produto-360";
import type { RelatorioCompras } from "@/lib/relatorio-compras";
import type { Periodo } from "@/lib/periodo";
import { formatarMoeda,formatarNumero } from "@/lib/formatters";

export function EstoqueProduto360({empresaId,produtoId,unidade,periodo}:{empresaId:string;produtoId:string;unidade:string;periodo:Periodo}){
 const [estado,setEstado]=useState<"inicial"|"loading"|"ok"|"error">("inicial");
 const [dados,setDados]=useState<ReturnType<typeof selecionarEstoqueProduto>>(null);
 const [erro,setErro]=useState("");
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 async function consultar(){
  controller.current?.abort();const c=new AbortController();controller.current=c;
  setEstado("loading");setErro("");setDados(null);
  try{
   const res=await fetch("/api/relatorios/compras",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",signal:c.signal,body:JSON.stringify({empresaId,dtInicial:periodo.inicial,dtFinal:periodo.final})});
   if(!res.ok)throw new Error(res.status===403?"Perfil sem acesso a Compras.":"Estoque indisponível nesta consulta.");
   const rel=await res.json() as RelatorioCompras;
   if(!Array.isArray(rel.itens))throw new Error("Resposta de estoque inválida.");
   if(c.signal.aborted)return;
   setDados(selecionarEstoqueProduto(rel.itens,produtoId,unidade));setEstado("ok");
  }catch(e){if(!c.signal.aborted){setErro(e instanceof Error?e.message:"Estoque indisponível.");setEstado("error");}}
 }
 return <section className="space-y-3 border-t border-linha pt-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-medium">Estoque e reposição</h3><Button type="button" size="sm" variant="outline" disabled={estado==="loading"} onClick={consultar}>{estado==="loading"?"Consultando…":estado==="inicial"?"Consultar estoque":"Consultar novamente"}</Button></div>
 <p className="text-xs text-muted-foreground">Consulta sob demanda pela rotina de Compras autorizada, no mesmo período. O saldo segue a data de referência de Compras; não é necessariamente o saldo no fim do período.</p>
 {estado==="error"&&<p role="alert" className="text-xs text-muted-foreground">{erro}</p>}
 {estado==="ok"&&!dados&&<p role="status" className="text-sm text-muted-foreground">Produto ou unidade não identificados de forma inequívoca na base de Compras.</p>}
 {dados&&<dl className="grid grid-cols-2 gap-3">{[["Saldo localizado",dados.estoqueAtual===null?"—":formatarNumero(dados.estoqueAtual,2)],["Cobertura",dados.semBaseEstoque||dados.coberturaDias===null?"—":formatarNumero(dados.coberturaDias,1)+" dias"],["Dias em ruptura",dados.semBaseEstoque?"—":String(dados.diasEmRuptura)],["Capital ao custo de aquisição",dados.custoEstoqueAquisicao===null?"—":formatarMoeda(dados.custoEstoqueAquisicao)],["Último movimento",dados.dataUltimoMovimento??"—"]].map(([l,v])=><div key={l}><dt className="text-xs text-muted-foreground">{l}</dt><dd className="num font-medium">{v}</dd></div>)}</dl>}
 </section>;
}
