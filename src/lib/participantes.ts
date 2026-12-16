import type { VendaComEmpresa } from "@/lib/syspro-api";
import { dataCompraIso } from "@/lib/clientes-frequencia";
import { normalizarNomeCliente, type ContatoCliente } from "@/lib/itens-por-cliente";
import { isClienteConsumidorGenerico } from "@/lib/vendas";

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
const termo = (valor: string) => valor.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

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
  const termosBusca = termo(filtros.busca ?? "").split(/\s+/).filter(Boolean);
  const telefoneBusca = /^[\d\s()+.-]+$/.test(filtros.busca ?? "") ? (filtros.busca ?? "").replace(/\D/g, "") : "";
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
    if (termosBusca.length) {
      const texto = termo([nome, contato?.telefone ?? "", venda.produto_descricao, venda.produto_id, venda.produto_codigo_auxiliar ?? "", venda.produto_departamento, venda.empresa_nome ?? "", venda.empresa_razao ?? ""].join(" "));
      const telefone = (contato?.telefone ?? "").replace(/\D/g, "");
      if (!termosBusca.every(t => texto.includes(t)) && !(telefoneBusca && telefone.includes(telefoneBusca))) continue;
    }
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
