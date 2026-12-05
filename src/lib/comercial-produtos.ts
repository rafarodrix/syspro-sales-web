import { acumularVendaComercial, agregarDevolucoesComerciais, calcularIndicadoresComerciais, ehEdvNoPeriodo, type AcumuladorVendaComercial, type PeriodoComercial, type TotaisDevolucao } from "@/lib/comercial-core";
import { movimentoNoGrupoConfigurado } from "@/lib/grupo-estoque";
import { calcularPercentual, classificarCurvaABC, normalizarCodigoProduto, type ClasseCurvaABC } from "@/lib/metricas-negocio";
import type { MovimentoKardex } from "@/lib/kardex";
import type { VendaProduto } from "@/lib/syspro-api";

export type ProdutoComercial = Pick<AcumuladorVendaComercial, "quantidadeVendida" | "valorVendido"> & TotaisDevolucao & ReturnType<typeof calcularIndicadoresComerciais> & {
  codigo: string; produto: string; unidade: string; produtoId?: string; marca?: string; curva: ClasseCurvaABC;
};
type AcumuladorProduto = AcumuladorVendaComercial & TotaisDevolucao & {
  codigo: string; produto: string; unidade: string; produtoId?: string; marca?: string;
  ultimaData: string; ultimaOrdem: number;
};
function novoProduto(dados: Pick<AcumuladorProduto, "codigo" | "produto" | "unidade" | "produtoId" | "marca">): AcumuladorProduto {
  return { ...dados, quantidadeVendida: 0, valorVendido: 0, quantidadeDevolvida: 0, valorDevolvido: 0,
    totalCustoAquisicao: 0, totalCustoReposicao: 0, quantidadeComCustoAquisicao: 0, quantidadeComCustoReposicao: 0,
    ultimaData: "", ultimaOrdem: -1 };
}

/** Perfil comercial sem saldos, ruptura ou cobertura. Preserva inclusive a
 * seleção cronológica de marca usada em compras. Entrada: uma empresa. */
export function montarBaseComercial(vendas: readonly VendaProduto[], movimentos: readonly MovimentoKardex[], periodo: PeriodoComercial, grupo?: string | null): ProdutoComercial[] {
  const produtos = new Map<string, AcumuladorProduto>();
  for (const venda of vendas) {
    const produtoId = String(venda.produto_id ?? "").trim();
    const id = normalizarCodigoProduto(produtoId, "");
    if (!id) continue;
    const codigo = String(venda.produto_codigo_auxiliar ?? "").trim();
    const item = produtos.get(id) ?? novoProduto({ codigo, produto: venda.produto_descricao?.trim() || "Produto sem descrição", unidade: venda.produto_un?.trim() || "-", produtoId, marca: undefined });
    acumularVendaComercial(item, venda);
    if (!item.codigo && codigo) item.codigo = codigo;
    produtos.set(id, item);
  }
  const devolucoes = agregarDevolucoesComerciais(movimentos, periodo, grupo);
  movimentos.forEach((movimento, ordem) => {
    const id = normalizarCodigoProduto(movimento.produtoIdProduto, "");
    if (!id) return;
    let item = produtos.get(id);
    if (!item && ehEdvNoPeriodo(movimento, periodo)) {
      item = novoProduto({ codigo: movimento.produtoCodigoAuxiliar?.trim() || "", produto: movimento.produtoDescricao?.trim() || "Produto sem descrição", unidade: "-", produtoId: movimento.produtoIdProduto?.trim(), marca: movimento.produtoMarca?.trim() || undefined });
      produtos.set(id, item);
    }
    if (!item || !movimentoNoGrupoConfigurado(movimento.grupoEstoque, grupo)) return;
    const data = movimento.dataMovimento.slice(0, 10);
    if (data > item.ultimaData || (data === item.ultimaData && ordem > item.ultimaOrdem)) {
      item.marca = movimento.produtoMarca?.trim() || item.marca;
      item.ultimaData = data;
      item.ultimaOrdem = ordem;
    }
  });
  const itens = [...produtos.entries()].map(([id, item]) => {
    const dev = devolucoes.get(id) ?? { quantidadeDevolvida: 0, valorDevolvido: 0 };
    return { codigo: item.codigo, produto: item.produto, unidade: item.unidade, produtoId: item.produtoId, marca: item.marca,
      quantidadeVendida: item.quantidadeVendida, valorVendido: item.valorVendido, ...dev,
      ...calcularIndicadoresComerciais({ ...item, ...dev }) };
  }).sort((a, b) => b.demandaLiquida - a.demandaLiquida || a.codigo.localeCompare(b.codigo));
  const total = itens.reduce((soma, item) => soma + item.demandaLiquida, 0);
  let acumulado = 0;
  return itens.map(item => {
    const curva = classificarCurvaABC(total > 0 ? calcularPercentual(acumulado, total) : 100);
    acumulado += item.demandaLiquida;
    return { ...item, curva };
  });
}
