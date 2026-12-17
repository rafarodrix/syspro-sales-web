"use client";

import { useCallback, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { reportQueryKeys, reportQueryPolicy, REPORT_QUERY_TTL_MS } from "@/lib/query-key";

export interface ResultadoConsulta<T> {
  dados: T | null;
  erro: string | null;
  carregando: boolean;
  atualizando: boolean;
  consultadoEm: number | null;
  atualizar: () => void;
}

/** Cache exclusivamente no QueryClient autenticado do AppShell. */
export function useConsulta<T>({ chave, buscar, ttlMs = REPORT_QUERY_TTL_MS, habilitado = true, usuarioId }: {
  chave: string;
  buscar: (forcarAtualizacao: boolean, signal?: AbortSignal) => Promise<T>;
  ttlMs?: number;
  habilitado?: boolean;
  usuarioId?: string | null;
}): ResultadoConsulta<T> {
  const client = useQueryClient();
  const usuario = usuarioId ?? null;
  const queryKey = reportQueryKeys.consulta(usuario, chave);
  const atualizando = useRef(false);
  const consulta = useQuery({
    queryKey,
    queryFn: ({signal}) => buscar(false, signal),
    enabled: habilitado,
    ...reportQueryPolicy(ttlMs),
    refetchOnWindowFocus: false,
  });
  const atualizar = useCallback(() => {
    if (!habilitado || atualizando.current) return;
    atualizando.current = true;
    const key = reportQueryKeys.consulta(usuario, chave);
    void (async () => {
      try {
        await client.cancelQueries({queryKey:key,exact:true});
        await client.invalidateQueries({queryKey:key,exact:true,refetchType:"none"});
        await client.fetchQuery({queryKey:key,queryFn:({signal})=>buscar(true,signal),...reportQueryPolicy(ttlMs)});
      } catch { /* erro publicado pelo QueryClient */ }
      finally { atualizando.current = false; }
    })();
  }, [client,usuario,chave,buscar,habilitado,ttlMs]);
  return {
    dados: consulta.data ?? null,
    erro: consulta.isError ? (consulta.error instanceof Error ? consulta.error.message : "Não foi possível consultar os dados.") : null,
    carregando: habilitado && consulta.isPending,
    atualizando: habilitado && consulta.isFetching && !consulta.isPending,
    consultadoEm: consulta.dataUpdatedAt || null,
    atualizar,
  };
}
