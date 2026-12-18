import { useEffect, useMemo, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { DataFilterBar } from "@/components/data-filter-bar";
import { FiltrosPopover } from "@/components/ui/filtros-popover";
import { ReportTable } from "./report-table";
import { ReportIndicators } from "./report-indicators";
import { FiltroRelatorio } from "./filtro-relatorio";
import { Input } from "@/components/ui/input";
import type { VendaComEmpresa } from "@/lib/syspro-api";
import type { ContatoCliente } from "@/lib/itens-por-cliente";
import type { ContextoExportacao } from "./exportar-visao";
import { analisarParticipantes, chaveProdutoParticipante, type AgrupamentoParticipantes } from "@/lib/participantes";
import { projetarExportacaoEmpresa, nomeArquivoRelatorio } from "@/lib/report-company-scope";
import { toast } from "sonner";
import { formatarMoeda, formatarNumero } from "@/lib/formatters";
import { formatarDataInputParaBR } from "@/lib/vendas";

export function VisaoParticipantes({ vendas, empresaId, contexto, busca, onBuscaChange, detalhamentoDireto = false }: {
  detalhamentoDireto?: boolean; vendas: VendaComEmpresa[]; empresaId: string; contexto: ContextoExportacao; busca: string; onBuscaChange: (valor: string) => void;
}) {
  const [buscaOpcoes, setBuscaOpcoes] = useState("");
  const [produtosSelecionados, setProdutosSelecionados] = useState<string[]>([]);
  const [departamentosSelecionados, setDepartamentosSelecionados] = useState<string[]>([]);
  const [agrupamento, setAgrupamento] = useState<AgrupamentoParticipantes>("detalhado");
  const { data: session } = authClient.useSession();
  const preferenceKey = !detalhamentoDireto && session?.user.id ? JSON.stringify(["syspro:participantes:v1",session.user.id,empresaId]) : "";
  const [carregado, setCarregado] = useState("");
  useEffect(() => {
    if (!preferenceKey) return;
    let ativo = true;
    queueMicrotask(() => {
      if (!ativo) return;
      try {
        const v = JSON.parse(localStorage.getItem(preferenceKey) ?? "{}");
        setProdutosSelecionados(Array.isArray(v.produtos) ? v.produtos.filter((s: unknown) => typeof s === "string") : []);
        setDepartamentosSelecionados(Array.isArray(v.departamentos) ? v.departamentos.filter((s: unknown) => typeof s === "string") : []);
        setAgrupamento(["cliente","dia","mes","detalhado"].includes(v.agrupamento) ? v.agrupamento : "detalhado");
      } catch { setProdutosSelecionados([]); setDepartamentosSelecionados([]); setAgrupamento("detalhado"); }
      setCarregado(preferenceKey);
    });
    return () => { ativo = false; };
  }, [preferenceKey]);
  useEffect(() => {
    if (!preferenceKey || carregado !== preferenceKey) return;
    try { localStorage.setItem(preferenceKey, JSON.stringify({produtos:produtosSelecionados, departamentos:departamentosSelecionados, agrupamento})); } catch { /* armazenamento indisponível */ }
  }, [preferenceKey, carregado, produtosSelecionados, departamentosSelecionados, agrupamento]);
  const [cadastro, setCadastro] = useState<{ chave: string; contatos: Map<string, ContatoCliente[]>; erro: boolean } | null>(null);
  const chave = JSON.stringify([empresaId, contexto.periodo.inicial, contexto.periodo.final]);
  const ids = useMemo(() => [...new Set(vendas.map(v => v.empresa_id).filter((id): id is string => Boolean(id)))].sort(), [vendas]);
  const escopo = ids.length ? ids.join(",") : empresaId !== "todas" && !empresaId.includes(",") ? empresaId : "";
  const chaveEscopo = JSON.stringify([chave, escopo]);
  useEffect(() => {
    if (!escopo) return;
    const controller = new AbortController();
    void (async () => {
      const contatos = new Map<string, ContatoCliente[]>();
      let erro = false;
      for (const id of escopo.split(",")) {
        if (controller.signal.aborted) return;
        try {
          const resposta = await fetch("/api/clientes/cadastro", {
            method: "POST", headers: {"Content-Type":"application/json"}, signal: controller.signal,
            body: JSON.stringify({empresaId: id, dtInicial: contexto.periodo.inicial, dtFinal: contexto.periodo.final}),
          });
          const json = await resposta.json() as { clientes?: ContatoCliente[] };
          if (resposta.ok && Array.isArray(json.clientes)) contatos.set(id, json.clientes);
          else erro = true;
        } catch { erro = true; }
      }
      if (!controller.signal.aborted) setCadastro({chave: chaveEscopo, contatos, erro});
    })();
    return () => controller.abort();
  }, [chaveEscopo, escopo, contexto.periodo.inicial, contexto.periodo.final]);
  const departamentos = useMemo(() => [...new Set(vendas.map(v => v.produto_departamento).filter(Boolean))].sort(), [vendas]);
  const resultado = useMemo(() => {
    const contatos = new Map(cadastro?.chave === chaveEscopo ? cadastro.contatos : []);
    if (escopo && !escopo.includes(",") && vendas.every(v => !v.empresa_id)) {
      const empresas = new Set(vendas.map(v => v.empresa_codigo));
      const lista = contatos.get(escopo);
      if (empresas.size === 1 && lista) for (const id of empresas) contatos.set(id, lista);
    }
    return analisarParticipantes(vendas, {historico:true,busca, produto:"", departamento:"", produtosSelecionados, departamentosSelecionados, cliente:"", agrupamento}, contatos);
  }, [vendas, produtosSelecionados, departamentosSelecionados, busca, agrupamento, cadastro, chaveEscopo, escopo]);
  const produtos = useMemo(() => [...new Map(vendas.map(v => [chaveProdutoParticipante(v), v.produto_descricao])).entries()].sort((a,b)=>a[1].localeCompare(b[1],"pt-BR")), [vendas]);
  return <div className="flex min-w-0 flex-col gap-3 lg:flex-1">
    <DataFilterBar busca={busca} onBuscaChange={onBuscaChange} placeholder="Pesquisar item, cliente, telefone, código ou documento..." temFiltrosAtivos={Boolean(busca.trim() || produtosSelecionados.length || departamentosSelecionados.length || agrupamento !== "detalhado")} onLimpar={()=>{onBuscaChange("");setBuscaOpcoes("");setProdutosSelecionados([]);setDepartamentosSelecionados([]);setAgrupamento("detalhado");}}>
      <FiltrosPopover ativos={Number(produtosSelecionados.length>0)+Number(departamentosSelecionados.length>0)+Number(agrupamento!=="detalhado")}>
      <details className="text-xs"><summary className="cursor-pointer">Produtos ({produtosSelecionados.length})</summary><Input aria-label="Pesquisar opções de produto" placeholder="Nome ou código" value={buscaOpcoes} onChange={e=>setBuscaOpcoes(e.target.value)}/><div className="max-h-48 overflow-auto">{produtos.filter(([id,nome])=>[id,nome].join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").includes(buscaOpcoes.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR"))).map(([id,nome])=><label key={id} className="flex min-h-11 items-center gap-2 py-2 break-words"><input type="checkbox" checked={produtosSelecionados.includes(id)} onChange={e=>setProdutosSelecionados(atual=>e.target.checked?[...atual,id]:atual.filter(v=>v!==id))}/>{nome}</label>)}</div></details>
      <details className="text-xs"><summary className="cursor-pointer">Departamentos ({departamentosSelecionados.length})</summary><div className="max-h-48 overflow-auto">{departamentos.map(d=><label key={d} className="flex min-h-11 items-center gap-2 py-2 break-words"><input type="checkbox" checked={departamentosSelecionados.includes(d)} onChange={e=>setDepartamentosSelecionados(atual=>e.target.checked?[...atual,d]:atual.filter(v=>v!==d))}/>{d}</label>)}</div></details>
      <FiltroRelatorio rotulo="Agrupar por" valor={agrupamento} onChange={v => setAgrupamento(v as AgrupamentoParticipantes)} opcoes={[{valor:"cliente",rotulo:"Cliente"},{valor:"dia",rotulo:"Dia"},{valor:"mes",rotulo:"Mês"},{valor:"detalhado",rotulo:"Linhas de venda"}]}/>
      </FiltrosPopover>
    </DataFilterBar>
    <ReportIndicators itens={[{rotulo:"Clientes identificados (estimativa)",valor:formatarNumero(resultado.participantes,0),definicao:"Identificação aproximada por nome, empresa e praça, após os filtros de participantes."},{rotulo:"Linhas de venda",valor:formatarNumero(resultado.itens,0),definicao:"Linhas de venda correspondentes aos filtros aplicados, antes do agrupamento."}]}/>
    {!escopo ? <p role="status" className="text-xs text-muted-foreground">Selecione uma empresa para consultar telefones.</p> : cadastro?.chave !== chaveEscopo ? <p role="status" className="text-xs text-muted-foreground">Consultando telefones…</p> : cadastro.erro ? <p role="status" className="text-xs text-muted-foreground">Telefones parcialmente indisponíveis.</p> : null}
    {resultado.semData > 0 && <p role="status" className="text-xs text-muted-foreground">{resultado.semData} itens sem data válida.</p>}
    <ReportTable preencherAltura listaDisponivel data={resultado.linhas} rowKey={r => r.chave} preferenceId={"participantes-" + agrupamento} label="registros" hiddenColumnIds={agrupamento==="detalhado"?["datas"]:agrupamento==="cliente"?["periodo","codigo","documento","quantidade","unidade"]:["cliente","telefone","codigo","documento","quantidade","unidade"]} exportExtras={[{id:"participantes-detalhes-xlsx",titulo:"Itens detalhados (.xlsx)",descricao:"",onSelect:()=>{void (async()=>{try { const {exportarParaXlsx}=await import("@/lib/exportar-xlsx"); const dados = projetarExportacaoEmpresa(["Empresa","Cliente","Telefone","Data de emissão","Produto / serviço","Departamento","Documento","Código","Quantidade","Unidade","Total"],resultado.linhas.flatMap(r=>r.detalhes.map(d=>[r.empresa,d.cliente,d.telefone,d.data?formatarDataInputParaBR(d.data):"",d.produto,d.departamento,d.documento,d.codigo,d.quantidade,d.unidade,d.total])), contexto.quantidadeEmpresas); exportarParaXlsx(nomeArquivoRelatorio("itens-detalhados",contexto.empresaNome,contexto.cnpj,contexto.periodo.inicial,contexto.periodo.final),dados.colunas,dados.linhas); } catch {toast.error("Falha ao exportar detalhes.");}})();}}]} detalheEm="dialog" tituloDetalhe={r=>r.cliente || "Itens da venda"} renderDetalhe={r=><dl className="divide-y divide-linha">{r.detalhes.map((d,i)=><div key={i} className="space-y-1 py-2"><dt className="text-sm font-medium">{d.produto}</dt><dd className="text-xs text-muted-foreground">{d.data?formatarDataInputParaBR(d.data):"Sem data"} · Doc. {d.documento} · {d.departamento}</dd><dd className="flex justify-between gap-2 text-xs"><span>{d.cliente} · {formatarNumero(d.quantidade,2)} {d.unidade}</span><strong>{formatarMoeda(d.total)}</strong></dd></div>)}</dl>} exportObservacoes="Data de emissão, não de execução. Identificação estimada por nome, empresa e cidade; telefones ambíguos omitidos." columns={[
      {id:"empresa",header:"Empresa",kind:"name",value:r=>r.empresa,cell:r=>r.empresa},
      {id:"cliente",header:"Cliente",kind:"name",value:r=>r.cliente,cell:r=>r.cliente},
      {id:"telefone",header:"Telefone",kind:"name",value:r=>r.telefone,cell:r=>r.telefone || "—"},
      {id:"periodo",header:"Período",kind:"name",value:r=>r.periodo,cell:r=>r.periodo.length===7?r.periodo.slice(5)+"/"+r.periodo.slice(0,4):r.periodo?formatarDataInputParaBR(r.periodo):"—"},
      {id:"datas",header:"Datas de emissão",kind:"name",value:r=>r.datas.map(formatarDataInputParaBR).join(", "),cell:r=>r.datas.map(formatarDataInputParaBR).join(", ")},
      {id:"produtos",header:"Produtos / serviços",kind:"name",value:r=>r.produtos.join(", "),cell:r=>r.produtos.join(", ")},
      {id:"departamentos",header:"Departamentos",kind:"name",value:r=>r.departamentos.join(", "),cell:r=>r.departamentos.join(", ")},
      {id:"itens",header:"Linhas",kind:"number",value:r=>r.itens,cell:r=>r.itens},
      {id:"codigo",header:"Código",kind:"name",value:r=>r.detalhes.length===1?r.detalhes[0].codigo:"",cell:r=>r.detalhes.length===1?r.detalhes[0].codigo:"—"},
      {id:"documento",header:"Documento",kind:"name",value:r=>r.detalhes.length===1?r.detalhes[0].documento:"",cell:r=>r.detalhes.length===1?r.detalhes[0].documento:"—"},
      {id:"quantidade",header:"Quantidade",kind:"number",value:r=>r.detalhes.length===1?r.detalhes[0].quantidade:null,cell:r=>r.detalhes.length===1?formatarNumero(r.detalhes[0].quantidade,2):"—"},
      {id:"unidade",header:"Unidade",kind:"name",value:r=>r.detalhes.length===1?r.detalhes[0].unidade:"",cell:r=>r.detalhes.length===1?r.detalhes[0].unidade:"—"},
      {id:"faturamento",header:"Valor líquido",kind:"currency",value:r=>r.faturamento,cell:r=>formatarMoeda(r.faturamento)},
    ]}/>
  </div>;
}
