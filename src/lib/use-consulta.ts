"use client";

import { useCallback, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const TTL_CONSULTA_PADRAO = 5 * 60_000;

export interface ResultadoConsulta<T> {
  dados: T | null;
  erro: string | null;
  carregando: boolean;
  atualizando: boolean;
  consultadoEm: number | null;
  atualizar: () => void;
}

/** Cache exclusivamente no QueryClient autenticado do AppShell. */
export function useConsulta<T>({ chave, buscar, ttlMs = TTL_CONSULTA_PADRAO, habilitado = true, usuarioId }: {
  chave: string;
  buscar: (forcarAtualizacao: boolean, signal?: AbortSignal) => Promise<T>;
  ttlMs?: number;
  habilitado?: boolean;
  usuarioId?: string | null;
}): ResultadoConsulta<T> {
  const client = useQueryClient();
  const usuario = usuarioId ?? null;
  const queryKey = ["consulta", usuario, chave] as const;
  const atualizando = useRef(false);
  const consulta = useQuery({
    queryKey,
    queryFn: ({signal}) => buscar(false, signal),
    enabled: habilitado,
    staleTime: ttlMs,
    gcTime: TTL_CONSULTA_PADRAO,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const atualizar = useCallback(() => {
    if (!habilitado || atualizando.current) return;
    atualizando.current = true;
    const key = ["consulta", usuario, chave] as const;
    void (async () => {
      try {
        await client.cancelQueries({queryKey:key,exact:true});
        await client.invalidateQueries({queryKey:key,exact:true,refetchType:"none"});
        await client.fetchQuery({queryKey:key,queryFn:({signal})=>buscar(true,signal),staleTime:ttlMs,gcTime:TTL_CONSULTA_PADRAO,retry:false});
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
