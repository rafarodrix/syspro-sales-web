"use client";
import { FileText, LayoutList } from "lucide-react";
import { ReportViewSelector } from "./relatorios/report-view-toggle";
import { useMemo, useState } from "react";
import { useConsultaPedidos } from "@/hooks/use-consulta-pedidos";
import { PageHeader } from "@/components/ui/page-header";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { DataFilterBar } from "@/components/data-filter-bar";
import { FeedbackState } from "@/components/feedback-state";
import { ReportContext } from "./relatorios/report-context";
import { ReportTable } from "./relatorios/report-table";
import { FiltroRelatorio } from "./relatorios/filtro-relatorio";
import { DateRangeFilter,   type Periodo } from "@/components/date-range-filter";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { analisarSeparacao, resumirSeparadores, coberturaPedidos, chaveResponsavelPedido, situacaoSeparacao, tipoDocumento, emLancamento, formatarDuracaoMinutos, type LinhaPedido } from "@/lib/pedidos";
import { formatarNumero } from "@/lib/formatters";

const numero = (v:number|null|undefined) => v == null ? "—" : formatarNumero(v,1);
const hora = (v:string|null) => v?.slice(0,5) ?? "—";
export function SeparacaoView({empresaId,empresaNome,periodoInicial360}:{empresaId:string;empresaNome:string;periodoInicial360?:Periodo}) {
  const {periodo,setPeriodo,periodoConsultado,linhas,loading,erro,rotaNaoLiberada,consultar} = useConsultaPedidos(empresaId,"separacao",periodoInicial360);
  const [busca, setBusca] = useState("");
  const [visao,setVisao] = useState<"analitico"|"sintetico">("analitico");
  const [responsavel,setResponsavel] = useState<string|null>(null);
  const [situacao,setSituacao] = useState("todas");
  const base = useMemo(()=>linhas.filter(p=>tipoDocumento(p)==="pedido" && !emLancamento(p) && p.status!=="CANCELADO" && p.status2!=="DESISTENCIA"),[linhas]);
  const filtradas = useMemo(()=>base.filter(p=>{
    if(situacao!=="todas" && situacaoSeparacao(p)!==situacao) return false;
    if(responsavel && chaveResponsavelPedido(p,"separacao")!==responsavel) return false;
    const termo=busca.trim().toLocaleLowerCase("pt-BR");
    return [p.numero,p.cliente,p.separador].some(v=>(v??"").toLocaleLowerCase("pt-BR").includes(termo));
  }),[base,busca,situacao,responsavel]);
  const ranking = useMemo(()=>resumirSeparadores(filtradas),[filtradas]);
  const concluidos = base.filter(p=>situacaoSeparacao(p)==="concluidos");
  const emSeparacao = base.filter(p=>situacaoSeparacao(p)==="em-separacao");
  const pendentes = base.filter(p=>situacaoSeparacao(p)==="pendentes").length;
  const semRegistro = base.length-concluidos.length-emSeparacao.length-pendentes;
  const medidos = concluidos.filter(p=>analisarSeparacao(p).efetivo!==null);
  const cobertura = useMemo(()=>coberturaPedidos(base),[base]);
  const media = medidos.length ? medidos.reduce((s,p)=>s+analisarSeparacao(p).efetivo!,0)/medidos.length : null;
  return <ReportContext.Provider value={{titulo:"Separação",preferenceScope:`separacao:${empresaId}`,contexto:{empresaNome,quantidadeEmpresas:1,periodo:periodoConsultado??periodo}}}><div className="flex min-w-0 flex-col gap-4">
    <PageHeader titulo="Análise de Separação"  />
    <SearchToolbar filtros={<DateRangeFilter value={periodo} onChange={setPeriodo} onConsultar={consultar} loading={loading}/>}/>
    {erro ? <FeedbackState variant="error" title={rotaNaoLiberada?"Rota ainda não liberada":"Falha na consulta"} description={erro} onRetry={()=>consultar()}/> : null}
    {loading ? <FeedbackState variant="loading" title="Consultando pedidos"/> : !erro && periodoConsultado ? <>
      <MetricsStrip itens={[
        {rotulo:"Aguardando separação",valor:formatarNumero(pendentes,0)},
        {rotulo:"Em separação",valor:formatarNumero(emSeparacao.length,0)},
        {rotulo:"Separados",valor:formatarNumero(concluidos.length,0)},
        ...(semRegistro ? [{rotulo:"Sem registro",valor:formatarNumero(semRegistro,0),definicao:"Pedidos que avançaram sem conclusão de separação registrada."}] : []),
        {rotulo:"Venda → separado",valor:formatarDuracaoMinutos(resumirSeparadores(base).length ? (()=>{const valores=concluidos.map(p=>analisarSeparacao(p).ciclo).filter((v):v is number=>v!==null);return valores.length?valores.reduce((a,b)=>a+b,0)/valores.length:null;})():null),definicao:"Inclui espera e preparação."},
        ...(medidos.length ? [{rotulo:"Tempo efetivo",valor:formatarDuracaoMinutos(media)}] : [])
      ]}/>
      <ReportViewSelector view={visao} onViewChange={v=>{setVisao(v);setResponsavel(null);}} options={[{value:"analitico",label:"Analítico",icon:FileText},{value:"sintetico",label:"Sintético",icon:LayoutList}]}/>
      {responsavel && <button type="button" className="self-start text-xs text-primary underline" onClick={()=>setResponsavel(null)}>Limpar separador ×</button>}
      <DataFilterBar busca={busca} onBuscaChange={setBusca} placeholder="Buscar DAV, cliente ou separador..." temFiltrosAtivos={Boolean(busca)||situacao!=="todas"||Boolean(responsavel)} onLimpar={()=>{setBusca("");setSituacao("todas");setResponsavel(null);}}>
        <FiltroRelatorio rotulo="Situação" valor={situacao} onChange={setSituacao} opcoes={[{valor:"todas",rotulo:"Todos"},{valor:"pendentes",rotulo:"Aguardando"},{valor:"em-separacao",rotulo:"Em separação"},{valor:"concluidos",rotulo:"Separados"},{valor:"sem-registro",rotulo:"Sem registro"}]}/>
      </DataFilterBar>
      {visao==="analitico" ? <ReportTable<LinhaPedido> caption="Separação — Analítico" hiddenColumnIds={[...(cobertura.itens?[]:["itens","produtos","unidades","complexidade"]),...(cobertura.inicio?[]:["inicio","espera","efetivo"])]} preferenceId={`separacao-pedidos:${empresaId}`} data={filtradas} rowKey={p=>p.idPedido??JSON.stringify([p.empresaCodigo,p.dataVenda,p.numero])} columns={[
        {id:"data",header:"Data",kind:"date",value:p=>p.dataVenda,cell:p=>p.dataVenda.split("-").reverse().join("/")},
        {id:"dav",header:"DAV",kind:"name",value:p=>p.numero,cell:p=>p.numero},
        {id:"cliente",header:"Cliente",kind:"name",value:p=>p.cliente,cell:p=>p.cliente},
        {id:"separador",header:"Separador",kind:"name",value:p=>p.separador??"",cell:p=>p.separador??"—"},
        {id:"itens",header:"Linhas",kind:"number",value:p=>p.quantidadeLinhas??null,cell:p=>numero(p.quantidadeLinhas)},
        {id:"produtos",header:"SKUs",kind:"number",value:p=>p.quantidadeProdutos??null,cell:p=>numero(p.quantidadeProdutos)},
        {id:"unidades",header:"Unidades",kind:"number",value:p=>p.quantidadeUnidades??null,cell:p=>numero(p.quantidadeUnidades)},
        {id:"venda",header:"Venda",kind:"name",value:p=>p.horaVenda??"",cell:p=>hora(p.horaVenda)},
        {id:"inicio",header:"Início",kind:"name",value:p=>p.horaSeparacao??"",cell:p=>hora(p.horaSeparacao)},
        {id:"fim",header:"Separado",kind:"name",value:p=>p.horaConferido??"",cell:p=>hora(p.horaConferido)},
        {id:"espera",header:"Fila (min)",kind:"number",value:p=>analisarSeparacao(p).espera,cell:p=>numero(analisarSeparacao(p).espera)},
        {id:"efetivo",header:"Efetivo (min)",kind:"number",value:p=>analisarSeparacao(p).efetivo,cell:p=>numero(analisarSeparacao(p).efetivo)},
        {id:"ciclo",header:"Venda → separado (min)",kind:"number",value:p=>analisarSeparacao(p).ciclo,cell:p=>numero(analisarSeparacao(p).ciclo)},
        {id:"complexidade",header:"Complexidade",kind:"name",value:p=>analisarSeparacao(p).complexidade,cell:p=>analisarSeparacao(p).complexidade}
      ]}/> : <ReportTable caption="Separação — Sintético" hiddenColumnIds={cobertura.itens&&cobertura.inicio?[]:["medidos","itens","tempo","produtividade"]} preferenceId={`separacao-ranking:${empresaId}`} data={ranking} rowKey={p=>p.chave} columns={[
        {id:"separador",header:"Separador",kind:"name",value:p=>p.separador,cell:p=><button type="button" className="hover:underline" onClick={()=>{setResponsavel(p.chave);setSituacao("concluidos");setBusca("");setVisao("analitico");}}>{p.separador}</button>},
        {id:"pedidos",header:"Concluídos",kind:"number",value:p=>p.pedidos,cell:p=>numero(p.pedidos)},
        {id:"ciclo",header:"Venda → separado",kind:"number",value:p=>p.mediaCiclo,cell:p=>formatarDuracaoMinutos(p.mediaCiclo)},
        {id:"medidos",header:"Pedidos medidos",kind:"number",value:p=>p.medidos,cell:p=>numero(p.medidos)},
        {id:"itens",header:"Itens medidos",kind:"number",value:p=>p.itens,cell:p=>numero(p.itens)},
        {id:"tempo",header:"Minutos medidos",kind:"number",value:p=>p.minutos,cell:p=>numero(p.minutos)},
        {id:"produtividade",header:"Itens/hora de pedido",kind:"number",value:p=>p.itensHora,cell:p=>numero(p.itensHora)}
      ]}/>}
    </>:null}
  </div></ReportContext.Provider>;
}
