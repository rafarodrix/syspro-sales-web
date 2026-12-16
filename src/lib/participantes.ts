import type { VendaComEmpresa } from "@/lib/syspro-api";
import { dataCompraIso } from "@/lib/clientes-frequencia";
import { normalizarNomeCliente, type ContatoCliente } from "@/lib/itens-por-cliente";
import { isClienteConsumidorGenerico } from "@/lib/vendas";
import { normalizarPesquisa as termo, prepararPesquisa } from "@/lib/global-search";

export type AgrupamentoParticipantes = "cliente" | "dia" | "mes" | "detalhado";
export interface FiltrosParticipantes {
  busca?: string;
  produto: string;
  departamento: string;
  produtosSelecionados?: string[];
  departamentosSelecionados?: string[];
  cliente: string;
  agrupamento: AgrupamentoParticipantes;
}
export interface LinhaParticipante {
  chave: string;
  cliente: string;
  telefone: string;
  periodo: string;
  datas: string[];
  itens: number;
  produtos: string[];
  departamentos: string[];
  empresa: string;
  detalhes: { data: string; produto: string; departamento: string; documento: string }[];
}

export function chaveProdutoParticipante(venda: VendaComEmpresa): string {
  return JSON.stringify([venda.empresa_id || venda.empresa_codigo, venda.produto_id, venda.produto_descricao]);
}

export function contatosSemAmbiguidade(contatos: ContatoCliente[]) {
  const mapa = new Map<string, ContatoCliente | null>();
  for (const contato of contatos) {
    const nome = normalizarNomeCliente(contato.nome);
    if (!nome || !contato.codigo) continue;
    const anterior = mapa.get(nome);
    if (anterior === null || (anterior && anterior.codigo !== contato.codigo)) mapa.set(nome, null);
    else if (!anterior || (!anterior.telefone && contato.telefone)) mapa.set(nome, contato);
  }
  return mapa;
}

export function analisarParticipantes(
  vendas: VendaComEmpresa[],
  filtros: FiltrosParticipantes,
  contatosPorEmpresa: ReadonlyMap<string, ContatoCliente[]> = new Map(),
) {
  const contatos = new Map([...contatosPorEmpresa].map(([empresa, lista]) => [empresa, contatosSemAmbiguidade(lista)]));
  const grupos = new Map<string, { linha: LinhaParticipante; datas: Set<string>; produtos: Set<string>; departamentos: Set<string> }>();
  const participantes = new Set<string>();
  const produtosFiltro = new Set(filtros.produtosSelecionados);
  const departamentosFiltro = new Set(filtros.departamentosSelecionados);
  const buscaProduto = termo(filtros.produto);
  const buscaCliente = termo(filtros.cliente);
  const corresponde = prepararPesquisa(filtros.busca ?? "");
  let semData = 0;
  let itens = 0;
  for (const [indice, venda] of vendas.entries()) {
    const nome = normalizarNomeCliente(venda.cliente_nome);
    if (!nome || isClienteConsumidorGenerico(nome)) continue;
    if (!termo([venda.produto_descricao, venda.produto_id, venda.produto_codigo_auxiliar ?? ""].join(" ")).includes(buscaProduto)) continue;
    if (produtosFiltro.size && !produtosFiltro.has(chaveProdutoParticipante(venda))) continue;
    if (departamentosFiltro.size && !departamentosFiltro.has(venda.produto_departamento)) continue;
    if (filtros.departamento && venda.produto_departamento !== filtros.departamento) continue;
    if (!termo(nome).includes(buscaCliente)) continue;
    const empresa = venda.empresa_id || venda.empresa_codigo;
    const contato = contatos.get(empresa)?.get(nome);
    if (!corresponde([
      { valor: nome }, { valor: contato?.telefone, tipo: "telefone" },
      { valor: venda.produto_descricao }, { valor: venda.produto_id, tipo: "codigo" },
      { valor: venda.produto_codigo_auxiliar, tipo: "codigo" }, { valor: venda.produto_departamento },
      { valor: venda.empresa_nome }, { valor: venda.empresa_razao }, { valor: venda.nf_numero, tipo: "codigo" },
    ])) continue;
    const data = dataCompraIso(venda.nf_dt_emissao);
    if (!data) { semData++; continue; }
    const identidade = JSON.stringify([empresa, nome, venda.cliente_cidade, venda.cliente_uf]);
    participantes.add(identidade);
    itens++;
    const periodo = filtros.agrupamento === "mes" ? data.slice(0, 7) : filtros.agrupamento === "dia" || filtros.agrupamento === "detalhado" ? data : "";
    const chave = JSON.stringify([identidade, periodo, filtros.agrupamento === "detalhado" ? indice : null]);
    const grupo = grupos.get(chave) ?? {
      linha: { chave, cliente: nome, telefone: contato?.telefone ?? "", periodo, datas: [], itens: 0, produtos: [], departamentos: [], empresa: venda.empresa_nome || venda.empresa_razao || empresa, detalhes: [] },
      datas: new Set<string>(), produtos: new Set<string>(), departamentos: new Set<string>(),
    };
    grupo.datas.add(data);
    grupo.produtos.add(venda.produto_descricao);
    grupo.departamentos.add(venda.produto_departamento);
    grupo.linha.detalhes.push({ data, produto: venda.produto_descricao, departamento: venda.produto_departamento, documento: venda.nf_numero });
    grupo.linha.itens++;
    grupos.set(chave, grupo);
  }
  const linhas = [...grupos.values()].map(({linha, datas, produtos, departamentos}) => ({
    ...linha, datas: [...datas].sort(), produtos: [...produtos].sort(), departamentos: [...departamentos].sort(),
  })).sort((a,b) => a.periodo.localeCompare(b.periodo) || a.cliente.localeCompare(b.cliente, "pt-BR") || a.chave.localeCompare(b.chave));
  return { linhas, participantes: participantes.size, itens, semData };
}
