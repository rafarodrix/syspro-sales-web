"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { erroPeriodo } from "@/lib/periodo";
import { PageHeader } from "@/components/ui/page-header";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { DataFilterBar } from "@/components/data-filter-bar";
import { FeedbackState } from "@/components/feedback-state";
import { ReportTable } from "./relatorios/report-table";
import { FiltroRelatorio } from "./relatorios/filtro-relatorio";
import { DateRangeFilter, periodoUltimos7Dias, salvarPeriodoCookie, type Periodo } from "@/components/date-range-filter";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { analisarSeparacao, resumirSeparadores, montarLinhasPedido, tipoDocumento, emLancamento, formatarDuracaoMinutos, type LinhaPedido, type PedidoSyspro } from "@/lib/pedidos";
import { formatarNumero } from "@/lib/formatters";

function dataLocalIso(data = new Date()) {
  return `${data.getFullYear()}-${String(data.getMonth()+1).padStart(2,"0")}-${String(data.getDate()).padStart(2,"0")}`;
}
const numero = (v:number|null|undefined) => v == null ? "—" : formatarNumero(v,1);
const hora = (v:string|null) => v?.slice(0,5) ?? "—";
export function SeparacaoView({empresaId,empresaNome,periodoInicial360}:{empresaId:string;empresaNome:string;periodoInicial360?:Periodo}) {
  const [periodo, setPeriodo] = useState<Periodo>(() => periodoInicial360 ?? periodoUltimos7Dias());
  const [periodoConsultado, setPeriodoConsultado] = useState<Periodo | null>(null);
  const [linhas, setLinhas] = useState<LinhaPedido[]>([]);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [rotaNaoLiberada, setRotaNaoLiberada] = useState(false);
  const [busca, setBusca] = useState("");
  // Padrão operacional: a tela abre nos pedidos que ainda precisam de ação.


  const consultaAtiva = useRef<AbortController | null>(null);
  const periodoInicial = useRef(periodo);

  const executarConsulta = useCallback(async (proximoPeriodo: Periodo, silenciosa = false) => {
    if (!empresaId) {
      toast.error("Selecione uma empresa.");
      return;
    }
    const erroDatas = erroPeriodo(proximoPeriodo);
    if (erroDatas) { toast.error(erroDatas); return; }
    consultaAtiva.current?.abort();
    const controller = new AbortController();
    consultaAtiva.current = controller;
    setLoading(true);
    setErro(null);
    setRotaNaoLiberada(false);
    try {
      const resposta = await fetch("/api/pedidos?visao=separacao", {
        method: "POST",
        signal: controller.signal,
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresaId,
          dtInicial: proximoPeriodo.inicial,
          dtFinal: proximoPeriodo.final,
          forcarAtualizacao: !silenciosa,
        }),
      });
      const dados = (await resposta.json().catch(() => ({}))) as {
        pedidos?: PedidoSyspro[];
        error?: string;
        rotaNaoLiberada?: boolean;
      };
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      if (!resposta.ok) {
        setRotaNaoLiberada(Boolean(dados.rotaNaoLiberada));
        throw new Error(dados.error || "Erro ao consultar os pedidos.");
      }
      if (!Array.isArray(dados.pedidos)) throw new Error("Resposta inválida dos pedidos.");
      const agora = new Date();
      const montadas = montarLinhasPedido(dados.pedidos, {
        agoraMinutos: agora.getHours() * 60 + agora.getMinutes(),
        hoje: dataLocalIso(agora),
      });
      setLinhas(montadas);
      setPeriodoConsultado({ ...proximoPeriodo });
      salvarPeriodoCookie(proximoPeriodo);
      if (!silenciosa) toast.success(`${montadas.length} pedido(s) no período.`);
    } catch (causa) {
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setPeriodoConsultado(null);
      const mensagem = causa instanceof Error ? causa.message : "Erro ao consultar os pedidos.";
      setErro(mensagem);
      setLinhas([]);
      toast.error(mensagem);
    } finally {
      if (consultaAtiva.current === controller) { consultaAtiva.current = null; setLoading(false); }
    }
  }, [empresaId]);

  useEffect(() => {
    // Schedule once per mounted company; Strict Mode cleanup cancels the initial scheduled call.
    const timer = setTimeout(() => { if (empresaId) void executarConsulta(periodoInicial.current, true); }, 0);
    return () => { clearTimeout(timer); consultaAtiva.current?.abort(); consultaAtiva.current = null; };
  }, [empresaId, executarConsulta]);

  function consultar(proximoPeriodo: Periodo = periodo) {
    return executarConsulta(proximoPeriodo);
  }


  const [visao,setVisao] = useState("pedidos");
  const [situacao,setSituacao] = useState("todas");
  const base = useMemo(()=>linhas.filter(p=>tipoDocumento(p)==="pedido" && !emLancamento(p) && p.status!=="CANCELADO" && p.status2!=="DESISTENCIA"),[linhas]);
  const filtradas = useMemo(()=>base.filter(p=>{
    if(situacao==="pendentes" && (p.horaConferido || p.horaSeparacao)) return false;
    if(situacao==="em-separacao" && (!p.horaSeparacao || p.horaConferido)) return false;
    if(situacao==="concluidos" && !p.horaConferido) return false;
    const termo=busca.trim().toLocaleLowerCase("pt-BR");
    return [p.numero,p.cliente,p.separador].some(v=>(v??"").toLocaleLowerCase("pt-BR").includes(termo));
  }),[base,busca,situacao]);
  const ranking = useMemo(()=>resumirSeparadores(filtradas),[filtradas]);
  const concluidos = base.filter(p=>p.horaConferido);
  const emSeparacao = base.filter(p=>p.horaSeparacao && !p.horaConferido);
  const medidos = concluidos.filter(p=>analisarSeparacao(p).efetivo!==null);
  const comItens = base.filter(p=>p.quantidadeLinhas!=null);
  const media = medidos.length ? medidos.reduce((s,p)=>s+analisarSeparacao(p).efetivo!,0)/medidos.length : null;
  return <div className="flex min-w-0 flex-col gap-4">
    <PageHeader titulo="Análise de Separação" meta={empresaNome+" · Fila, preparação e produtividade"} />
    <SearchToolbar filtros={<DateRangeFilter value={periodo} onChange={setPeriodo} onConsultar={consultar} loading={loading}/>}/>
    {erro ? <FeedbackState variant="error" title={rotaNaoLiberada?"Rota ainda não liberada":"Falha na consulta"} description={erro} onRetry={()=>consultar()}/> : null}
    {loading ? <FeedbackState variant="loading" title="Consultando pedidos"/> : !erro && periodoConsultado ? <>
      <MetricsStrip itens={[
        {rotulo:"Aguardando separação",valor:numero(base.length-concluidos.length-emSeparacao.length)},
        {rotulo:"Em separação",valor:numero(emSeparacao.length)},
        {rotulo:"Separados",valor:numero(concluidos.length)},
        {rotulo:"Tempo efetivo médio",valor:formatarDuracaoMinutos(media),detalhe:medidos.length+" pedidos com início e fim"},
        {rotulo:"Cobertura de itens",valor:comItens.length+" / "+base.length,detalhe:"Pedidos com quantidade informada"}
      ]}/>
      <p className="text-xs text-muted-foreground">Tempo efetivo exige início e conclusão registrados. Sem informação de itens ou início, produtividade permanece indisponível.</p>
      <DataFilterBar busca={busca} onBuscaChange={setBusca} placeholder="Buscar DAV, cliente ou separador..." temFiltrosAtivos={Boolean(busca)||situacao!=="todas"} onLimpar={()=>{setBusca("");setSituacao("todas");}}>
        <FiltroRelatorio rotulo="Visão" valor={visao} onChange={setVisao} opcoes={[{valor:"pedidos",rotulo:"Pedidos"},{valor:"separadores",rotulo:"Separadores"}]}/>
        <FiltroRelatorio rotulo="Situação" valor={situacao} onChange={setSituacao} opcoes={[{valor:"todas",rotulo:"Todos"},{valor:"pendentes",rotulo:"Aguardando"},{valor:"em-separacao",rotulo:"Em separação"},{valor:"concluidos",rotulo:"Separados"}]}/>
      </DataFilterBar>
      {visao==="pedidos" ? <ReportTable<LinhaPedido> caption="Pedidos para separação" preferenceId={`separacao-pedidos:${empresaId}`} data={filtradas} rowKey={p=>p.idPedido??JSON.stringify([p.empresaCodigo,p.dataVenda,p.numero])} columns={[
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
      ]}/> : <ReportTable caption="Desempenho por separador" preferenceId={`separacao-ranking:${empresaId}`} data={ranking} rowKey={p=>p.chave} columns={[
        {id:"separador",header:"Separador",kind:"name",value:p=>p.separador,cell:p=>p.separador},
        {id:"pedidos",header:"Concluídos",kind:"number",value:p=>p.pedidos,cell:p=>numero(p.pedidos)},
        {id:"medidos",header:"Pedidos medidos",kind:"number",value:p=>p.medidos,cell:p=>numero(p.medidos)},
        {id:"itens",header:"Itens medidos",kind:"number",value:p=>p.itens,cell:p=>numero(p.itens)},
        {id:"tempo",header:"Minutos medidos",kind:"number",value:p=>p.minutos,cell:p=>numero(p.minutos)},
        {id:"produtividade",header:"Itens/hora de pedido",kind:"number",value:p=>p.itensHora,cell:p=>numero(p.itensHora)}
      ]}/>}
    </>:null}
  </div>;
}
