import { obterMovimentosEstoque } from "@/lib/estoque-service";
import { agregarDevolucoesComerciais, ehEdvNoPeriodo } from "@/lib/comercial-core";
import { criarCacheSyspro, chaveConsultaSyspro } from "@/lib/syspro-cache-policy";
import { dividirPeriodoKardex } from "@/lib/relatorio-compras";
import { normalizarDataIso } from "@/lib/periodo";
import { periodoConsultaValido, SalesQueryError, type EmpresaInfo } from "@/lib/sales-service";
import { SysproApiError } from "@/lib/syspro-api";
import { medirOperacao } from "@/lib/observability";
import type { MovimentoKardex } from "@/lib/kardex";

const cache = criarCacheSyspro<MovimentoKardex[]>("devolucoes", () => new SysproApiError("A configuração mudou durante a consulta. Consulte novamente.", 409));

/** Fonte especializada para uma empresa previamente autorizada.
 * O filtro EDV é local até existir contrato upstream homologado.
 * Preserva entradas e estornos; o agrupamento líquido ocorre depois de todas as janelas.
 */
export async function obterDevolucoesVenda({ empresa, dtInicial, dtFinal, signal, forcarAtualizacao = false }: {
  empresa: EmpresaInfo; dtInicial: string; dtFinal: string; signal?: AbortSignal; forcarAtualizacao?: boolean;
}) {
  if (!periodoConsultaValido(dtInicial, dtFinal)) throw new SalesQueryError("Informe um período válido de até 366 dias.", 400);
  const periodo = { inicial: normalizarDataIso(dtInicial), final: normalizarDataIso(dtFinal) };
  const chave = chaveConsultaSyspro(empresa, periodo.inicial, periodo.final, ["EDV"]);
  return cache.consultar(chave, (consultaSignal) => medirOperacao("commercial_returns_query", { empresaId: empresa.id }, async () => {
    const devolucoes: MovimentoKardex[] = [];
    for (const janela of dividirPeriodoKardex(periodo.inicial, periodo.final)) {
      consultaSignal.throwIfAborted();
      const movimentos = await obterMovimentosEstoque({ empresa, dtInicial: janela.inicial, dtFinal: janela.final, forcarAtualizacao, signal: consultaSignal });
      consultaSignal.throwIfAborted();
      for (const movimento of movimentos) if (ehEdvNoPeriodo(movimento, periodo)) devolucoes.push(movimento);
    }
    return devolucoes;
  }), { generation: cache.generation, signal, forcar: forcarAtualizacao });
}

export async function obterTotaisDevolucoesVenda(opcoes: Parameters<typeof obterDevolucoesVenda>[0]) {
  const movimentos = await obterDevolucoesVenda(opcoes);
  return agregarDevolucoesComerciais(movimentos, { inicial: normalizarDataIso(opcoes.dtInicial), final: normalizarDataIso(opcoes.dtFinal) }, opcoes.empresa.grupoEstoquePadrao);
}
