"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { linkDetalheItensVendas } from "@/lib/drilldown-vendas";
import { linkDetalheVendas, type PeriodoAnalitico } from "@/lib/analytics-contract";
import type { ProdutoRankeado } from "@/lib/vendas";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
  formatarK,
  formatarDataBr,
} from "@/lib/formatters";
import type { PontoEvolucaoDashboard } from "@/lib/dashboard-series";
import { ChartDataTable } from "@/components/analytics/chart-data-table";
import { formatarValorGrafico } from "@/lib/chart-format";
import { caminhoLinear, diaMaisProximo, escalaLinear, indicesDeEixo, posicaoDia, rotuloEixo, valorObservado } from "@/lib/chart-scale";
import { FeedbackState } from "@/components/feedback-state";
import { Badge } from "@/components/ui/badge";

type FormatoDoGrafico = "moeda" | "numero";

/** Evolução diária: um cursor por posição temporal, seleção por toque e teclado. */
export function GraficoFaturamento({
  dados,
  formato = "moeda",
  rotuloMetrica = "Evolução diária de vendas",
  temComparacao = false,
}: {
  dados: PontoEvolucaoDashboard[];
  formato?: FormatoDoGrafico;
  rotuloMetrica?: string;
  temComparacao?: boolean;
}) {
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const botoes = useRef<Array<HTMLButtonElement | null>>([]);
  const { pontos, escala, caminhoAtual, caminhoAnterior, zeroY } = useMemo(() => {
    const valores = dados.flatMap(p => temComparacao ? [p.total,p.totalAnterior] : [p.total]);
    const escala = escalaLinear(valores, formato === "numero");
    const y = (v:unknown) => valorObservado(v) ? 88 - (v-escala.minimo)/(escala.maximo-escala.minimo)*76 : null;
    const pontos = dados.map((item,indice)=>({item,indice,x:posicaoDia(indice,dados.length),atual:y(item.total),anterior:temComparacao?y(item.totalAnterior):null}));
    return { pontos,escala,zeroY:y(0)!,caminhoAtual:caminhoLinear(pontos.map(p=>({x:p.x,y:p.atual}))),caminhoAnterior:caminhoLinear(pontos.map(p=>({x:p.x,y:p.anterior}))) };
  },[dados,formato,temComparacao]);
  const escolha = pontos.find(p=>p.item.data===selecionado) ?? pontos[0];
  const ativo = pontos.find(p=>p.item.data===hover) ?? escolha;
  const data = (valor?:string) => valor ? formatarDataBr(valor) : "Sem dia equivalente";
  const temDatasAnteriores = temComparacao && dados.some(p=>p.dataAnterior!==undefined);
  const temLacunas = dados.some(p=>!valorObservado(p.total)||(temComparacao&&!valorObservado(p.totalAnterior)));
  const selecionarIndice = (indice:number,focar=false) => {
    const p=pontos[indice];
    if(!p)return;
    setHover(null);
    setSelecionado(p.item.data);
    if(focar)botoes.current[indice]?.focus({preventScroll:true});
  };
  if(!dados.length)return <FeedbackState variant="empty" title="Sem dados para o período selecionado"/>;
  const temObservacoes = pontos.some(p=>p.atual!==null||p.anterior!==null);
  const marcasDesktop=indicesDeEixo(dados.length,5);
  const marcasMobile=new Set(indicesDeEixo(dados.length,3));
  const indices=[...new Set([...marcasDesktop,...marcasMobile])].sort((a,b)=>a-b);

  return <div className="min-w-0 space-y-3" aria-label={rotuloMetrica}>
    {temObservacoes?<><div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <span className="font-medium">{formato==="moeda"?"R$":"Documentos"}</span>
      <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 bg-primary"/>Atual</span>
      {temComparacao&&<span className="inline-flex items-center gap-1.5"><span aria-hidden className="w-4 border-b-2 border-dashed border-muted-foreground"/>Anterior</span>}
    </div>
    <div className="relative flex h-48 min-w-0 sm:h-72">
      <div aria-hidden className="relative w-14 shrink-0 pr-2 text-right text-[length:var(--texto-xs)] text-muted-foreground num sm:w-[4.5rem]">
        {escala.marcas.map((v,i)=><span key={i} className="absolute right-2 -translate-y-1/2 leading-none" style={{top:`${88-(v-escala.minimo)/(escala.maximo-escala.minimo)*76}%`}}>{rotuloEixo(v)}</span>)}
      </div>
      <div data-evolution-plot className="relative min-w-0 flex-1 cursor-crosshair"
        onPointerMove={e=>{if(e.pointerType!=="mouse")return;const r=e.currentTarget.getBoundingClientRect();if(r.width>0){const p=pontos[diaMaisProximo((e.clientX-r.left)/r.width*100,pontos.length)];if(p)setHover(p.item.data);}}}
        onPointerLeave={()=>setHover(null)}
        onClick={e=>{if((e.target as Element).closest("button"))return;const r=e.currentTarget.getBoundingClientRect();if(r.width>0)selecionarIndice(diaMaisProximo((e.clientX-r.left)/r.width*100,pontos.length),true);}}>
        <svg aria-hidden="true" className="size-full overflow-visible select-none" viewBox="0 0 100 100" preserveAspectRatio="none">
          {escala.marcas.map((v,i)=>{const y=88-(v-escala.minimo)/(escala.maximo-escala.minimo)*76;return <line key={i} x1="0" x2="100" y1={y} y2={y} stroke={v===0?"var(--muted-foreground)":"var(--linha)"} opacity={v===0?"0.75":"0.65"} strokeWidth={v===0?1:0.75} vectorEffect="non-scaling-stroke"/>;})}
          {temComparacao&&caminhoAnterior&&<path d={caminhoAnterior} fill="none" stroke="var(--muted-foreground)" strokeWidth="1.8" strokeDasharray="5 4" vectorEffect="non-scaling-stroke"/>}
          {caminhoAtual&&<path d={caminhoAtual} fill="none" stroke="var(--primary)" strokeWidth="2.2" vectorEffect="non-scaling-stroke"/>}
          {ativo&&<line x1={ativo.x} x2={ativo.x} y1="8" y2="92" stroke="var(--ring)" strokeWidth="1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke"/>}
        </svg>
        {/* Alvos de teclado não se sobrepõem aos alvos de toque. A área inteira seleciona pelo dia mais próximo. */}
        {pontos.map(p=><button key={p.item.data} ref={el=>{botoes.current[p.indice]=el;}} type="button"
          data-ponto-evolucao="" tabIndex={p.item.data===escolha?.item.data?0:-1}
          aria-label={`${data(p.item.data)}: ${formatarValorGrafico(p.item.total,formato)}${temComparacao?`; anterior ${data(p.item.dataAnterior)}: ${formatarValorGrafico(p.item.totalAnterior,formato)}`:""}`}
          className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          style={{left:`${p.x}%`,top:`${p.atual??p.anterior??zeroY}%`}}
          onFocus={()=>{setHover(null);setSelecionado(p.item.data);}}
          onClick={()=>selecionarIndice(p.indice)}
          onKeyDown={e=>{const destino=e.key==="ArrowRight"?Math.min(p.indice+1,pontos.length-1):e.key==="ArrowLeft"?Math.max(p.indice-1,0):e.key==="Home"?0:e.key==="End"?pontos.length-1:null;if(destino!==null){e.preventDefault();selecionarIndice(destino,true);}}}/>)}
        {pontos.map(p=>p.atual!==null&&(pontos.length<=31||(pontos[p.indice-1]?.atual==null&&pontos[p.indice+1]?.atual==null))?<span key={p.item.data} aria-hidden className="pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" style={{left:`${p.x}%`,top:`${p.atual}%`}}/>:null)}
        {pontos.map(p=>p.anterior!==null&&(pontos.length<=31||(pontos[p.indice-1]?.anterior==null&&pontos[p.indice+1]?.anterior==null))?<span key={p.item.data} aria-hidden className="pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-muted-foreground bg-background" style={{left:`${p.x}%`,top:`${p.anterior}%`}}/>:null)}
        {ativo?.anterior!==null&&ativo?.anterior!==undefined&&<span aria-hidden className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-muted-foreground bg-background" style={{left:`${ativo.x}%`,top:`${ativo.anterior}%`}}/>}
        {ativo?.atual!==null&&ativo?.atual!==undefined&&<span aria-hidden className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-primary ring-1 ring-primary" style={{left:`${ativo.x}%`,top:`${ativo.atual}%`}}/>}
      </div>
    </div>
    <div aria-hidden className="relative ml-14 h-5 text-[length:var(--texto-xs)] text-muted-foreground num sm:ml-[4.5rem]">
      {indices.map(i=>{const p=pontos[i];const inicio=i===0,fim=i===pontos.length-1;return <span key={i} className={`absolute whitespace-nowrap ${marcasMobile.has(i)?"":"hidden sm:inline"} ${marcasDesktop.includes(i)?"":"sm:hidden"} ${inicio&&fim?"-translate-x-1/2":inicio?"":fim?"-translate-x-full":"-translate-x-1/2"}`} style={{left:`${p.x}%`}}>{data(p.item.data).slice(0,5)}</span>;})}
    </div>
    {ativo&&<div data-chart-inspection className="grid min-w-0 grid-cols-2 gap-2 rounded-md border border-linha bg-muted/25 p-3 text-xs sm:grid-cols-3">
      <div className="min-w-0"><p className="text-muted-foreground">Dia selecionado</p><p className="num font-medium">{data(ativo.item.data)}</p></div>
      <div className="min-w-0"><p className="text-muted-foreground">Atual</p><p className="num break-words font-semibold text-foreground">{formatarValorGrafico(ativo.item.total,formato)}</p></div>
      {temComparacao&&<div className="col-span-2 min-w-0 sm:col-span-1"><p className="text-muted-foreground">Anterior · {data(ativo.item.dataAnterior)}</p><p className="num break-words font-semibold">{formatarValorGrafico(ativo.item.totalAnterior,formato)}</p></div>}
    </div>}
    {temLacunas&&<p className="text-xs text-muted-foreground">Lacunas representam ausência de base ou dia equivalente, não valor zero.</p>}</>:<FeedbackState variant="unavailable" title="Métrica indisponível no período" description="Não há observações válidas para formar a série. Consulte os dados por dia."/>}
    <ChartDataTable titulo={rotuloMetrica} colunas={temComparacao ? temDatasAnteriores?["Data atual","Atual","Data anterior","Anterior"]:["Data","Atual","Anterior"] : ["Data","Atual"]} alinharEsquerda={temDatasAnteriores?[0,2]:[0]} totalLinhas={dados.length} obterLinha={i=>{const item=dados[i];return {id:item.data,cells:[data(item.data),formatarValorGrafico(item.total,formato),...(temDatasAnteriores?[data(item.dataAnterior)]:[]),...(temComparacao?[formatarValorGrafico(item.totalAnterior,formato)]:[])]};}}/>
  </div>;
}

/**
 * Top Produtos com Barras Ranqueadas Bklit UI + Badges de Pódio (#1, #2, #3)
 */
export function GraficoProdutos({
  dados,
  dadosDetalhe,
  empresaId,
  periodo,
  rotuloMetrica = "faturamento",
  detalharItens=false,
}: {
  dados: ProdutoRankeado[];
  dadosDetalhe?:readonly ProdutoRankeado[];
  empresaId?: string;
  periodo?: PeriodoAnalitico;
  rotuloMetrica?: string;
  detalharItens?:boolean;
}) {
  if (!dados.length) return <FeedbackState variant="empty" title="Sem produtos para a métrica selecionada"/>;

  const menorValor = Math.min(0, ...dados.map((item) => item.total));
  const maiorValor = Math.max(0, ...dados.map((item) => item.total));
  const amplitude = maiorValor - menorValor || 1;
  const posicao = (valor: number) => (valor - menorValor) / amplitude * 100;
  const zero = posicao(0);
  const xTicks = amplitude === 1 && maiorValor === menorValor
    ? [0] : [menorValor, menorValor + amplitude / 2, maiorValor];

  const getPodiumBadge = (index: number) => (
    <span className="num flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
      {index + 1}
    </span>
  );

  return (
    <div
      className="flex flex-col justify-between gap-4"
      aria-label={`Produtos com maior ${rotuloMetrica}`}
    >
      <div className="flex flex-col gap-3 py-1">
        {dados.map((item, index) => {
          const href = empresaId
            ? (detalharItens?linkDetalheItensVendas(empresaId,periodo,"produto",item.chave):linkDetalheVendas(empresaId, periodo, "busca", item.produto))
            : undefined;

          const content = (
            <div className="group/prod flex flex-col gap-1.5 p-1 rounded-lg transition-all hover:bg-muted/30">
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                <div className="flex min-w-0 flex-1 items-center gap-2 pr-2">
                  {getPodiumBadge(index)}
                  <span
                    className={`truncate font-semibold ${
                      href ? "group-hover/prod:text-primary transition-colors" : "text-foreground"
                    }`}
                    title={`${item.codigo ? `[${item.codigo}] ` : ""}${item.produto}`}
                  >
                    {item.produto}
                  </span>
                  {item.quantidade > 0 && (
                    <Badge variant="outline" className="text-[length:var(--texto-xs)] font-mono px-1 py-0 h-4">
                      {formatarNumero(item.quantidade, 2)} {item.un}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                  <span className="font-extrabold text-foreground">
                    {formatarMoeda(item.total)}
                  </span>
                  <span className="text-muted-foreground text-[length:var(--texto-xs)]">
                    ({formatarPercentual(item.percentual, 1)})
                  </span>
                </div>
              </div>

              {/* Barra com Gradiente Bklit */}
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className={`absolute h-full rounded-full ${item.total < 0 ? "bg-negativo" : "bg-primary"}`}
                  style={{ left: `${Math.min(zero, posicao(item.total))}%`, width: `${Math.abs(posicao(item.total) - zero)}%` }}
                />
                {menorValor < 0 && <span aria-hidden className="absolute inset-y-0 w-px bg-foreground" style={{ left: `${zero}%` }} />}
              </div>
            </div>
          );

          return href ? (
            <Link key={item.chave??`${item.id}-${index}`} href={href} prefetch={false} className="block rounded-md focus-visible:outline-2 focus-visible:outline-primary">
              {content}
            </Link>
          ) : (
            <div key={`${item.id}-${index}`}>{content}</div>
          );
        })}
      </div>

      {/* Eixo X com Escala */}
      <div className="flex justify-between border-t border-border/60 pt-2 text-[length:var(--texto-xs)] font-mono font-semibold text-muted-foreground">
        {xTicks.map((val, index) => (
          <span key={`${val}-${index}`}>{formatarK(val)}</span>
        ))}
      </div>
      <ChartDataTable titulo={`Ranking por ${rotuloMetrica}`} colunas={["Produto","Código","Empresa","Valor","Participação","Cobertura de custo"]} alinharEsquerda={[0,1,2]} totalLinhas={(dadosDetalhe??dados).length} obterLinha={i=>{
        const item=(dadosDetalhe??dados)[i];
        const href=empresaId?(detalharItens?linkDetalheItensVendas(empresaId,periodo,"produto",item.chave):linkDetalheVendas(empresaId,periodo,"busca",item.produto)):undefined;
        return {id:item.chave??String(i),cells:[href?<Link href={href} prefetch={false} className="inline-flex min-h-11 items-center text-primary underline">{item.produto}</Link>:item.produto,item.codigo||"—",item.empresaNome||"—",formatarMoeda(item.total),formatarPercentual(item.percentual,1),item.faturamentoComCusto>0?formatarPercentual(item.coberturaCusto,1):"Indisponível"]};
      }}/>
    </div>
  );
}
