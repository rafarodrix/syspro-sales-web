"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataFilterBar } from "@/components/data-filter-bar";
import { FiltroRelatorio } from "@/components/relatorios/filtro-relatorio";
import { FiltrosPopover } from "@/components/ui/filtros-popover";
import { ReportBarraVisao, ReportVisaoProvider } from "./relatorios/report-barra";
import { ReportTable, type ReportColumn } from "@/components/relatorios/report-table";
import { ReportContext } from "@/components/relatorios/report-context";
import type { ContextoExportacao } from "@/components/relatorios/exportar-visao";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { EditorAcompanhamento, useAcompanhamento, useCarteiraConsolidada } from "@/components/oportunidades-acompanhamento";
import {
  FILTROS_CARTEIRA_PADRAO, montarCarteiraOportunidades, montarCarteiraConsolidada, filtrarCarteiraOportunidades, rotuloPrioridade,
  rotuloEstadoCarteira, ROTULOS_ORIGEM, ROTULOS_NATUREZA, rotuloNatureza, coberturaEvidenciasCarteira, chaveResponsavelCarteira, estadoPrazoCarteira, resumirCarteiraOportunidades, type FiltrosCarteira, type LinhaOportunidade,
} from "@/lib/oportunidades-carteira";
import { ROTULOS_ESTADO_OPORTUNIDADE, permissaoOportunidade, type EscopoOportunidade } from "@/lib/oportunidades-acompanhamento";
import type { Alerta360 } from "@/lib/visao-360-export";
import { formatarMoeda, formatarNumero } from "@/lib/formatters";
import { formatarDataInputParaBR } from "@/lib/vendas";

const data=(d:string)=>formatarDataInputParaBR(d);
const recorte=(l:LinhaOportunidade)=>[data(l.escopo.periodo.inicial)+" a "+data(l.escopo.periodo.final),l.escopo.anterior?"Comparação: "+data(l.escopo.anterior.inicial)+" a "+data(l.escopo.anterior.final):""].filter(Boolean).join(" · ");
const impacto=(l:LinhaOportunidade)=>typeof l.alerta?.impacto==="number"&&Number.isFinite(l.alerta.impacto)?l.alerta.impacto:null;
const responsavel=(l:LinhaOportunidade)=>!l.acompanhamentoConhecido?"Indisponível":l.registro?.responsavelNome??(l.registro?.responsavelId?"Responsável indisponível":"Sem responsável");
const tiposImpacto:Record<string,string>={capital:"Capital conhecido",vencido:"Título vencido","variacao-receita":"Variação de receita",prejuizo:"Prejuízo bruto coberto","receita-historica":"Receita histórica"};
function tipoImpacto(l:LinhaOportunidade){return l.alerta?.tipoImpacto?tiposImpacto[l.alerta.tipoImpacto]??l.alerta.tipoImpacto:"Não informado";}

const colunas:ReportColumn<LinhaOportunidade>[]=[
 {id:"titulo",header:"Oportunidade",kind:"name",value:l=>l.titulo,cell:l=><span className="font-medium">{l.titulo}</span>},
 {id:"dominio",header:"Domínio",kind:"name",value:l=>l.dominio,cell:l=>l.dominio},
 {id:"prioridade",header:"Prioridade",kind:"name",value:rotuloPrioridade,cell:l=><Badge variant="outline" className={l.alerta?.prioridade==="alta"?"text-negativo":l.alerta?.prioridade==="media"?"text-atencao":"text-muted-foreground"}>{rotuloPrioridade(l)}</Badge>},
 {id:"natureza",header:"Natureza",kind:"name",value:rotuloNatureza,cell:rotuloNatureza},
 {id:"estado",header:"Situação",kind:"name",value:rotuloEstadoCarteira,cell:l=>rotuloEstadoCarteira(l)},
 {id:"responsavel",header:"Responsável",kind:"name",value:responsavel,cell:l=>responsavel(l)},
 {id:"prazo",header:"Prazo",kind:"date",value:l=>l.registro?.prazo,cell:l=>l.registro?.prazo?data(l.registro.prazo):"—"},
 {id:"origem",header:"Origem",kind:"name",value:l=>ROTULOS_ORIGEM[l.origem],cell:l=>ROTULOS_ORIGEM[l.origem],required:true},
 {id:"recorte",header:"Recorte do sinal",kind:"name",value:recorte,cell:l=>recorte(l),required:true},
 {id:"impacto",header:"Impacto (R$)",kind:"currency",value:impacto,cell:l=>impacto(l)===null?"—":formatarMoeda(impacto(l)!)},
 {id:"tipo-impacto",header:"Tipo de impacto",kind:"name",value:tipoImpacto,cell:tipoImpacto},
 {id:"sinal",header:"Código do sinal",kind:"name",value:l=>l.sinal,cell:l=>l.sinal},
 {id:"acao",header:"Ação sugerida",kind:"name",value:l=>l.alerta?.acao,cell:l=>l.alerta?.acao??"—"},
 {id:"observacao",header:"Observação",kind:"name",value:l=>l.registro?.observacao,cell:l=>l.registro?.observacao??"—"},
 {id:"cobertura-evidencias",header:"Evidências disponíveis",kind:"name",value:coberturaEvidenciasCarteira,cell:coberturaEvidenciasCarteira},
 {id:"evidencia",header:"Contexto do sinal",kind:"name",value:l=>l.alerta?.detalhe,cell:l=>l.alerta?.detalhe??"—"},
];
const ESCONDIDAS=["impacto","tipo-impacto","sinal","acao","observacao","evidencia","natureza","cobertura-evidencias"];
export function OportunidadesView({alertas,escopo,contexto,pendentes,indisponiveis,podeAcompanhar,comparando,temDominios,atualizando=false,revisao=0,empresasConsolidadas=[]}:{
 alertas:Alerta360[];escopo:EscopoOportunidade;contexto:ContextoExportacao;pendentes:number;indisponiveis:number;
 podeAcompanhar:boolean;comparando:boolean;temDominios:boolean;atualizando?:boolean;revisao?:number;empresasConsolidadas?:string[];
}){
 const consolidado=empresasConsolidadas.length>0&&temDominios;
 const carteiraConsolidada=useCarteiraConsolidada(consolidado?empresasConsolidadas:[],revisao);
 const acompanhamento=useAcompanhamento(podeAcompanhar&&(!comparando||escopo.anterior)?escopo:undefined,true,revisao);
 const [filtros,setFiltros]=useState<FiltrosCarteira>(FILTROS_CARTEIRA_PADRAO);
 const definir=(campo:keyof FiltrosCarteira,valor:string)=>setFiltros(f=>({...f,[campo]:valor}));
 const {registros,anteriores,pronto}=acompanhamento;
 const {registros:registrosConsolidados,pronto:consolidadaPronta}=carteiraConsolidada;
 const linhas=useMemo(()=>consolidado?montarCarteiraConsolidada(alertas,registrosConsolidados,escopo,contexto.empresaNome):montarCarteiraOportunidades(alertas,registros,anteriores,escopo,pronto),[consolidado,alertas,registrosConsolidados,escopo,contexto.empresaNome,registros,anteriores,pronto]);
 const hoje=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const filtradas=useMemo(()=>filtrarCarteiraOportunidades(linhas,filtros,hoje),[linhas,filtros,hoje]);
 const responsaveis=useMemo(()=>[...new Map(linhas.filter(l=>l.acompanhamentoConhecido&&l.registro?.responsavelId).map(l=>[chaveResponsavelCarteira(l),responsavel(l)])).entries()].sort((a,b)=>a[1].localeCompare(b[1],"pt-BR")),[linhas]);
 const gestao=useMemo(()=>resumirCarteiraOportunidades(linhas,hoje),[linhas,hoje]);
 const confirmada=consolidado?consolidadaPronta:pronto;
 const parcial=pendentes>0||indisponiveis>0||comparando||atualizando||((consolidado||podeAcompanhar)&&!confirmada);
 const colunasVisao=useMemo<ReportColumn<LinhaOportunidade>[]>(()=>consolidado?[colunas[0],{id:"empresa",header:"Empresa",kind:"name",required:true,value:l=>l.empresaNome,cell:l=>l.empresaNome??"—"},...colunas.slice(1)]:colunas,[consolidado]);
 const empresasVisiveis=useMemo(()=>[...new Map(linhas.map(l=>["id:"+l.escopo.empresaId,l.empresaNome??contexto.empresaNome])).entries()].sort((a,b)=>a[1].localeCompare(b[1],"pt-BR")),[linhas,contexto.empresaNome]);
 const dominios=useMemo(()=>[...new Set(linhas.map(l=>l.dominio))].sort(),[linhas]);
 const filtrosAtivos=Object.entries(filtros).some(([k,v])=>v!==FILTROS_CARTEIRA_PADRAO[k as keyof FiltrosCarteira]);
 const totalFiltros=Object.entries(filtros).filter(([k,v])=>k!=="busca"&&v!==FILTROS_CARTEIRA_PADRAO[k as keyof FiltrosCarteira]).length;
 const valorSinal=(valor:number)=>temDominios&&(!parcial||valor>0)?formatarNumero(valor,0):"—";
 const atalhos:{rotulo:string;filtro:FiltrosCarteira}[]=[
  {rotulo:"Todas",filtro:FILTROS_CARTEIRA_PADRAO},
  {rotulo:"Alta prioridade",filtro:{...FILTROS_CARTEIRA_PADRAO,prioridade:"alta"}},
  {rotulo:"Em aberto",filtro:{...FILTROS_CARTEIRA_PADRAO,estado:"abertas"}},
  {rotulo:"Vencidas",filtro:{...FILTROS_CARTEIRA_PADRAO,prazo:"vencido"}},
 ];
 return <ReportVisaoProvider><section aria-label="Carteira de oportunidades" className="min-w-0 space-y-4">
  {!temDominios&&<p role="status" className="text-sm text-muted-foreground">Seu perfil não possui acesso aos domínios de oportunidades.</p>}
  {!podeAcompanhar&&!consolidado&&temDominios&&<p role="status" className="text-sm text-muted-foreground">Selecione uma empresa individual para consultar e acompanhar sua carteira. Na consolidação, somente sinais comerciais disponíveis são exibidos.</p>}
  {consolidado&&<p className="text-sm text-muted-foreground">Carteira aberta das empresas selecionadas e sinais comerciais consolidados, sem associação automática entre eles. Abra a empresa de origem para editar.</p>}
  {consolidado&&!confirmada&&!carteiraConsolidada.erro&&<p role="status" className="text-xs text-muted-foreground">Consultando carteiras abertas das empresas…</p>}
  {carteiraConsolidada.erro&&<div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{carteiraConsolidada.erro}<Button variant="outline" size="sm" onClick={carteiraConsolidada.recarregar}>Repetir carteiras</Button></div>}
  {parcial&&<p role="status" className="text-xs text-muted-foreground">{pendentes?pendentes+" domínios consultando. ":""}{indisponiveis?indisponiveis+" domínios indisponíveis. ":""}{comparando?"Comparação em andamento. ":""}{atualizando?"Resultados anteriores em exibição. ":""}A carteira ainda pode estar incompleta.</p>}
  {podeAcompanhar&&!comparando&&!confirmada&&!acompanhamento.erro&&<p role="status" className="text-xs text-muted-foreground">Carregando acompanhamentos registrados…</p>}
  {acompanhamento.erro&&<div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{acompanhamento.erro}<Button type="button" size="sm" variant="outline" onClick={acompanhamento.recarregar}>Repetir acompanhamentos</Button></div>}
  <MetricsStrip layout="relatorio" itens={[
   {rotulo:"Sinais atuais",valor:valorSinal(gestao.sinais),detalhe:parcial?"Base parcial":"No recorte consultado",definicao:"Sinais observados no recorte, deduplicados por empresa, período e código do sinal."},
   {rotulo:"Prioridade alta",valor:valorSinal(gestao.prioridadeAlta),detalhe:parcial?"Base parcial":"Sinais do recorte",attention:gestao.prioridadeAlta>0,definicao:"Sinais atuais classificados com prioridade alta, independentemente do acompanhamento."},
   {rotulo:"Acompanhamentos abertos",valor:confirmada?formatarNumero(gestao.abertas,0):"—",detalhe:"Inclui outros recortes",definicao:"Registros confirmados da carteira que ainda não foram resolvidos, inclusive de outros recortes."},
   {rotulo:"Prazos vencidos",valor:confirmada?formatarNumero(gestao.vencidas,0):"—",attention:confirmada&&gestao.vencidas>0,definicao:"Acompanhamentos abertos com prazo anterior à data atual de São Paulo; sem prazo não é atraso."},
  ]}/>
  <ReportBarraVisao><div role="group" aria-label="Atalhos da carteira" className="flex min-w-0 flex-wrap gap-0.5 rounded-lg bg-muted/50 p-0.5">
   {atalhos.map(({rotulo,filtro})=>{
    const ativo=Object.entries(filtro).every(([k,v])=>filtros[k as keyof FiltrosCarteira]===v);
    return <Button key={rotulo} type="button" variant={ativo?"secondary":"ghost"} aria-pressed={ativo} size="sm" className={`min-h-11 sm:min-h-9 any-pointer-coarse:min-h-11 ${ativo?"bg-background font-semibold text-foreground shadow-2xs":"text-muted-foreground"}`} onClick={()=>setFiltros(filtro)}>{rotulo}</Button>;
   })}
  </div></ReportBarraVisao>
  <DataFilterBar busca={filtros.busca} onBuscaChange={v=>definir("busca",v)} placeholder="Buscar oportunidades, responsáveis ou evidências…" temFiltrosAtivos={filtrosAtivos} onLimpar={()=>setFiltros(FILTROS_CARTEIRA_PADRAO)}>
   <FiltrosPopover ativos={totalFiltros} rotulo="Filtros da carteira"><div className="grid gap-3">
   {consolidado&&<FiltroRelatorio largura="w-full" rotulo="Empresa da oportunidade" valor={filtros.empresa} onChange={v=>definir("empresa",v)} opcoes={[{valor:"todas",rotulo:"Todas as origens"},...empresasVisiveis.map(([valor,rotulo])=>({valor,rotulo}))]}/>}
   <FiltroRelatorio largura="w-full" rotulo="Domínio" valor={filtros.dominio} onChange={v=>definir("dominio",v)} opcoes={[{valor:"todos",rotulo:"Todos os domínios"},...dominios.map(d=>({valor:d,rotulo:d}))]}/>
   <FiltroRelatorio largura="w-full" rotulo="Prioridade" valor={filtros.prioridade} onChange={v=>definir("prioridade",v)} opcoes={[{valor:"todas",rotulo:"Todas prioridades"},{valor:"alta",rotulo:"Alta"},{valor:"media",rotulo:"Média"},{valor:"baixa",rotulo:"Baixa"},{valor:"indisponivel",rotulo:"Indisponível"}]}/>
   <FiltroRelatorio largura="w-full" rotulo="Natureza" valor={filtros.natureza??"todas"} onChange={v=>definir("natureza",v)} opcoes={[{valor:"todas",rotulo:"Todas as naturezas"},...Object.entries(ROTULOS_NATUREZA).map(([valor,rotulo])=>({valor,rotulo}))]}/>
   <FiltroRelatorio largura="w-full" rotulo="Situação" valor={filtros.estado} onChange={v=>definir("estado",v)} opcoes={[{valor:"todos",rotulo:"Todas situações"},{valor:"abertas",rotulo:"Acompanhamentos abertos"},{valor:"nao-registrada",rotulo:"Não registrada"},{valor:"indisponivel",rotulo:"Indisponível"},...Object.entries(ROTULOS_ESTADO_OPORTUNIDADE).map(([valor,rotulo])=>({valor,rotulo}))]}/>
   <FiltroRelatorio largura="w-full" rotulo="Origem" valor={filtros.origem} onChange={v=>definir("origem",v)} opcoes={[{valor:"todas",rotulo:"Todas origens"},...Object.entries(ROTULOS_ORIGEM).map(([valor,rotulo])=>({valor,rotulo}))]}/>
   <FiltroRelatorio largura="w-full" rotulo="Prazo" valor={filtros.prazo} onChange={v=>definir("prazo",v)} opcoes={[{valor:"todos",rotulo:"Todos os prazos"},{valor:"vencido",rotulo:"Vencidos"},{valor:"hoje",rotulo:"Vencem hoje"},{valor:"a-vencer",rotulo:"A vencer"},{valor:"sem-prazo",rotulo:"Sem prazo"}]}/>
   <FiltroRelatorio largura="w-full" rotulo="Responsável" valor={filtros.responsavel} onChange={v=>definir("responsavel",v)} opcoes={[{valor:"todos",rotulo:"Todos os responsáveis"},{valor:"sem-responsavel",rotulo:"Sem responsável"},...responsaveis.map(([valor,rotulo])=>({valor,rotulo}))]}/>
   </div></FiltrosPopover>
  </DataFilterBar>
  <ReportContext.Provider value={{titulo:"Central de oportunidades",contexto,preferenceScope:"oportunidades"}}>
   <ReportTable data={filtradas} columns={colunasVisao} caption="Carteira de oportunidades" label="oportunidades" preferenceId={consolidado?"oportunidades-carteira-consolidada":"oportunidades-carteira"} rowKey={l=>l.chave} stickyFirst listaDisponivel detalhePrimeiraColuna detalheEm="dialog" tituloDetalhe={l=>l.titulo}
    hiddenColumnIds={ESCONDIDAS} showExport={!parcial&&(!(podeAcompanhar||consolidado)||confirmada)}
    exportObservacoes={consolidado?"Sinais comerciais consolidados e ações abertas das empresas selecionadas, sem vínculo automático. Recorte e empresa de cada linha identificados. Não somar impactos distintos.":"Sinais do recorte atual e acompanhamentos em aberto de outros recortes. O recorte de cada linha é declarado. Não somar impactos de naturezas distintas. Ausência de sinal não confirma resolução."}
    renderDetalhe={l=><div className="min-w-0 space-y-3">
      <p className="text-xs text-muted-foreground">{recorte(l)} · {ROTULOS_ORIGEM[l.origem]}</p>
      {l.alerta?<><p className="text-sm">{l.alerta.detalhe}</p>{impacto(l)!==null&&<p className="num text-sm font-medium">{tipoImpacto(l)}: {formatarMoeda(impacto(l)!)}</p>}
       {l.alerta.acao&&<p className="text-sm"><strong>Ação sugerida:</strong> {l.alerta.acao}</p>}
       {!!l.alerta.evidencias?.length&&<><h4 className="text-sm font-medium">Evidências ({l.alerta.evidencias.length} de {l.alerta.totalEvidencias??l.alerta.evidencias.length})</h4><ul className="divide-y divide-linha">{l.alerta.evidencias.map((e,i)=><li key={i} className="py-2 text-sm"><p className="font-medium">{e.rotulo}{e.referencia?" · "+e.referencia:""}</p><p className="text-xs text-muted-foreground">{e.detalhe}</p>{typeof e.valor==="number"&&Number.isFinite(e.valor)&&<p className="num">{formatarMoeda(e.valor)}</p>}</li>)}</ul></>}
       <Link href={l.alerta.href} prefetch={false} className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Ver relatório de origem</Link>
      </>:<p className="text-xs text-muted-foreground">Não há evidência atual associada a este registro. A ausência de um sinal não confirma resolução; o acompanhamento mantém seu recorte original.</p>}
      {l.registro&&estadoPrazoCarteira(l,hoje)==="vencido"&&<p role="status" className="text-sm font-medium text-negativo">Prazo vencido: {data(l.registro.prazo!)}</p>}
      {l.origem==="atual"&&linhas.some(o=>o.origem==="outro-recorte"&&o.sinal===l.sinal)&&<p className="text-xs text-atencao">Há acompanhamento aberto deste sinal em outro recorte. Os registros permanecem separados.</p>}
      {consolidado&&l.origem==="carteira-consolidada"&&<Link prefetch={false} className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline" href={"/oportunidades?"+new URLSearchParams({empresa:l.escopo.empresaId,periodoInicial:l.escopo.periodo.inicial,periodoFinal:l.escopo.periodo.final,...(l.escopo.anterior?{comparacao:"personalizado",comparacaoInicial:l.escopo.anterior.inicial,comparacaoFinal:l.escopo.anterior.final}:{})})}>Abrir carteira de {l.empresaNome}</Link>}
      {podeAcompanhar&&confirmada&&!atualizando&&!comparando&&pendentes===0&&permissaoOportunidade(l.sinal)&&<EditorAcompanhamento key={JSON.stringify([l.chave,l.registro?.versao??0])} sinal={l.sinal} escopo={l.escopo} registro={l.registro} publicar={r=>acompanhamento.publicar(r,l.escopo)} recarregar={acompanhamento.recarregar}/>}
     </div>}/>
  </ReportContext.Provider>
 </section></ReportVisaoProvider>;
}
