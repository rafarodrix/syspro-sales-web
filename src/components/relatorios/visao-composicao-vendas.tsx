import { useMemo } from "react";
import { prepararPesquisa } from "@/lib/global-search";
import { ReportIndicators } from "./report-indicators";
import type { VendaProduto } from "@/lib/syspro-api";
import { COMPOSICOES, comporVendas, type ComposicaoVendas } from "@/lib/composicao-vendas";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import { ReportTable } from "./report-table";

export function VisaoComposicaoVendas({ vendas, visao, busca = "" }: {
  vendas: readonly VendaProduto[];
  visao: ComposicaoVendas;
  busca?: string;
}) {
  const config = COMPOSICOES[visao];
  const composicao = useMemo(() => comporVendas(vendas, visao), [vendas, visao]);
  const linhas = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return composicao.filter(linha => corresponde([{valor:linha.grupo},{valor:linha.detalhe}]));
  }, [composicao, busca]);
  const descricao = `Participação calculada sobre o faturamento de cada ${config.grupo.toLocaleLowerCase("pt-BR")}, antes da busca. Uma nota pode aparecer em mais de uma linha.`;

  return (
    <>
      <ReportIndicators itens={[
        {rotulo:"Faturamento do recorte",valor:formatarMoeda(linhas.reduce((soma,i)=>soma+i.faturamento,0)),definicao:"Soma do faturamento das combinações após pesquisa."},
        {rotulo:"Grupos no recorte",valor:formatarNumero(new Set(linhas.map(i=>i.grupo)).size,0),definicao:"Grupos distintos presentes nas linhas filtradas."},
        {rotulo:"Combinações",valor:formatarNumero(linhas.length,0),definicao:"Combinações de grupo e detalhe no recorte; documentos podem aparecer em várias linhas."},
      ]}/>
      <p className="text-xs text-muted-foreground">{descricao}</p>
      <ReportTable preencherAltura listaDisponivel
        caption={config.titulo}
        preferenceId={`composicao-${visao}`}
        data={linhas}
        label="combinações"
        rowKey={linha => linha.chave}
        exportObservacoes={descricao}
        columns={[
          { id: "grupo", header: config.grupo, kind: "name", value: l => l.grupo, cell: l => l.grupo },
          { id: "detalhe", header: config.detalhe, kind: "name", value: l => l.detalhe, cell: l => l.detalhe },
          { id: "notas", header: "Notas", kind: "number", value: l => l.notas, cell: l => formatarNumero(l.notas, 0) },
          { id: "faturamento", header: "Faturamento", kind: "currency", value: l => l.faturamento, exportValue: l => l.faturamento, cell: l => formatarMoeda(l.faturamento) },
          { id: "participacao", header: "Participação no grupo", kind: "percent", value: l => l.participacao, cell: l => l.participacao === null ? "—" : formatarPercentual(l.participacao, 1) },
        ]}
        resumo={visiveis => ({
          label: `${visiveis.length} combinações`,
          itens: [{ rotulo: "Faturamento", valor: formatarMoeda(visiveis.reduce((total, l) => total + l.faturamento, 0)) }],
        })}
      />
    </>
  );
}
