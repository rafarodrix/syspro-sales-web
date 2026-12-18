"use client";

import { prepararPesquisa } from "@/lib/global-search";
import { FileText, LayoutList } from "lucide-react";
import { ReportBarraVisao, ReportVisaoProvider } from "./relatorios/report-barra";
import { ReportViewSelector } from "./relatorios/report-view-toggle";
import { useMemo, useState } from "react";
import { useConsultaPedidos } from "@/hooks/use-consulta-pedidos";
import { PageHeader } from "@/components/ui/page-header";
import { ReportDiagnostics } from "./relatorios/report-diagnostics";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { DataFilterBar } from "@/components/data-filter-bar";
import { FeedbackState } from "@/components/feedback-state";
import { ReportContext } from "./relatorios/report-context";
import { ReportTable } from "./relatorios/report-table";
import { FiltroRelatorio } from "./relatorios/filtro-relatorio";
import { DateRangeFilter, type Periodo } from "@/components/date-range-filter";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { analisarSeparacao, resumirSeparadores, resumirOperacaoSeparacao, coberturaPedidos, chaveResponsavelPedido, situacaoSeparacao, tipoDocumento, emLancamento, formatarDuracaoMinutos, type LinhaPedido } from "@/lib/pedidos";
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
  const filtradas = useMemo(()=>{ const corresponde = prepararPesquisa(busca); return base.filter(p=>{
    if(situacao!=="todas" && situacaoSeparacao(p)!==situacao) return false;
    if(responsavel && chaveResponsavelPedido(p,"separacao")!==responsavel) return false;
    return corresponde(visao==="sintetico"?[{valor:p.separador}]:[{valor:p.numero,tipo:"codigo"},{valor:p.cliente},{valor:p.separador}]);
  }); },[base,busca,situacao,responsavel,visao]);
  const ranking = useMemo(()=>visao==="sintetico"?resumirSeparadores(filtradas):[],[filtradas,visao]);
  const resumo = useMemo(()=>resumirOperacaoSeparacao(base),[base]);
  const cobertura = useMemo(()=>coberturaPedidos(base),[base]);
  return <ReportContext.Provider value={{titulo:"Separação",preferenceScope:`separacao:${empresaId}`,contexto:{empresaNome,quantidadeEmpresas:1,periodo:periodoConsultado??periodo}}}><ReportVisaoProvider><div className="flex min-w-0 flex-col gap-3">
    <PageHeader titulo="Separação" meta={periodoConsultado ? `${empresaNome} · ${periodoConsultado.inicial} a ${periodoConsultado.final}` : empresaNome}/>
    <SearchToolbar recolherMobile filtros={<DateRangeFilter value={periodo} onChange={setPeriodo} onConsultar={consultar} loading={loading}/>}/>
    {!loading && !erro && periodoConsultado && (periodo.inicial !== periodoConsultado.inicial || periodo.final !== periodoConsultado.final) && <p role="status" className="text-xs text-muted-foreground">Período alterado. Consulte para atualizar os resultados.</p>}
    {erro ? <FeedbackState variant="error" title={rotaNaoLiberada?"Rota ainda não liberada":"Falha na consulta"} description={erro} onRetry={()=>consultar()}/> : null}
    {loading ? <FeedbackState variant="loading" title="Consultando pedidos"/> : !erro && periodoConsultado ? <>
      <MetricsStrip layout="relatorio" itens={[
        {rotulo:"Aguardando separação",valor:formatarNumero(resumo.pendentes,0),definicao:"Pedidos que aguardam início da separação."},
        {rotulo:"Em separação",valor:formatarNumero(resumo.emSeparacao,0),definicao:"Pedidos em processo de separação."},
        {rotulo:"Separados",valor:formatarNumero(resumo.concluidos,0),definicao:"Pedidos com separação concluída."},
        ...(resumo.semRegistro ? [{rotulo:"Sem registro",valor:formatarNumero(resumo.semRegistro,0),definicao:"Pedidos que avançaram sem conclusão de separação registrada."}] : []),
      ]}/>
      <ReportBarraVisao><ReportViewSelector view={visao} onViewChange={v=>{setVisao(v);setResponsavel(null);setSituacao("todas");setBusca("");}} options={[{value:"analitico",label:"Analítico",icon:FileText},{value:"sintetico",label:"Sintético",icon:LayoutList}]}/></ReportBarraVisao>
      {responsavel && <button type="button" className="self-start text-xs text-primary underline" onClick={()=>setResponsavel(null)}>Limpar separador ×</button>}
      <DataFilterBar busca={busca} onBuscaChange={setBusca} placeholder={visao==="sintetico"?"Separador":"DAV, cliente ou separador"} temFiltrosAtivos={Boolean(busca)||situacao!=="todas"||Boolean(responsavel)} onLimpar={()=>{setBusca("");setSituacao("todas");setResponsavel(null);}}>
        {visao==="analitico" && <FiltroRelatorio rotulo="Situação" valor={situacao} onChange={setSituacao} opcoes={[{valor:"todas",rotulo:"Todos"},{valor:"pendentes",rotulo:"Aguardando"},{valor:"em-separacao",rotulo:"Em separação"},{valor:"concluidos",rotulo:"Separados"},{valor:"sem-registro",rotulo:"Sem registro"}]}/>}
      </DataFilterBar>
      {visao==="analitico" ? <ReportTable<LinhaPedido> caption="Separação — Analítico" exportObservacoes="Venda → separado inclui espera e conferência. Início e quantidades dependem de campos ainda indisponíveis no ERP." unavailableColumnIds={[...(cobertura.itens?[]:["itens","complexidade"]),...(cobertura.produtos?[]:["produtos"]),...(cobertura.unidades?[]:["unidades"]),...(cobertura.inicio?[]:["inicio"]),...(cobertura.espera?[]:["espera"]),...(cobertura.tempoEfetivo?[]:["efetivo"])]} preferenceId={`separacao-pedidos:${empresaId}`} data={filtradas} rowKey={(p,indice)=>p.idPedido?JSON.stringify([p.empresaCodigo,p.idPedido]):JSON.stringify([p.empresaCodigo,p.dataVenda,p.numero,indice])} columns={[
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
      ]}/> : <ReportTable listaDisponivel caption="Separação — Sintético" exportObservacoes="Concluídos por separador. Tempos efetivos e produtividade exigem início e quantidades registrados; ausência não equivale a zero." unavailableColumnIds={ranking.some(p=>p.medidos>0)?[]:["medidos","itens","tempo","produtividade"]} preferenceId={`separacao-ranking:${empresaId}`} data={ranking} rowKey={p=>p.chave} columns={[
        {id:"separador",header:"Separador",kind:"name",value:p=>p.separador,cell:p=><button type="button" className="hover:underline" onClick={()=>{setResponsavel(p.chave);setSituacao("concluidos");setBusca("");setVisao("analitico");}}>{p.separador}</button>},
        {id:"pedidos",header:"Concluídos",kind:"number",value:p=>p.pedidos,cell:p=>numero(p.pedidos)},
        {id:"ciclo",header:"Venda → separado (min)",kind:"number",value:p=>p.mediaCiclo,cell:p=>formatarDuracaoMinutos(p.mediaCiclo)},
        {id:"medidos",header:"Pedidos medidos",kind:"number",value:p=>p.medidos,cell:p=>numero(p.medidos)},
        {id:"itens",header:"Itens medidos",kind:"number",value:p=>p.itens,cell:p=>numero(p.itens)},
        {id:"tempo",header:"Minutos medidos",kind:"number",value:p=>p.minutos,cell:p=>numero(p.minutos)},
        {id:"produtividade",header:"Itens/hora de pedido",kind:"number",value:p=>p.itensHora,cell:p=>numero(p.itensHora)}
      ]}/>}
      <ReportDiagnostics tema="Tempos de separação no período consultado" metricas={[
        {label:"Venda → separado",value:formatarDuracaoMinutos(resumo.mediaCiclo),definicao:"Inclui espera e preparação."},
        ...(resumo.medidos ? [{label:"Tempo efetivo",value:formatarDuracaoMinutos(resumo.mediaEfetiva),definicao:"Tempo médio dos pedidos com início e término registrados."}] : []),
      ]}/>
    </>:null}
  </div></ReportVisaoProvider></ReportContext.Provider>;
}
