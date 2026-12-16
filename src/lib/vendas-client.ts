import type { QueryClient } from "@tanstack/react-query";
import { aguardarConsulta } from "@/lib/consulta-compartilhada";
import { ResumoVendas } from "@/lib/vendas";
import type { Periodo } from "@/components/date-range-filter";
import type { VendaProduto } from "@/lib/syspro-api";
import {
  chaveConsulta,
  executarDeduplicado,
  invalidarCache,
  lerCache,
} from "@/lib/cache-consulta";

export interface RespostaVendasApi {
  vendas: VendaProduto[];
  resumo: ResumoVendas;
  cached?: boolean;
}

/** TTL do cache compartilhado entre telas (vendas, relatórios, fornecedores). */
const TTL_VENDAS_MS = 5 * 60_000;

export function chaveVendas(empresaId: string, periodo: Periodo): string {
  return chaveConsulta({
    recurso: "vendas",
    empresa: empresaId,
    inicial: periodo.inicial,
    final: periodo.final,
  });
}

async function requisitarVendas(
  empresaId: string,
  periodo: Periodo,
  opcoes?: { forcarAtualizacao?: boolean; signal?: AbortSignal }
): Promise<VendaProduto[]> {
  const res = await fetch("/api/vendas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      empresaId,
      dtInicial: periodo.inicial,
      dtFinal: periodo.final,
      forcarAtualizacao: opcoes?.forcarAtualizacao,
    }),
    signal: opcoes?.signal,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || "Erro ao consultar vendas no servidor.");
  }

  const json: RespostaVendasApi = await res.json();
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
  opcoes?: { forcarAtualizacao?: boolean; signal?: AbortSignal; queryClient?: QueryClient }
): Promise<VendaProduto[]> {
  if (!empresaId || !periodo.inicial || !periodo.final) {
    throw new Error("Empresa e período são obrigatórios para a consulta.");
  }

  opcoes?.signal?.throwIfAborted();
  const chave = chaveVendas(empresaId, periodo);
  if (opcoes?.queryClient) {
    const client = opcoes.queryClient;
    const queryKey = ["vendas", chave] as const;
    if (opcoes.forcarAtualizacao) {
      await client.cancelQueries({ queryKey, exact: true });
      await client.invalidateQueries({ queryKey, exact: true, refetchType: "none" });
    }
    opcoes.signal?.throwIfAborted();
    const voo = client.fetchQuery({
      queryKey,
      queryFn: ({ signal }) => requisitarVendas(empresaId, periodo, { forcarAtualizacao: opcoes.forcarAtualizacao, signal }),
      staleTime: TTL_VENDAS_MS,
      gcTime: TTL_VENDAS_MS,
      retry: false,
    });
    return aguardarConsulta(voo, opcoes.signal);
  }
  if (opcoes?.forcarAtualizacao) invalidarCache(chave);

  const emCache = lerCache<VendaProduto[]>(chave, TTL_VENDAS_MS);
  if (emCache) return emCache.dados;

  // O cancelamento do consumidor não cancela uma consulta compartilhada.
  const voo = executarDeduplicado(chave, () => requisitarVendas(empresaId, periodo, { forcarAtualizacao: opcoes?.forcarAtualizacao }));
  return aguardarConsulta(voo, opcoes?.signal);
}
