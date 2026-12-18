"use client";
import { FeedbackState } from "@/components/feedback-state";
import { ReportViewSelector } from "@/components/relatorios/report-view-toggle";
import { useMemo } from "react";
import { ResponsiveContainer,LineChart,Line,BarChart,Bar,Cell,ComposedChart,ScatterChart,Scatter,XAxis,YAxis,CartesianGrid,Tooltip,Legend,ReferenceLine } from "recharts";
import { ChartDataTable } from "./chart-data-table";
import { GraficoBarras } from "./grafico";
import { tooltipStyle } from "@/lib/chart-format";
import { analises360, rotuloBaseRentabilidade, type Barra360 } from "@/lib/visao-360-analytics";
import { rotuloEixo } from "@/lib/chart-scale";
import { formatarDataBr,formatarMoeda,formatarPercentual } from "@/lib/formatters";
import type { ProdutoConsolidado } from "@/lib/vendas";
import type { VendaProduto } from "@/lib/syspro-api";
import type { PeriodoAnalitico } from "@/lib/analytics-contract";
const moeda=(v:number)=>formatarMoeda(v);
const pct=(v:number)=>formatarPercentual(v,1);
const fmt=(v:unknown,f:(n:number)=>string)=>typeof v==="number"&&Number.isFinite(v)?f(v):"Indisponível";
const tick={fontSize:11,fill:"var(--muted-foreground)"};
const categoriaCurta=(v:unknown)=>{const t=String(v??"");return t.length>12?t.slice(0,11)+"…":t;};
function Painel({titulo,nota,children}:{titulo:string;nota:string;children:React.ReactNode}) {
 return <section className="min-w-0 space-y-2 border-t border-linha pt-3"><h3 className="titulo-secao">{titulo}</h3><p className="text-xs text-muted-foreground">{nota}</p>{children}</section>;
}
function Pareto({dados,titulo}:{dados:ReturnType<typeof analises360>["produtos"];titulo:string}) {
 if(!dados.pontos.length)return <Painel titulo={titulo} nota="Concentração sobre a receita positiva."><FeedbackState variant="empty" title="Sem faturamento positivo para concentração"/></Painel>;
 return <Painel titulo={titulo} nota={`Participação sobre a receita positiva; ${dados.excluidos} categorias sem valor positivo excluídas. O gráfico agrupa as demais categorias; a tabela mostra todas as ${dados.detalhes.length} elegíveis.`}>
 <div className="h-48 min-w-0 sm:h-64"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={dados.pontos}><CartesianGrid vertical={false} stroke="var(--linha)"/><XAxis dataKey="rotulo" tick={tick} tickFormatter={categoriaCurta} minTickGap={16}/><YAxis yAxisId="reais" tick={tick} tickFormatter={v=>`R$ ${rotuloEixo(v)}`} width={76}/><YAxis yAxisId="percentual" orientation="right" width={48} domain={[0,100]} tick={tick} tickFormatter={pct}/><Tooltip contentStyle={tooltipStyle} formatter={(v,n)=>[fmt(v,n==="Acumulado"?pct:moeda),n]}/><Legend/><Bar yAxisId="reais" dataKey="valor" name="Receita (R$)" fill="var(--primary)" isAnimationActive={false}/><Line yAxisId="percentual" dataKey="acumulado" name="Acumulado" stroke="var(--foreground)" dot={false} type="linear" isAnimationActive={false}/></ComposedChart></ResponsiveContainer></div>
 <ChartDataTable titulo={titulo} colunas={["Categoria","Empresa","Referência","Receita","Acumulado"]} alinharEsquerda={[0,1,2]} totalLinhas={dados.detalhes.length} obterLinha={i=>{const p=dados.detalhes[i];return {id:p.chave??String(i),cells:[p.rotulo,p.empresa??"—",[p.referencia,p.unidade].filter(Boolean).join(" · ")||"—",moeda(p.valor),pct(p.acumulado)]};}}/>
 </Painel>
}
export function Distribuicao360({titulo,dados,formato="numero"}:{titulo:string;dados:Barra360[];formato?:"numero"|"moeda"}) {
 return <div className="space-y-2"><h4 className="text-sm font-medium">{titulo}</h4>{dados.length?<GraficoBarras dados={dados} rotulo={titulo} formato={formato} altura={Math.max(180,dados.length*34)}/>:<FeedbackState variant="empty" title="Sem categorias observadas"/>}</div>;
}
export function Visao360Charts({vendas,anteriores,periodo,produtos,faturamentoAtual,faturamentoAnterior,metrica,onMetricaChange,pronto=true}:{vendas:VendaProduto[];anteriores:VendaProduto[]|null;periodo:PeriodoAnalitico;produtos:readonly ProdutoConsolidado[];faturamentoAtual:number;faturamentoAnterior?:number;metrica:"lucro"|"margem";onMetricaChange:(valor:"lucro"|"margem")=>void;pronto?:boolean}) {
 const d=useMemo(()=>analises360(vendas,anteriores,periodo,{produtos,faturamentoAtual,faturamentoAnterior}),[vendas,anteriores,periodo,produtos,faturamentoAtual,faturamentoAnterior]);
 const f=metrica==="margem"?pct:moeda;
 const meses=[...new Set(d.sazonalidade.map(i=>i.mes))].sort();
 const dias=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
 const calor=new Map(d.sazonalidade.map(i=>[i.mes+"|"+i.indice,i]));
 const max=d.sazonalidade.reduce((m,i)=>Math.max(m,Math.abs(i.faturamentoMedioPorOcorrencia)),0);
 const matriz=d.matriz.slice(0,100);
 return <section className="min-w-0 space-y-4" aria-label="Inteligência de resultados">
 <Painel titulo="Rentabilidade diária" nota="Lucro e margem sobre a receita com custo de reposição válido. Cobertura inferior a 100% é parcial; dias sem custo válido permanecem indisponíveis.">
 <ReportViewSelector view={metrica} onViewChange={onMetricaChange} ariaLabel="Métrica de rentabilidade" pronto={pronto} options={[{value:"lucro",label:"Lucro bruto coberto"},{value:"margem",label:"Margem bruta coberta"}]}/>
 {d.evolucao.some(p=>p[metrica]!==null)?<div className="h-48 min-w-0 sm:h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={d.evolucao}><CartesianGrid vertical={false} stroke="var(--linha)"/><XAxis dataKey="data" tick={tick} tickFormatter={v=>formatarDataBr(String(v)).slice(0,5)} minTickGap={25}/><YAxis tick={tick} tickFormatter={metrica==="margem"?pct:rotuloEixo} width={64}/><Tooltip contentStyle={tooltipStyle} labelFormatter={v=>formatarDataBr(String(v))} formatter={(v,_nome,item)=>[fmt(v,f), (metrica==="lucro"?"Lucro coberto":"Margem coberta")+" · cobertura "+fmt(item?.payload?.cobertura,pct)]}/><ReferenceLine y={0} stroke="var(--linha)"/><Line dataKey={metrica} name={metrica==="lucro"?"Lucro coberto (R$)":"Margem coberta (%)"} stroke="var(--primary)" strokeWidth={2} type="linear" connectNulls={false} dot={d.evolucao.length<=31||d.evolucao.some(p=>p[metrica]===null)?{r:2}:false} isAnimationActive={false}/></LineChart></ResponsiveContainer></div>:<FeedbackState variant="unavailable" title="Sem receita com custo de reposição válido no período."/>}
 <ChartDataTable titulo="Rentabilidade diária" colunas={["Data","Receita","Receita coberta","Lucro bruto coberto","Margem bruta coberta","Cobertura de custo","Base de custo"]} alinharEsquerda={[0,6]} totalLinhas={d.evolucao.length} obterLinha={i=>{const p=d.evolucao[i];return {id:p.data,cells:[formatarDataBr(p.data),moeda(p.receita),fmt(p.receitaCoberta,moeda),fmt(p.lucro,moeda),fmt(p.margem,pct),fmt(p.cobertura,pct),rotuloBaseRentabilidade(p)]};}}/>
 </Painel>
 <Painel titulo="Contribuição dos departamentos" nota="Ponte da receita anterior à atual. Demais / ajuste reconcilia os grupos não exibidos no gráfico; a tabela mostra as contribuições sem esse agrupamento. Não representa causalidade.">
 {d.waterfall?<><div className="h-48 min-w-0 sm:h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={d.waterfall.map(p=>({...p,faixa:[Math.min(p.inicio,p.fim),Math.max(p.inicio,p.fim)]}))}><CartesianGrid vertical={false} stroke="var(--linha)"/><XAxis dataKey="rotulo" tick={tick} tickFormatter={categoriaCurta} minTickGap={16}/><YAxis tick={tick} tickFormatter={v=>`R$ ${rotuloEixo(v)}`} width={76}/><Tooltip contentStyle={tooltipStyle} formatter={(_v,_n,item)=>[fmt(item?.payload?.valor,moeda),item?.payload?.tipo==="total"?"Total":"Contribuição"]}/><ReferenceLine y={0} stroke="var(--linha)"/><Bar dataKey="faixa" isAnimationActive={false}>{d.waterfall.map((p,i)=><Cell key={i} fill={p.tipo==="total"?"var(--primary)":p.valor<0?"var(--negativo)":"var(--positivo)"}/>)}</Bar></BarChart></ResponsiveContainer></div><ChartDataTable titulo="Ponte de receita" colunas={["Departamento","Contribuição / total","Saldo acumulado"]} totalLinhas={(d.waterfallCompleto??d.waterfall).length} obterLinha={i=>{const p=(d.waterfallCompleto??d.waterfall!)[i];return {id:String(i),cells:[p.rotulo,moeda(p.valor),moeda(p.fim)]};}}/></>:<FeedbackState variant="unavailable" title="Comparação indisponível" description="A contribuição requer um período anterior consultado."/>}
 </Painel>
 <div className="grid min-w-0 gap-3 sm:gap-5 xl:grid-cols-2"><Pareto titulo="Pareto de produtos" dados={d.produtos}/><Pareto titulo="Pareto de clientes" dados={d.clientes}/></div>
 <Painel titulo="Sazonalidade comercial" nota="Receita média por ocorrência de dia da semana no mês; o contrato atual não fornece horário de emissão.">
 <div role="region" aria-label="Sazonalidade por mês e dia da semana" tabIndex={0} className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain rounded-md focus-visible:outline-2 focus-visible:outline-ring"><table className="w-full text-xs"><caption className="sr-only">Receita média por mês e dia da semana</caption><thead><tr><th scope="col">Mês</th>{dias.map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead><tbody>{meses.map(m=><tr key={m}><th scope="row" className="p-2">{m}</th>{dias.map((dia,i)=>{const p=calor.get(m+"|"+i);const v=p&&p.ocorrencias>0?p.faturamentoMedioPorOcorrencia:null;return <td key={dia} className="p-1"><span className="block rounded p-2 text-center num" style={{background:v===null?"var(--muted)":`color-mix(in oklab, var(--${v<0?"negativo":"primary"}) ${max?Math.abs(v)/max*22:0}%, var(--card))`}}>{fmt(v,moeda)}</span></td>})}</tr>)}</tbody></table></div>
 </Painel>
 <Painel titulo="Matriz receita × margem" nota={`Até 100 produtos de maior receita com cobertura de custo completa; ${d.matriz.length} elegíveis de ${d.totalProdutos} produtos. A tabela inclui todos os elegíveis.`}>
 {matriz.length?<><div className="h-56 min-w-0 sm:h-72"><ResponsiveContainer width="100%" height="100%"><ScatterChart><CartesianGrid stroke="var(--linha)"/><XAxis type="number" dataKey="receita" name="Receita (R$)" tick={tick} tickFormatter={rotuloEixo}/><YAxis type="number" dataKey="margem" name="Margem" tick={tick} tickFormatter={pct}/><Tooltip contentStyle={tooltipStyle} formatter={(v,n)=>fmt(v,n==="Margem"?pct:moeda)}/><ReferenceLine y={0} stroke="var(--linha)"/><Scatter data={matriz} fill="var(--primary)" isAnimationActive={false}/></ScatterChart></ResponsiveContainer></div><ChartDataTable titulo="Produtos elegíveis" colunas={["Produto","Empresa","Referência","Receita","Margem"]} alinharEsquerda={[0,1,2]} totalLinhas={d.matriz.length} obterLinha={i=>{const p=d.matriz[i];return {id:p.id,cells:[p.rotulo,p.empresa??"—",[p.referencia,p.unidade].filter(Boolean).join(" · ")||"—",moeda(p.receita),pct(p.margem)]};}}/></>:<FeedbackState variant="unavailable" title="Sem produtos com base de custo completa"/>}
 </Painel>
 </section>;
}
