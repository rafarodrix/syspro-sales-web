import type { RelatorioCompras } from "@/lib/relatorio-compras";
import { resumirDecisaoCompra, situacaoEstoque } from "@/lib/compras-compra";
import { montarLinhasPedido, passaFiltroDocumento, passaFiltroAtendimento, resumirPedidos, type PedidoSyspro } from "@/lib/pedidos";
import { mesmaEmpresaCodigo } from "@/lib/empresa-codigo";

export function filtrarTitulosEmpresa(brutos: unknown[], codigo: string) {
  return brutos.filter(item => item !== null && typeof item === "object" && mesmaEmpresaCodigo((item as Record<string, unknown>).empresa_codigo, codigo));
}

export function resumoCompras360(relatorio: RelatorioCompras, alvo: number) {
  const itens = relatorio.itens;
  const avaliados = itens.filter(i => !["sem-saldo","sem-base"].includes(situacaoEstoque(i, alvo)));
  const valorizados = itens.filter(i => i.estoqueAtual !== null && i.custoEstoqueAquisicao != null && Number.isFinite(i.custoEstoqueAquisicao));
  const decisao = resumirDecisaoCompra(avaliados, alvo);
  return { produtos: itens.length, avaliados: avaliados.length, valorizados: valorizados.length,
    semBase: itens.length - avaliados.length, rupturas: decisao.rupturas, criticos: decisao.criticos,
    abaixo: decisao.abaixo, excesso: decisao.excessoProdutos,
    capital: valorizados.length ? valorizados.reduce((s,i)=>s+(i.custoEstoqueAquisicao ?? 0),0) : null };
}

export function resumoEntregas360(pedidos: PedidoSyspro[], agora = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(agora);
  const part = (tipo: string) => parts.find(p=>p.type===tipo)?.value ?? "";
  const hoje = part("year")+"-"+part("month")+"-"+part("day");
  const linhas = montarLinhasPedido(pedidos.filter(p=>passaFiltroDocumento(p,"pedido")&&passaFiltroAtendimento(p,"entrega")), {hoje,agoraMinutos:Number(part("hour"))*60+Number(part("minute"))});
  return resumirPedidos(linhas,{hoje});
}

export function link360(rota: string, empresa: string, periodo: {inicial:string;final:string}, aba?: string) {
  return rota+"?"+new URLSearchParams({empresa,periodoInicial:periodo.inicial,periodoFinal:periodo.final,...(aba?{aba}:{})}).toString();
}
