import type { VendaComEmpresa } from "@/lib/syspro-api";
import { dataCompraIso } from "@/lib/clientes-frequencia";
import { normalizarNomeCliente, type ContatoCliente } from "@/lib/itens-por-cliente";
import { isClienteConsumidorGenerico } from "@/lib/vendas";

export type AgrupamentoParticipantes = "cliente" | "dia" | "mes" | "detalhado";
export interface FiltrosParticipantes {
  produto: string;
  departamento: string;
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
}
const termo = (valor: string) => valor.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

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
  let semData = 0;
  let itens = 0;
  for (const [indice, venda] of vendas.entries()) {
    const nome = normalizarNomeCliente(venda.cliente_nome);
    if (!nome || isClienteConsumidorGenerico(nome)) continue;
    if (!termo([venda.produto_descricao, venda.produto_id, venda.produto_codigo_auxiliar ?? ""].join(" ")).includes(termo(filtros.produto))) continue;
    if (filtros.departamento && venda.produto_departamento !== filtros.departamento) continue;
    if (!termo(nome).includes(termo(filtros.cliente))) continue;
    const data = dataCompraIso(venda.nf_dt_emissao);
    if (!data) { semData++; continue; }
    const empresa = venda.empresa_id || venda.empresa_codigo;
    const contato = contatos.get(empresa)?.get(nome);
    const identidade = JSON.stringify([empresa, nome, venda.cliente_cidade, venda.cliente_uf]);
    participantes.add(identidade);
    itens++;
    const periodo = filtros.agrupamento === "mes" ? data.slice(0, 7) : filtros.agrupamento === "dia" || filtros.agrupamento === "detalhado" ? data : "";
    const chave = JSON.stringify([identidade, periodo, filtros.agrupamento === "detalhado" ? indice : null]);
    const grupo = grupos.get(chave) ?? {
      linha: { chave, cliente: nome, telefone: contato?.telefone ?? "", periodo, datas: [], itens: 0, produtos: [], departamentos: [] },
      datas: new Set<string>(), produtos: new Set<string>(), departamentos: new Set<string>(),
    };
    grupo.datas.add(data);
    grupo.produtos.add(venda.produto_descricao);
    grupo.departamentos.add(venda.produto_departamento);
    grupo.linha.itens++;
    grupos.set(chave, grupo);
  }
  const linhas = [...grupos.values()].map(({linha, datas, produtos, departamentos}) => ({
    ...linha, datas: [...datas].sort(), produtos: [...produtos].sort(), departamentos: [...departamentos].sort(),
  })).sort((a,b) => a.periodo.localeCompare(b.periodo) || a.cliente.localeCompare(b.cliente, "pt-BR") || a.chave.localeCompare(b.chave));
  return { linhas, participantes: participantes.size, itens, semData };
}
