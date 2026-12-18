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
import { analisarSeparacao, resumirSeparadores, resumirOperacaoSeparacao, coberturaPedidos, chaveResponsavelPedido, passaFiltroPedidoSeparacao, pedidoEmOperacaoSeparacao, estadoLinhaSeparacao, ROTULOS_SEPARACAO, FILTROS_ATENDIMENTO, FILTROS_STATUS, formatarDuracaoMinutos, type FiltroStatus, type FiltroAtendimento, type LinhaPedido } from "@/lib/pedidos";
import { Badge } from "@/components/ui/badge";
import { formatarNumero } from "@/lib/formatters";

const numero = (v:number|null|undefined) => v == null ? "—" : formatarNumero(v,1);
const hora = (v:string|null) => v?.slice(0,5) ?? "—";
export function SeparacaoView({empresaId,empresaNome,periodoInicial360}:{empresaId:string;empresaNome:string;periodoInicial360?:Periodo}) {
  const {periodo,setPeriodo,periodoConsultado,linhas,loading,erro,rotaNaoLiberada,consultar} = useConsultaPedidos(empresaId,"separacao",periodoInicial360);
  const [busca, setBusca] = useState("");
  const [visao,setVisao] = useState<"analitico"|"sintetico">("analitico");
  const [responsavel,setResponsavel] = useState<string|null>(null);
  const [situacao,setSituacao] = useState("todas");
  const [atendimento,setAtendimento] = useState<FiltroAtendimento>("todos");
  const [status,setStatus] = useState<FiltroStatus>("todos");
  const base = useMemo(()=>linhas.filter(p=>pedidoEmOperacaoSeparacao(p) && (atendimento==="todos" || p.entrega===(atendimento==="entrega"))),[linhas,atendimento]);
  const universo = useMemo(()=>visao==="sintetico"?base:linhas.filter(p=>passaFiltroPedidoSeparacao(p,atendimento,status)),[base,linhas,atendimento,status,visao]);
  const lancamentos = useMemo(()=>linhas.filter(p=>passaFiltroPedidoSeparacao(p,atendimento,"lancamento")).length,[linhas,atendimento]);
  const filtroSeparador = useMemo(()=>[...new Map(universo.map(p=>[chaveResponsavelPedido(p,"separacao"),p.separador??"Sem separador identificado"])).entries()].sort((a,b)=>a[1].localeCompare(b[1],"pt-BR")),[universo]);
  const limpar=()=>{setBusca("");setSituacao("todas");setResponsavel(null);setAtendimento("todos");setStatus("todos");};
  const filtradas = useMemo(()=>{ const corresponde = prepararPesquisa(busca); return universo.filter(p=>{
    if(visao==="analitico" && situacao!=="todas" && estadoLinhaSeparacao(p)!==situacao) return false;
    if(responsavel && chaveResponsavelPedido(p,"separacao")!==responsavel) return false;
    return corresponde(visao==="sintetico"?[{valor:p.separador}]:[{valor:p.numero,tipo:"codigo"},{valor:p.cliente},{valor:p.separador}]);
  }); },[universo,busca,situacao,responsavel,visao]);
  const ranking = useMemo(()=>visao==="sintetico"?resumirSeparadores(filtradas):[],[filtradas,visao]);
  const resumo = useMemo(()=>resumirOperacaoSeparacao(base),[base]);
  const cobertura = useMemo(()=>coberturaPedidos(universo),[universo]);
  const medidas=useMemo(()=>new Map(universo.map(p=>[p,analisarSeparacao(p)])),[universo]);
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
        {rotulo:"Sem registro",valor:formatarNumero(resumo.semRegistro,0),definicao:"Pedidos que avançaram sem conclusão de separação registrada."},
      ]}/>
      <ReportBarraVisao><ReportViewSelector view={visao} onViewChange={v=>{setVisao(v);setResponsavel(null);setSituacao("todas");setStatus("todos");setBusca("");}} options={[{value:"analitico",label:"Analítico",icon:FileText},{value:"sintetico",label:"Sintético",icon:LayoutList}]}/></ReportBarraVisao>
      {visao==="analitico"&&lancamentos>0&&<button type="button" className="self-start min-h-11 rounded-md px-2 text-xs font-medium text-atencao hover:bg-muted sm:min-h-9" onClick={()=>{setStatus("lancamento");setSituacao("todas");setResponsavel(null);}}>{lancamentos} em lançamento</button>}
      <DataFilterBar busca={busca} onBuscaChange={setBusca} placeholder={visao==="sintetico"?"Separador":"DAV, cliente ou separador"} temFiltrosAtivos={Boolean(busca)||situacao!=="todas"||Boolean(responsavel)||atendimento!=="todos"||status!=="todos"} onLimpar={limpar}>
        <FiltroRelatorio rotulo="Atendimento" valor={atendimento} onChange={v=>{setAtendimento(v as FiltroAtendimento);setResponsavel(null);}} opcoes={FILTROS_ATENDIMENTO}/>
        {visao==="analitico"&&<>
          <FiltroRelatorio rotulo="Status do pedido" valor={status} onChange={v=>{setStatus(v as FiltroStatus);setSituacao("todas");setResponsavel(null);}} opcoes={FILTROS_STATUS.map(f=>({...f,rotulo:f.valor==="todos"?"Todos os pedidos":f.rotulo}))}/>
          <FiltroRelatorio rotulo="Situação da separação" valor={situacao} onChange={setSituacao} opcoes={[{valor:"todas",rotulo:"Todas as situações"},...Object.entries(ROTULOS_SEPARACAO).filter(([v])=>v!=="lancamento"||status==="lancamento").map(([valor,rotulo])=>({valor,rotulo}))]}/>
          <FiltroRelatorio rotulo="Separador" valor={responsavel??"todos"} onChange={v=>setResponsavel(v==="todos"?null:v)} opcoes={[{valor:"todos",rotulo:"Todos os separadores"},...filtroSeparador.map(([valor,rotulo])=>({valor,rotulo}))]}/>
        </>}
      </DataFilterBar>
      {visao==="analitico" ? <ReportTable<LinhaPedido> listaDisponivel label="pedidos" caption="Separação — Analítico" exportObservacoes="Todos os pedidos efetivados por padrão. Indicadores operacionais excluem cancelamentos, desistências e lançamentos. Venda → separado inclui espera e conferência. Sem horários não há estimativa." unavailableColumnIds={[...(cobertura.itens?[]:["itens","complexidade"]),...(cobertura.produtos?[]:["produtos"]),...(cobertura.unidades?[]:["unidades"]),...(cobertura.inicio?[]:["inicio"]),...(cobertura.espera?[]:["espera"]),...(cobertura.tempoEfetivo?[]:["efetivo"])]} preferenceId={`separacao-pedidos:${empresaId}`} data={filtradas} rowKey={(p,indice)=>p.idPedido?JSON.stringify([p.empresaCodigo,p.idPedido]):JSON.stringify([p.empresaCodigo,p.dataVenda,p.numero,indice])} columns={[
        {id:"data",header:"Data",kind:"date",value:p=>p.dataVenda,cell:p=>p.dataVenda.split("-").reverse().join("/")},
        {id:"dav",header:"DAV",kind:"name",value:p=>p.numero,cell:p=>p.numero},
        {id:"cliente",header:"Cliente",kind:"name",value:p=>p.cliente,cell:p=>p.cliente},
        {id:"atendimento",header:"Atendimento",kind:"name",value:p=>p.entrega?"Entrega":"Balcão",cell:p=>p.entrega?"Entrega":"Balcão"},
        {id:"separador",header:"Separador",kind:"name",value:p=>p.separador??"",cell:p=>p.separador??"—"},
        {id:"situacao",header:"Situação",kind:"name",value:p=>ROTULOS_SEPARACAO[estadoLinhaSeparacao(p)],cell:p=><Badge variant="outline">{ROTULOS_SEPARACAO[estadoLinhaSeparacao(p)]}</Badge>},
        {id:"itens",header:"Linhas",kind:"number",value:p=>p.quantidadeLinhas??null,cell:p=>numero(p.quantidadeLinhas)},
        {id:"produtos",header:"SKUs",kind:"number",value:p=>p.quantidadeProdutos??null,cell:p=>numero(p.quantidadeProdutos)},
        {id:"unidades",header:"Unidades",kind:"number",value:p=>p.quantidadeUnidades??null,cell:p=>numero(p.quantidadeUnidades)},
        {id:"venda",header:"Venda",kind:"name",value:p=>p.horaVenda??"",cell:p=>hora(p.horaVenda)},
        {id:"inicio",header:"Início",kind:"name",value:p=>p.horaSeparacao??"",cell:p=>hora(p.horaSeparacao)},
        {id:"fim",header:"Separado",kind:"name",value:p=>p.horaConferido??"",cell:p=>hora(p.horaConferido)},
        {id:"espera",header:"Fila (min)",kind:"number",value:p=>medidas.get(p)!.espera,cell:p=>numero(medidas.get(p)!.espera)},
        {id:"efetivo",header:"Efetivo (min)",kind:"number",value:p=>medidas.get(p)!.efetivo,cell:p=>numero(medidas.get(p)!.efetivo)},
        {id:"ciclo",header:"Venda → separado (min)",kind:"number",value:p=>medidas.get(p)!.ciclo,cell:p=>numero(medidas.get(p)!.ciclo)},
        {id:"complexidade",header:"Complexidade",kind:"name",value:p=>medidas.get(p)!.complexidade,cell:p=>medidas.get(p)!.complexidade}
      ]}/> : <ReportTable listaDisponivel label="separadores" caption="Separação — Sintético" exportObservacoes="Concluídos por separador. Tempos efetivos e produtividade exigem início e quantidades registrados; ausência não equivale a zero." unavailableColumnIds={ranking.some(p=>p.medidos>0)?[]:["medidos","itens","tempo","produtividade"]} preferenceId={`separacao-ranking:${empresaId}`} data={ranking} rowKey={p=>p.chave} columns={[
        {id:"separador",header:"Separador",kind:"name",value:p=>p.separador,cell:p=><button type="button" className="hover:underline" onClick={()=>{setResponsavel(p.chave);setSituacao("concluidos");setStatus("todos");setBusca("");setVisao("analitico");}}>{p.separador}</button>},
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
