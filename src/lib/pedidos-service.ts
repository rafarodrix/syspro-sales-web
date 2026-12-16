/**
 * Consulta de pedidos (DAV) no SysproServer.
 *
 * Usa a rota `/api/dynamic/query` (PUT com SQL) porque a rota de exportação
 * `venda/pedidos` não devolve o horário de conferência nem o de fechamento —
 * justamente as colunas que o acompanhamento operacional precisa.
 *
 * O SQL é FIXO: só as datas entram na consulta, depois de validadas como
 * AAAA-MM-DD. O filtro de empresa é aplicado em memória (o código da empresa
 * tem zeros à esquerda que variam por instalação).
 */
import { criarCacheSyspro, chaveConsultaSyspro } from "@/lib/syspro-cache-policy";
import { consultarDinamicaSyspro, SysproApiError } from "@/lib/syspro-api";
import { consolidarPedidosOperacionais, fechamentoConfiavel, type PedidoSyspro } from "@/lib/pedidos";
import { normalizarDataIso } from "@/lib/periodo";
import { mesmaEmpresaCodigo } from "@/lib/empresa-codigo";

export interface ConfigPedidos {
  baseUrl?: string | null;
  useIis?: boolean | null;
  token?: string | null;
}

const cachePedidos = criarCacheSyspro<PedidoSyspro[]>("entregas", () => new SysproApiError("A configuração mudou durante a consulta. Consulte novamente.", 409));

const PADRAO_DATA = /^\d{4}-\d{2}-\d{2}$/;

function montarSql(inicial: string, final: string): string {
  return [
    "select",
    "  p.ID_PEDIDO as id_pedido,",
    "  p.NUMERO as numero,",
    "  p.PARTICIPANTE_NOME as cliente,",
    "  p.DT_VENDA as data_venda,",
    "  p.HR_VENDA as hora_venda,",
    "  p.HR_SEPARADO as hora_conferido,",
    "  e.HR_SAIDA as hora_saida,",
    "  p.HR_FECHAMENTO as hora_fechamento,",
    "  e.ID_ENTREGADOR as id_entregador,",
    "  p.ID_SEPARADOR as id_separador,",
    "  part.NOME as entregador,",
    "  sep.NOME as separador,",
    "  p.STATUS as status,",
    "  p.STATUS2 as status2,",
    "  p.TP_PEDIDO as tipo_pedido,",
    "  p.ORIGEM as origem,",
    "  p.ENTREGA as entrega,",
    "  p.VLR_TOTAL as valor,",
    "  emp.CD_EMPRESA as empresa_codigo",
    "from PEDIDO p",
    "left join ENTREGA e on e.ID_PEDIDO = p.ID_PEDIDO",
    "left join PARTICIPANTE part on part.ID_PARTICIPANTE = e.ID_ENTREGADOR",
    "left join USUARIO sep on sep.ID_USUARIO = p.ID_SEPARADOR",
    "left join EMPRESA emp on emp.ID_EMPRESA = p.ID_EMPRESA",
    `where p.DT_VENDA between '${inicial}' and '${final}'`,
    "order by p.DT_VENDA, p.HR_VENDA",
  ].join("\n");
}

/* "01" e "1" são a mesma empresa: regra em @/lib/empresa-codigo. */

function texto(valor: unknown): string | null {
  const limpo = String(valor ?? "").trim();
  return limpo ? limpo : null;
}

function quantidade(valor: unknown, inteiro = false): number | null {
  if (typeof valor !== "number" && (typeof valor !== "string" || !valor.trim())) return null;
  const n = Number(valor);
  return Number.isFinite(n) && n >= 0 && (!inteiro || Number.isInteger(n)) ? n : null;
}

function normalizarPedido(registro: Record<string, unknown>): PedidoSyspro | null {
  const numero = texto(registro.numero);
  if (!numero) return null;
  return {
    numero,
    idPedido: texto(registro.id_pedido) ?? undefined,
    idSeparador: texto(registro.id_separador) ?? undefined,
    idEntregador: texto(registro.id_entregador) ?? undefined,
    quantidadeLinhas: quantidade(registro.quantidade_linhas, true),
    quantidadeProdutos: quantidade(registro.quantidade_produtos, true),
    quantidadeUnidades: quantidade(registro.quantidade_unidades),
    cliente: texto(registro.cliente) ?? "—",
    dataVenda: normalizarDataIso(String(registro.data_venda ?? "")),
    horaVenda: texto(registro.hora_venda),
    // O Syspro ainda não registra a saída para separação (só o fim da conferência).
    horaSeparacao: texto(registro.hora_separacao),
    horaConferido: texto(registro.hora_conferido),
    horaSaida: texto(registro.hora_saida),
    // Enquanto o pedido está aberto o Syspro repete o horário da venda aqui.
    horaFechamento: fechamentoConfiavel(texto(registro.hora_venda), texto(registro.hora_fechamento)),
    entregador: texto(registro.entregador),
    separador: texto(registro.separador),
    tipoPedido: String(registro.tipo_pedido ?? "").trim().toUpperCase(),
    entrega: String(registro.entrega ?? "").trim().toUpperCase() === "SIM",
    valor: Number(registro.valor ?? 0) || 0,
    origem: String(registro.origem ?? "").trim().toUpperCase(),
    status: String(registro.status ?? "").trim().toUpperCase() || "—",
    status2: String(registro.status2 ?? "").trim().toUpperCase() || "—",
    empresaCodigo: String(registro.empresa_codigo ?? "").trim(),
  };
}

export async function obterPedidos({
  empresa,
  inicial,
  final,
  signal,
  forcarAtualizacao = false,
}: {
  empresa: ConfigPedidos & { id?: string; empresaCodigo?: string | null };
  inicial: string;
  final: string;
  signal?: AbortSignal;
  forcarAtualizacao?: boolean;
}): Promise<PedidoSyspro[]> {
  const inicio = normalizarDataIso(inicial);
  const fim = normalizarDataIso(final);
  if (!PADRAO_DATA.test(inicio) || !PADRAO_DATA.test(fim) || inicio > fim) {
    throw new SysproApiError("Período inválido para consultar pedidos.", 400);
  }
  if (!empresa.baseUrl) {
    throw new SysproApiError("A empresa selecionada não possui uma origem Syspro configurada.", 400);
  }

  const config = { baseUrl: empresa.baseUrl, useIis: Boolean(empresa.useIis), token: empresa.token };
  const buscar = async (sinal?: AbortSignal) => {
  const linhas = await consultarDinamicaSyspro(config, montarSql(inicio, fim), sinal);
  if (linhas.some(linha => !linha || typeof linha !== "object" || Array.isArray(linha) || !Object.hasOwn(linha, "numero") || !Object.hasOwn(linha, "empresa_codigo"))) {
    throw new SysproApiError("Formato dos pedidos incompatível com a consulta de entregas.", 502);
  }
  
  return consolidarPedidosOperacionais(linhas
    .map((linha) => normalizarPedido(linha as Record<string, unknown>))
    .filter((pedido): pedido is PedidoSyspro => pedido !== null)
    .filter((pedido) => mesmaEmpresaCodigo(pedido.empresaCodigo, empresa.empresaCodigo)));
  };
  if (!empresa.id) return buscar(signal);
  const chave = chaveConsultaSyspro({ id: empresa.id, empresaCodigo: empresa.empresaCodigo ?? "", sysproBaseUrl: config.baseUrl, sysproUseIis: config.useIis, sysproToken: config.token }, inicio, fim);
  return cachePedidos.consultar(chave, () => buscar(), { generation: cachePedidos.generation, signal, forcar: forcarAtualizacao });
}
