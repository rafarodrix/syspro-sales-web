import { useEffect, useMemo, useState } from "react";
import { ReportTable } from "./report-table";
import { ReportMetricStrip } from "./report-toolbar";
import { FiltroRelatorio } from "./filtro-relatorio";
import { Input } from "@/components/ui/input";
import type { VendaComEmpresa } from "@/lib/syspro-api";
import type { ContatoCliente } from "@/lib/itens-por-cliente";
import type { ContextoExportacao } from "./exportar-visao";
import { analisarParticipantes, type AgrupamentoParticipantes } from "@/lib/participantes";
import { formatarDataInputParaBR } from "@/lib/vendas";

export function VisaoParticipantes({ vendas, empresaId, contexto, busca }: {
  vendas: VendaComEmpresa[]; empresaId: string; contexto: ContextoExportacao; busca: string;
}) {
  const [produto, setProduto] = useState("");
  const [departamento, setDepartamento] = useState("");
  const [agrupamento, setAgrupamento] = useState<AgrupamentoParticipantes>("cliente");
  const [cadastro, setCadastro] = useState<{ chave: string; contatos: ContatoCliente[]; erro: boolean } | null>(null);
  const chave = JSON.stringify([empresaId, contexto.periodo.inicial, contexto.periodo.final]);
  const unica = Boolean(empresaId && empresaId !== "todas" && !empresaId.includes(","));
  useEffect(() => {
    if (!unica) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const resposta = await fetch("/api/clientes/cadastro", {
          method: "POST", headers: {"Content-Type":"application/json"}, signal: controller.signal,
          body: JSON.stringify({empresaId, dtInicial: contexto.periodo.inicial, dtFinal: contexto.periodo.final}),
        });
        const json = await resposta.json() as { clientes?: ContatoCliente[] };
        if (!controller.signal.aborted) setCadastro({chave, contatos: resposta.ok && Array.isArray(json.clientes) ? json.clientes : [], erro: !resposta.ok || !Array.isArray(json.clientes)});
      } catch {
        if (!controller.signal.aborted) setCadastro({chave, contatos: [], erro: true});
      }
    })();
    return () => controller.abort();
  }, [chave, unica, empresaId, contexto.periodo.inicial, contexto.periodo.final]);
  const departamentos = useMemo(() => [...new Set(vendas.map(v => v.produto_departamento).filter(Boolean))].sort(), [vendas]);
  const resultado = useMemo(() => {
    const contatos = new Map<string, ContatoCliente[]>();
    if (unica && cadastro?.chave === chave && !cadastro.erro) {
      const empresas = new Set(vendas.map(v => v.empresa_id || v.empresa_codigo));
      if (empresas.size === 1) for (const id of empresas) contatos.set(id, cadastro.contatos);
    }
    return analisarParticipantes(vendas, {produto, departamento, cliente: busca, agrupamento}, contatos);
  }, [vendas, produto, departamento, busca, agrupamento, unica, cadastro, chave]);
  return <div className="flex min-w-0 flex-col gap-3">
    <div className="flex flex-wrap items-center gap-2">
      <Input aria-label="Produto ou serviço" placeholder="Produto ou serviço" value={produto} onChange={e => setProduto(e.target.value)} className="w-full sm:w-64"/>
      <FiltroRelatorio rotulo="Departamento" valor={departamento || "todos"} onChange={v => setDepartamento(v === "todos" ? "" : v)} opcoes={[{valor:"todos",rotulo:"Departamentos"}, ...departamentos.map(d => ({valor:d,rotulo:d}))]}/>
      <FiltroRelatorio rotulo="Agrupar por" valor={agrupamento} onChange={v => setAgrupamento(v as AgrupamentoParticipantes)} opcoes={[{valor:"cliente",rotulo:"Cliente"},{valor:"dia",rotulo:"Dia"},{valor:"mes",rotulo:"Mês"},{valor:"detalhado",rotulo:"Detalhado"}]}/>
    </div>
    <ReportMetricStrip items={[{label:"Participantes estimados",value:resultado.participantes},{label:"Itens",value:resultado.itens}]}/>
    <p className="text-xs text-muted-foreground">Data de emissão • Identificação por nome</p>
    {!unica ? <p role="status" className="text-xs text-muted-foreground">Selecione uma empresa para consultar telefones.</p> : cadastro?.chave !== chave ? <p role="status" className="text-xs text-muted-foreground">Consultando telefones…</p> : cadastro.erro ? <p role="status" className="text-xs text-muted-foreground">Telefones indisponíveis.</p> : null}
    {resultado.semData > 0 && <p role="status" className="text-xs text-muted-foreground">{resultado.semData} itens sem data válida.</p>}
    <ReportTable data={resultado.linhas} rowKey={r => r.chave} preferenceId={"participantes-" + agrupamento} label="registros" exportObservacoes="Data de emissão, não de execução. Identificação estimada por nome, empresa e cidade; telefones ambíguos omitidos." columns={[
      {id:"cliente",header:"Cliente",kind:"name",value:r=>r.cliente,cell:r=>r.cliente},
      {id:"telefone",header:"Telefone",kind:"name",value:r=>r.telefone,cell:r=>r.telefone || "—"},
      {id:"datas",header:"Datas de emissão",kind:"name",value:r=>r.datas.map(formatarDataInputParaBR).join(", "),cell:r=>r.datas.map(formatarDataInputParaBR).join(", ")},
      {id:"produtos",header:"Produtos / serviços",kind:"name",value:r=>r.produtos.join(", "),cell:r=>r.produtos.join(", ")},
      {id:"departamentos",header:"Departamentos",kind:"name",value:r=>r.departamentos.join(", "),cell:r=>r.departamentos.join(", ")},
      {id:"itens",header:"Itens",kind:"number",value:r=>r.itens,cell:r=>r.itens},
    ]}/>
  </div>;
}
