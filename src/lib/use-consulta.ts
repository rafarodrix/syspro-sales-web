"use client";

import { useCallback, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { invalidarConsulta } from "@/lib/consulta-compartilhada";
import { reportQueryKeys, reportQueryPolicy, REPORT_QUERY_TTL_MS } from "@/lib/query-key";

export interface ResultadoConsulta<T> {
  dados: T | null;
  erro: string | null;
  carregando: boolean;
  atualizando: boolean;
  consultadoEm: number | null;
  atualizar: () => void;
}

/** Cache exclusivamente no QueryClient autenticado da sessão no layout raiz. */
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
  const identidade = JSON.stringify(queryKey);
  const ativo = useRef<{ identidade: string; token: symbol; controller: AbortController } | null>(null);
  const atualizando = useRef<symbol | null>(null);
  useEffect(() => {
    const contexto = { identidade, token: Symbol(), controller: new AbortController() };
    ativo.current = contexto;
    return () => {
      contexto.controller.abort();
      if (ativo.current === contexto) ativo.current = null;
      if (atualizando.current === contexto.token) atualizando.current = null;
    };
  }, [client, identidade, habilitado]);
  const consulta = useQuery({
    queryKey,
    queryFn: ({signal}) => buscar(false, signal),
    enabled: habilitado,
    ...reportQueryPolicy(ttlMs),
    refetchOnWindowFocus: false,
  });
  const atualizar = useCallback(() => {
    const contexto = ativo.current;
    if (!habilitado || !contexto || contexto.identidade !== identidade || atualizando.current === contexto.token) return;
    atualizando.current = contexto.token;
    const vigente = () => ativo.current === contexto;
    const key = reportQueryKeys.consulta(usuario, chave);
    void (async () => {
      try {
        await invalidarConsulta(client, key, contexto.controller.signal);
        if (!vigente()) return;
        await client.fetchQuery({queryKey:key,queryFn:({signal})=>buscar(true,signal),...reportQueryPolicy(ttlMs)});
      } catch { /* erro publicado pelo QueryClient */ }
      finally { if (atualizando.current === contexto.token) atualizando.current = null; }
    })();
  }, [client,usuario,chave,buscar,habilitado,ttlMs,identidade]);
  return {
    dados: consulta.data ?? null,
    erro: consulta.isError ? (consulta.error instanceof Error ? consulta.error.message : "Não foi possível consultar os dados.") : null,
    carregando: habilitado && consulta.isPending,
    atualizando: habilitado && consulta.isFetching && !consulta.isPending,
    consultadoEm: consulta.dataUpdatedAt || null,
    atualizar,
  };
}
