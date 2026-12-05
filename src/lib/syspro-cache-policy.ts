import { createHash } from "node:crypto";
import { CacheConsultaServidor } from "./cache-consulta-servidor";
import { normalizarDataIso } from "./periodo";

export const POLITICAS_CACHE_SYSPRO = {
  vendas: { ttlMs: 45_000, maxEntradas: 24, maxPeso: 200_000 },
  entregas: { ttlMs: 10_000, maxEntradas: 12, maxPeso: 50_000 },
  estoque: { ttlMs: 20_000, maxEntradas: 12, maxPeso: 100_000 },
  devolucoes: { ttlMs: 20_000, maxEntradas: 12, maxPeso: 50_000 },
  financeiro: { ttlMs: 30_000, maxEntradas: 12, maxPeso: 50_000 },
  producao: { ttlMs: 30_000, maxEntradas: 12, maxPeso: 50_000 },
} as const;
type Dominio = keyof typeof POLITICAS_CACHE_SYSPRO;
type IdentidadeEmpresa = {
  id: string; empresaCodigo: string; cnpj?: string; razaoSocial?: string;
  sysproBaseUrl?: string | null; sysproUseIis?: boolean | null; sysproToken?: string | null;
};
const caches = new Set<{ invalidar(): void }>();
export function criarCacheSyspro<T>(dominio: Dominio, erroInvalidacao: () => Error, peso: (dados: T) => number = dados => Array.isArray(dados) ? dados.length : 0) {
  const cache = new CacheConsultaServidor<T>({
    dominio, ...POLITICAS_CACHE_SYSPRO[dominio], peso, erroInvalidacao,
  });
  caches.add(cache);
  return cache;
}
export function invalidarCachesSyspro() {
  for (const cache of caches) cache.invalidar();
}
/** Identidade de dados já filtrados, nunca de respostas brutas compartilhadas. */
export function chaveConsultaSyspro(empresa: IdentidadeEmpresa, inicial: string, final: string, filtros: readonly (string | boolean | number | null)[] = []) {
  const identidade = createHash("sha256").update(JSON.stringify([
    empresa.id, empresa.empresaCodigo, empresa.cnpj ?? "", empresa.razaoSocial ?? "",
    empresa.sysproBaseUrl?.trim() ?? "", Boolean(empresa.sysproUseIis), empresa.sysproToken?.trim() ?? "",
  ])).digest("hex");
  return JSON.stringify([identidade, normalizarDataIso(inicial), normalizarDataIso(final), filtros]);
}
