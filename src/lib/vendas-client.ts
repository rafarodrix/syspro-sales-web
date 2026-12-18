import type { QueryClient } from "@tanstack/react-query";
import { reportQueryKeys, reportQueryPolicy, normalizarEmpresaConsulta } from "@/lib/query-key";
import { aguardarConsulta, invalidarConsulta } from "@/lib/consulta-compartilhada";
import { ResumoVendas } from "@/lib/vendas";
import type { Periodo } from "@/components/date-range-filter";
import type { VendaProduto } from "@/lib/syspro-api";

export interface RespostaVendasApi {
  vendas: VendaProduto[];
  resumo: ResumoVendas;
  cached?: boolean;
}

export function chaveVendas(empresaId: string, periodo: Periodo): string {
  return reportQueryKeys.vendas(empresaId, periodo)[1];
}

class VendasApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) { super(message); this.name="VendasApiError"; this.status=status; }
}

async function requisitarVendas(
  empresaId: string,
  periodo: Periodo,
  opcoes?: { forcarAtualizacao?: boolean; signal?: AbortSignal }
): Promise<VendaProduto[]> {
  const res = await fetch("/api/vendas", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      empresaId: normalizarEmpresaConsulta(empresaId),
      dtInicial: periodo.inicial,
      dtFinal: periodo.final,
      forcarAtualizacao: opcoes?.forcarAtualizacao,
      somenteDados: true,
    }),
    signal: opcoes?.signal,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new VendasApiError(errorData.error || "Erro ao consultar vendas no servidor.",res.status);
  }

  const json: Pick<RespostaVendasApi,"vendas"> = await res.json();
  if (!Array.isArray(json.vendas)) throw new Error("Resposta de vendas inválida.");
  return json.vendas;
}

/**
 * Consulta de vendas com cache compartilhado por empresa + período.
 *
 * Navegar entre telas (Vendas, Relatórios, Fornecedores) com o mesmo recorte
 * reaproveita o resultado em vez de bater no Syspro de novo. "Forçar
 * atualização" invalida só essa chave.
 */
export async function buscarVendasApi(
  empresaId: string,
  periodo: Periodo,
  opcoes: { forcarAtualizacao?: boolean; signal?: AbortSignal; queryClient: QueryClient }
): Promise<VendaProduto[]> {
  if (!empresaId || !periodo.inicial || !periodo.final) {
    throw new Error("Empresa e período são obrigatórios para a consulta.");
  }

  opcoes?.signal?.throwIfAborted();
  {
    const client = opcoes.queryClient;
    const queryKey = reportQueryKeys.vendas(empresaId, periodo);
    if (opcoes.forcarAtualizacao) {
      await invalidarConsulta(client, queryKey, opcoes.signal);
    }
    opcoes.signal?.throwIfAborted();
    const voo = client.fetchQuery({
      queryKey,
      queryFn: ({ signal }) => requisitarVendas(empresaId, periodo, { forcarAtualizacao: opcoes.forcarAtualizacao, signal }),
      ...reportQueryPolicy(),
    });
    try {
      return await aguardarConsulta(voo, opcoes.signal);
    } catch (erro) {
      if(erro instanceof VendasApiError && (erro.status===401||erro.status===403)) {
        // Não manter dados autorizados antigos depois de uma negativa explícita do servidor.
        await client.cancelQueries();
        client.clear();
        if(typeof window!=="undefined")window.location.replace(erro.status===401?"/login":"/");
      }
      throw erro;
    }
  }
}
