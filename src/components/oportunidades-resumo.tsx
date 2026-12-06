"use client";
import { resumirGestao } from "@/lib/oportunidades-gestao";
import { exportarParaCSV } from "@/lib/exportar-csv";
import { Button } from "@/components/ui/button";
import type { Registro,EscopoAcompanhamento } from "@/components/oportunidades-acompanhamento";
import type { Alerta360 } from "@/lib/visao-360-export";
import { formatarMoeda,formatarNumero } from "@/lib/formatters";

const nomes:Record<string,string>={pendente:"Pendente","em-analise":"Em análise","em-tratamento":"Em tratamento",resolvida:"Resolvida"};
export function ResumoGestaoOportunidades({registros,alertas,escopo}:{registros:Registro[];alertas:Alerta360[];escopo:EscopoAcompanhamento}){
 const hoje=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const r=resumirGestao(registros,hoje);
 const porSinal=new Map(registros.map(i=>[i.sinal,i]));
 const porAlerta=new Map(alertas.map(i=>[i.id,i]));
 const ids=[...new Set([...porAlerta.keys(),...porSinal.keys()])];
 function exportar(){
  exportarParaCSV("oportunidades-"+escopo.periodo.inicial+"-"+escopo.periodo.final,
  ["Empresa","Início","Fim","Comparação início","Comparação fim","Sinal","Título","Domínio","Prioridade","Impacto (R$)","Tipo de impacto","Evidência","Ação","Situação","Responsável","Prazo","Observação","Resolução","Última alteração"],
  ids.map(id=>{const a=porAlerta.get(id),t=porSinal.get(id);return [escopo.empresaId,escopo.periodo.inicial,escopo.periodo.final,escopo.anterior?.inicial,escopo.anterior?.final,id,a?.titulo??"Sinal não exibido na consulta",a?.dominio,a?.prioridade,a?.impacto==null?null:formatarMoeda(a.impacto),a?.tipoImpacto,a?.detalhe,a?.acao,t?nomes[t.estado]??t.estado:"Não registrado",t?.responsavelNome??(t?.responsavelId?"Responsável indisponível":""),t?.prazo,t?.observacao,t?.resolvidaEm,t?.updatedAt];}));
 }
 return <section className="space-y-3 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Acompanhamento do recorte</h3><Button size="sm" variant="outline" disabled={!ids.length} onClick={exportar}>Exportar carteira (CSV)</Button></div>
 <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Abertas",String(r.abertas)],["Prazo vencido",String(r.atrasadas)],["Taxa de resolução",r.taxa===null?"—":formatarNumero(r.taxa,1)+"%"],["Tempo médio",r.tempoMedio===null?"—":formatarNumero(r.tempoMedio,1)+" dias"]].map(([l,v])=><div key={l}><dt className="text-xs text-muted-foreground">{l}</dt><dd className="num text-lg font-semibold">{v}</dd></div>)}</dl>
 <p className="text-xs text-muted-foreground">{r.total} oportunidades registradas neste recorte. Tempo médio: {r.resolucoesComData} resoluções com datas. Exportação inclui sinais atuais e registros não exibidos; ausência de sinal não comprova resolução.</p>
 {r.porResponsavel.length>0&&<details><summary className="min-h-11 cursor-pointer py-2 text-xs font-medium">Abertas por responsável</summary><ul className="space-y-2 text-xs">{r.porResponsavel.map(x=><li key={x.responsavelId??"sem"} className="flex justify-between gap-2"><span>{x.responsavelId?registros.find(t=>t.responsavelId===x.responsavelId)?.responsavelNome??"Responsável indisponível":"Sem responsável"}</span><span>{x.total}</span></li>)}</ul></details>}
 </section>;
}
