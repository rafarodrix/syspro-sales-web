"use client";

import { useReportViewPreference } from "./use-report-view-preference";
import { filtrarParesComparativos, correspondePesquisaComparativa } from "@/lib/comparativo-dimensao";

import { ComparativoToggle } from "./comparativo-toggle";


import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DataFilterBar } from "@/components/data-filter-bar";
import { FeedbackState } from "@/components/feedback-state";
import { Skeleton } from "@/components/ui/skeleton";
import { EstoqueProduto360 } from "./estoque-produto-360";
import { SimuladorPreco } from "./simulador-preco";
import { DetailDialog } from "@/components/ui/dialog";
import type { Periodo } from "@/lib/periodo";
import {
  agregarMargens,
  type AnaliseMargens,
  type ItemAnaliseMargem,
  type LinhaAgregadaMargem,
} from "@/lib/analise-margens";
import { rastrearMargemEdv } from "@/lib/analytics-contract";
import { useReportContext } from "./report-context";
import { chaveConsulta } from "@/lib/query-key";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import { useConsulta } from "@/lib/use-consulta";
import { VisaoComparativoDimensao } from "./visao-comparativo-dimensao";
import { ReportTable } from "./report-table";
import { FiltroRelatorio } from "./filtro-relatorio";
import { ReportBarraVisao, ReportVisaoProvider } from "./report-barra";
import { ReportIndicators } from "./report-indicators";
import { ReportViewSelector } from "./report-view-toggle";
import { LayoutList, PieChart } from "lucide-react";

type VisaoMargem = "produto" | "faixa";

type SituacaoMargem = "todas" | "negativa" | "baixa" | "saudavel" | "sem-custo";

export function AbaMargens({
  empresaId,
  periodo,
  periodoAnterior,
  busca,
  onBuscaChange,
  situacaoInicial,
  usuarioId,
  revisaoConsulta = 0,
}: {
  empresaId: string;
  periodo: Periodo;
  periodoAnterior?: Periodo | null;
  busca: string;
  onBuscaChange: (valor: string) => void;
  situacaoInicial?: string;
  /** Compõe a chave do cache: dado de um usuário nunca é servido para outro. */
  usuarioId?: string;
  revisaoConsulta?: number;
}) {
  const reportContext = useReportContext();
  // Uma consulta por empresa + período + usuário. Mudar ordenação, curva ou
  // situação NÃO consulta: esses filtros são aplicados sobre o resultado local.
  const chave = chaveConsulta({
    relatorio: "margens",
    usuario: usuarioId,
    empresa: empresaId,
    inicial: periodo.inicial,
    final: periodo.final,
  });

  const buscar = useCallback(async (forcarAtualizacao: boolean, signal?: AbortSignal) => {
    const resposta = await fetch("/api/relatorios/margens", {
      method: "POST",
      cache: "no-store",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        empresaId,
        dtInicial: periodo.inicial,
        dtFinal: periodo.final,
        forcarAtualizacao,
      }),
    });
    const json = (await resposta.json().catch(() => ({}))) as AnaliseMargens & { error?: string };
    if (!resposta.ok) throw new Error(json.error || "Erro ao consultar margens.");
    if (!Array.isArray(json.itens) || !json.resumo || !Number.isFinite(json.resumo.faturamentoDepoisEdv) || !Number.isFinite(Date.parse(json.consultadoEm))) throw new Error("Resposta inválida da análise de margens.");
    return json;
  }, [empresaId, periodo.inicial, periodo.final]);

  const { dados, erro, carregando, atualizando, consultadoEm, atualizar } = useConsulta<AnaliseMargens>({
    chave,
    buscar,
    habilitado: Boolean(empresaId && periodo.inicial && periodo.final),
    usuarioId,
  });

  const [comparativo,setComparativo] = useState(false);
  const inicioAnterior = periodoAnterior?.inicial;
  const fimAnterior = periodoAnterior?.final;
  const buscarAnterior = useCallback(async (forcarAtualizacao: boolean, signal?: AbortSignal) => {
    const resposta = await fetch("/api/relatorios/margens", {method:"POST",cache:"no-store",signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({empresaId,dtInicial:inicioAnterior,dtFinal:fimAnterior,forcarAtualizacao})});
    const json = await resposta.json() as AnaliseMargens & {error?:string};
    if(!resposta.ok || !Array.isArray(json.itens) || !json.resumo || !Number.isFinite(json.resumo.faturamentoDepoisEdv) || !Number.isFinite(Date.parse(json.consultadoEm))) throw new Error(json.error || "Falha na consulta de margens anterior.");
    return json;
  },[empresaId,inicioAnterior,fimAnterior]);
  const anterior = useConsulta<AnaliseMargens>({chave:chaveConsulta({relatorio:"margens",usuario:usuarioId,empresa:empresaId,inicial:inicioAnterior ?? "",final:fimAnterior ?? ""}),buscar:buscarAnterior,habilitado:Boolean(comparativo && empresaId && inicioAnterior && fimAnterior),usuarioId});
  const atualizarAnterior = anterior.atualizar;
  const ultimaRevisao = useRef(revisaoConsulta);
  useEffect(()=>{
    if(ultimaRevisao.current===revisaoConsulta)return;
    ultimaRevisao.current=revisaoConsulta;
    atualizar();
    if(comparativo)atualizarAnterior();
  },[revisaoConsulta,atualizar,comparativo,atualizarAnterior]);
  const [visao,,setVisao,visaoPronta] = useReportViewPreference<VisaoMargem>("dimensao",["produto","faixa"],"produto");
  const [produtoChave, setProdutoChave] = useState<string | null>(null);
  const produtoSelecionado = dados?.itens.find(item => JSON.stringify([chave,item.empresaId,item.produtoId ?? item.codigo]) === produtoChave);
  const [curva, setCurva] = useState<"todas" | "A" | "B" | "C">("todas");
  const [situacao, setSituacao] = useState<SituacaoMargem>(() => {
    return ["negativa", "baixa", "saudavel", "sem-custo"].includes(situacaoInicial ?? "")
      ? (situacaoInicial as SituacaoMargem)
      : "todas";
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (situacao === "todas") params.delete("margem");
    else params.set("margem", situacao);
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, [situacao]);

  const filtrar = useCallback((base: ItemAnaliseMargem[]) => {
    const filtrados = base.filter((item) => {
      if (curva !== "todas" && item.curva !== curva) return false;
      if (situacao === "sem-custo" && item.custoReposicaoMedio !== null) return false;
      if (situacao === "negativa" && !(item.margemDepoisEdv !== null && item.margemDepoisEdv < 0)) return false;
      if (situacao === "baixa" && !(item.margemDepoisEdv !== null && item.margemDepoisEdv >= 0 && item.margemDepoisEdv < 20)) return false;
      if (situacao === "saudavel" && !(item.margemDepoisEdv !== null && item.margemDepoisEdv >= 20)) return false;
      return correspondePesquisaComparativa(busca,item.codigo,item.produto,item.marca,item.empresaNome);
    });
    return filtrados;
  }, [busca, curva, situacao]);
  const itens = useMemo(()=>filtrar(dados?.itens ?? []),[filtrar,dados?.itens]);
  const pares = useMemo(()=>filtrarParesComparativos(dados?.itens??[],anterior.dados?.itens??[],i=>JSON.stringify([i.empresaId,i.produtoId??i.codigo,i.unidade]),i=>filtrar([i]).length>0),[dados?.itens,anterior.dados?.itens,filtrar]);
  const projetar = (item:ItemAnaliseMargem) => ({chave:JSON.stringify([item.empresaId,item.produtoId ?? item.codigo,item.unidade]),nome:[item.produto,item.codigo,item.empresaNome,item.unidade].filter(Boolean).join(" · "),faturamento:item.valorVendaLiquida,faturamentoComCusto:item.lucroDepoisEdv===null?0:item.valorVendaLiquida,metricas:{cobertura:item.valorVendaLiquida>0?(item.lucroDepoisEdv===null?0:100):null,lucro:item.lucroDepoisEdv,margem:item.margemDepoisEdv}});

  const agregado = useMemo(
    () => (visao === "produto" ? [] : agregarMargens(itens, visao)),
    [itens, visao],
  );


  if (erro) {
    return <FeedbackState variant="error" title="Não foi possível calcular as margens" description={erro} onRetry={atualizar} />;
  }
  if (carregando || atualizando) {
    return <div className="space-y-3 py-4" aria-busy="true"><p role="status" className="text-xs text-muted-foreground">Consultando rentabilidade...</p><Skeleton className="h-24 w-full" /><Skeleton className="h-72 w-full" /></div>;
  }
  if (!dados) return null;
  const resumo = dados.resumo;
  const contextoTrace = {empresaId, empresaNome: reportContext?.contexto.empresaNome ?? "Empresa selecionada", periodo, universo:"Todos os produtos da consulta, antes dos filtros locais"};
  const temCusto = dados.itens.some(item => item.lucroDepoisEdv !== null);
  const consultadoTexto = consultadoEm
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "medium",
        timeZone: "America/Sao_Paulo",
      }).format(new Date(consultadoEm))
    : new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "medium",
        timeZone: "America/Sao_Paulo",
      }).format(new Date(dados.consultadoEm));

  const seletorVisao = (
    <ReportViewSelector
      pronto={visaoPronta}
      view={visao}
      options={[
        { value: "produto", label: "Itens", icon: LayoutList },
        { value: "faixa", label: "Faixas de margem", icon: PieChart },
      ]}
      onViewChange={(proxima) => { if (proxima !== visao) { setComparativo(false); setVisao(proxima as VisaoMargem); } }}
    />
  );

  return (
    <ReportVisaoProvider>
    <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
      <ReportBarraVisao controlesDireita={visao==="produto"?<ComparativoToggle ativo={comparativo} onChange={setComparativo}/>:null}>{seletorVisao}</ReportBarraVisao>

      {!(visao === "produto" && comparativo) && <ReportIndicators itens={[
        { rotulo: "Vendas líquidas", valor: formatarMoeda(resumo.faturamentoDepoisEdv), definicao:"Faturamento após devoluções no período, antes dos filtros locais." },
        { rotulo: "Lucro após devoluções", valor: temCusto ? formatarMoeda(resumo.lucroDepoisEdv) : "—", definicao:"Lucro após devoluções dos produtos com custo de reposição válido." },
        { rotulo: "Margem após devoluções", rastreabilidade: rastrearMargemEdv("margemAposEdv", resumo, temCusto, contextoTrace), valor: resumo.faturamentoComCustoDepoisEdv > 0 ? formatarPercentual(resumo.margemDepoisEdv, 1) : "—", definicao:"Margem líquida calculada sobre a receita coberta por custo de reposição." },
        { rotulo: "Devoluções de venda", valor: formatarMoeda(resumo.devolucoesEdv), definicao:"Valor das devoluções de venda no período." },
      ]} />}
      {dados.itens.some(item => item.lucroDepoisEdv === null) && <p role="status" className="text-xs text-muted-foreground">{formatarNumero(dados.itens.filter(item => item.lucroDepoisEdv === null).length, 0)} de {formatarNumero(dados.itens.length, 0)} produtos sem custo de reposição válido. Lucro e margem consideram apenas a base coberta.</p>}
      {!(visao === "produto" && comparativo) && <p className="text-xs text-muted-foreground">Indicadores do período completo, antes dos filtros locais. A tabela apresenta o recorte selecionado.</p>}
      {resumo.produtosMargemNegativa > 0 && <p className="text-xs text-negativo">{formatarNumero(resumo.produtosMargemNegativa, 0)} produto(s) com margem negativa.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p role="status" aria-live="polite">{formatarNumero(itens.length, 0)} de {formatarNumero(dados.itens.length, 0)} produtos no recorte selecionado.</p>
        <p className="flex items-center gap-2">
          {atualizando ? "Atualizando..." : `Dados atualizados em ${consultadoTexto}`}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="min-h-11 text-xs sm:min-h-8"
            disabled={carregando}
            onClick={atualizar}
            title="Ignorar o cache e consultar o Syspro novamente"
          >
            {carregando ? "Consultando..." : "Atualizar"}
          </Button>
        </p>
      </div>

      <DataFilterBar
        busca={busca}
        onBuscaChange={onBuscaChange}
        placeholder="Buscar produto, código, marca ou empresa..."
        temFiltrosAtivos={Boolean(busca) || situacao !== "todas" || curva !== "todas"}
        onLimpar={() => { onBuscaChange(""); setSituacao("todas"); setCurva("todas"); }}
      >
        <FiltroRelatorio
          rotulo="Situação da margem"
          valor={situacao}
          opcoes={[
            { valor: "todas", rotulo: "Todas as margens" },
            { valor: "negativa", rotulo: "Margem negativa" },
            { valor: "baixa", rotulo: "Margem abaixo de 20%" },
            { valor: "saudavel", rotulo: "Margem a partir de 20%" },
            { valor: "sem-custo", rotulo: "Sem custo de reposição" },
          ]}
          onChange={(valor) => setSituacao(valor as SituacaoMargem)}
        />
        <FiltroRelatorio
          rotulo="Curva ABC por demanda líquida"
          valor={curva}
          opcoes={[
            { valor: "todas", rotulo: "Demanda: todas as classes" },
            { valor: "A", rotulo: "Demanda: A" },
            { valor: "B", rotulo: "Demanda: B" },
            { valor: "C", rotulo: "Demanda: C" },
          ]}
          onChange={(valor) => setCurva(valor as "todas" | "A" | "B" | "C")}
        />
      </DataFilterBar>

      {visao === "produto" && comparativo ? (anterior.erro ? <FeedbackState variant="error" title="Falha no comparativo de margens" description={anterior.erro} onRetry={anterior.atualizar}/> : anterior.carregando || anterior.atualizando ? <p role="status">Consultando margens do período anterior…</p> : <VisaoComparativoDimensao dimensaoId="produto" rotuloDimensao="Produto" itensAtuais={pares.atual.map(projetar)} itensAnteriores={pares.anterior.map(projetar)} comparacaoDisponivel={Boolean(anterior.dados && periodoAnterior)} rotuloPeriodoAnterior={periodoAnterior ? `${periodoAnterior.inicial} a ${periodoAnterior.final}` : undefined} metricas={["lucro","margem"]}/>) : visao === "produto" ? (
        <ReportTable<ItemAnaliseMargem> preencherAltura
          caption="Margem por produto antes e depois das devoluções" preferenceId="margens-produto" legacyPreferenceId="Margem por produto antes e depois das devoluções"
              hiddenColumnIds={[]}
          label="produtos"
          data={itens}
          ordenacaoInicial={{id:"faturamento",descending:true}}
          rowKey={(item) => `${item.empresaId}-${item.produtoId ?? item.codigo}`}
          stickyFirst
          exportObservacoes="Margens calculadas exclusivamente com custo de reposição. A devolução é vinculada por ID interno do produto (não exportado); o Kardex não permite atribuir devolução a vendedor ou cliente."
          columns={[
            { id: "produto", header: <>Produto</>, kind: "name", value: (item) => item.produto, exportValue: (item) => item.produto, cell: (item) => <button type="button" className="min-h-11 text-left break-words hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary sm:min-h-8" aria-haspopup="dialog" onClick={evento => {evento.currentTarget.focus({preventScroll:true});setProdutoChave(JSON.stringify([chave,item.empresaId,item.produtoId ?? item.codigo]));}}><span className="block font-medium">{item.produto}</span><span className="block font-mono text-[length:var(--texto-xs)] text-muted-foreground">{item.codigo || "Sem código auxiliar"}</span></button> },
            { id: "empresa", header: <>Empresa</>, kind: "name", value: (item) => item.empresaNome, cell: (item) => <>{item.empresaNome}</> },
            { id: "faturamento", header: <>Venda total</>, kind: "currency", value: (item) => item.valorVendido, cell: (item) => <>{formatarMoeda(item.valorVendido)}</> },
            { id: "edv", header: <>Devoluções de venda</>, kind: "currency", value: (item) => item.valorDevolvido, cell: (item) => <>{formatarMoeda(item.valorDevolvido)}</> },
            { id: "faturamentoLiquido", header: <>Vendas líquidas</>, kind: "currency", value: (item) => item.valorVendaLiquida, cell: (item) => <>{formatarMoeda(item.valorVendaLiquida)}</> },
            { id: "margemAntes", header: <span title="Margem antes das devoluções">Margem ant.</span>, kind: "percent", value: (item) => item.margemAntesEdv, exportValue: (item) => item.margemAntesEdv === null ? "Sem custo" : formatarPercentual(item.margemAntesEdv, 1), cell: (item) => <>{item.margemAntesEdv === null ? "—" : formatarPercentual(item.margemAntesEdv, 1)}</> },
            { id: "margemDepois", header: <span title="Margem depois de descontar as devoluções">Margem líq.</span>, kind: "percent", value: (item) => item.margemDepoisEdv, exportValue: (item) => item.margemDepoisEdv === null ? "Sem custo" : formatarPercentual(item.margemDepoisEdv, 1), cell: (item) => <span className={item.margemDepoisEdv !== null && item.margemDepoisEdv < 0 ? "font-semibold text-destructive" : ""}>{item.margemDepoisEdv === null ? "—" : formatarPercentual(item.margemDepoisEdv, 1)}</span> },
  { id: "lucroDepois", header: <span title="Lucro bruto após as devoluções">Lucro líq.</span>, kind: "currency", value: (item) => item.lucroDepoisEdv, exportValue: (item) => item.lucroDepoisEdv ?? "Sem custo", cell: (item) => <span className={item.lucroDepoisEdv !== null && item.lucroDepoisEdv < 0 ? "font-semibold text-destructive" : ""}>{item.lucroDepoisEdv === null ? "—" : formatarMoeda(item.lucroDepoisEdv)}</span> },
            { id: "impacto", header: <>Impacto no lucro</>, kind: "currency", value: (item) => item.impactoLucroEdv, exportValue: (item) => item.impactoLucroEdv ?? "Sem custo", cell: (item) => <>{item.impactoLucroEdv === null ? "—" : formatarMoeda(item.impactoLucroEdv)}</> },
          ]}
        />
      ) : (
      <ReportTable<LinhaAgregadaMargem> preencherAltura
        caption="Margem por faixa de margem" preferenceId="margens-faixa" legacyPreferenceId="Margem por faixa de margem"
        label="faixas"
        data={agregado}
        rowKey={(linha) => linha.chave}
        stickyFirst
        columns={[
          { id: "grupo", header: <>Faixa</>, kind: "name", value: (linha) => linha.rotulo, cell: (linha) => <span className="font-medium">{linha.rotulo}</span> },
          { id: "produtos", header: <>Produtos</>, kind: "number", value: (linha) => linha.produtos, cell: (linha) => <>{formatarNumero(linha.produtos, 0)}</> },
          { id: "vendaTotal", header: <>Venda total</>, kind: "currency", value: (linha) => linha.vendaTotal, cell: (linha) => <>{formatarMoeda(linha.vendaTotal)}</> },
          { id: "devolucoes", header: <>Devoluções de venda</>, kind: "currency", value: (linha) => linha.devolucoes, cell: (linha) => <>{formatarMoeda(linha.devolucoes)}</> },
          { id: "vendaLiquida", header: <>Vendas líquidas</>, kind: "currency", value: (linha) => linha.vendaLiquida, cell: (linha) => <>{formatarMoeda(linha.vendaLiquida)}</> },
          { id: "lucro", header: <span title="Lucro bruto após as devoluções">Lucro líq.</span>, kind: "currency", value: (linha) => linha.lucro, cell: (linha) => <span className={linha.lucro !== null && linha.lucro < 0 ? "font-semibold text-negativo" : ""}>{linha.lucro === null ? "—" : formatarMoeda(linha.lucro)}</span> },
          { id: "margem", header: <>Margem</>, kind: "percent", value: (linha) => linha.margem, cell: (linha) => <span className={linha.margem !== null && linha.margem < 0 ? "font-semibold text-negativo" : ""}>{linha.margem === null ? "—" : formatarPercentual(linha.margem, 1)}</span> },
        ]}
        resumo={(linhas) => ({
          label: `${formatarNumero(linhas.length, 0)} faixas`,
          itens: [
            { rotulo: "Venda total", valor: formatarMoeda(linhas.reduce((t, l) => t + l.vendaTotal, 0)) },
            { rotulo: "Vendas líquidas", valor: formatarMoeda(linhas.reduce((t, l) => t + l.vendaLiquida, 0)) },
          ],
        })}
      />

      )}

      <p className="text-xs text-muted-foreground">
        A devolução é relacionada pela chave interna do produto; só o código auxiliar é exibido. O Kardex não informa vínculo confiável com vendedor e nota original, então o impacto aparece por produto e empresa, sem rateio estimado.
      </p>
      <DetailDialog aberto={Boolean(produtoSelecionado)} onOpenChange={aberto => { if (!aberto) setProdutoChave(null); }} titulo={produtoSelecionado?.produto ?? "Detalhes do produto"} meta={produtoSelecionado ? `Código auxiliar ${produtoSelecionado.codigo || "não informado"} · ${produtoSelecionado.empresaNome}` : undefined}>
          {produtoSelecionado ? <div className="space-y-4 p-4 sm:p-6">
            <dl className="grid grid-cols-2 gap-3">
              {[
                ["Faturamento antes", formatarMoeda(produtoSelecionado.valorVendido)],
                ["Devoluções de venda", formatarMoeda(produtoSelecionado.valorDevolvido)],
                ["Vendas líquidas", formatarMoeda(produtoSelecionado.valorVendaLiquida)],
                ["Quantidade líquida", formatarNumero(produtoSelecionado.quantidadeLiquidaReal, 2)],
                ["Custo de reposição", produtoSelecionado.custoReposicaoMedio == null ? "Sem custo" : formatarMoeda(produtoSelecionado.custoReposicaoMedio)],
                ["Lucro após devoluções", produtoSelecionado.lucroDepoisEdv == null ? "—" : formatarMoeda(produtoSelecionado.lucroDepoisEdv)],
                ["Margem antes", produtoSelecionado.margemAntesEdv == null ? "—" : formatarPercentual(produtoSelecionado.margemAntesEdv, 1)],
                ["Margem após devoluções", produtoSelecionado.margemDepoisEdv == null ? "—" : formatarPercentual(produtoSelecionado.margemDepoisEdv, 1)],
              ].map(([rotulo, valor]) => <div key={rotulo} className="border-t border-linha py-3 min-w-0"><dt className="text-xs text-muted-foreground">{rotulo}</dt><dd className="mt-1 num break-words font-semibold">{valor}</dd></div>)}
            </dl>
            {produtoSelecionado.produtoId && <EstoqueProduto360 key={produtoChave} empresaId={produtoSelecionado.empresaId} produtoId={produtoSelecionado.produtoId} unidade={produtoSelecionado.unidade} periodo={periodo}/>}
            <SimuladorPreco key={produtoChave} custoInicial={produtoSelecionado.custoReposicaoMedio ?? 0} precoInicial={produtoSelecionado.quantidadeVendida > 0 ? produtoSelecionado.valorVendido / produtoSelecionado.quantidadeVendida : 0}/>
            <p className="text-xs leading-relaxed text-muted-foreground">Margem calculada somente pelo custo de reposição. O ID interno foi usado no relacionamento com o Kardex, mas não é exibido.</p>
          </div> : null}
      </DetailDialog>
    </div>
    </ReportVisaoProvider>
  );
}
