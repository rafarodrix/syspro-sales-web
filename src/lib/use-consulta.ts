"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { TTL_CONSULTA_PADRAO, definirUsuarioDoCache, executarDeduplicado, invalidarCache, lerCache, usuarioDoCacheCorresponde } from "@/lib/cache-consulta";

interface EstadoConsulta<T> {
  chave: string;
  usuario: string | null;
  versao: number;
  dados: T | null;
  erro: string | null;
  consultadoEm: number | null;
}

export interface ResultadoConsulta<T> {
  dados: T | null;
  erro: string | null;
  carregando: boolean;
  atualizando: boolean;
  consultadoEm: number | null;
  atualizar: () => void;
}

export function useConsulta<T>({ chave, buscar, ttlMs = TTL_CONSULTA_PADRAO, habilitado = true, usuarioId }: {
  chave: string;
  buscar: () => Promise<T>;
  ttlMs?: number;
  habilitado?: boolean;
  usuarioId?: string | null;
}): ResultadoConsulta<T> {
  const usuario = usuarioId ?? null;
  const [versao, setVersao] = useState(0);
  const [estado, setEstado] = useState<EstadoConsulta<T> | null>(null);
  const buscarAtual = useEffectEvent(buscar);

  useEffect(() => {
    definirUsuarioDoCache(usuario);
    if (!habilitado) return;
    let ativo = true;
    const entrada = lerCache<T>(chave, ttlMs);
    const consulta = entrada
      ? Promise.resolve({ dados: entrada.dados, em: entrada.em })
      : executarDeduplicado(chave, () => buscarAtual()).then(dados => ({ dados, em: Date.now() }));
    consulta.then(({ dados, em }) => {
      if (ativo && usuarioDoCacheCorresponde(usuario)) {
        setEstado({ chave, usuario, versao, dados, erro: null, consultadoEm: em });
      }
    }).catch((causa: unknown) => {
      if (ativo && usuarioDoCacheCorresponde(usuario)) {
        setEstado(anterior => ({
          chave, usuario, versao,
          dados: anterior?.chave === chave && anterior.usuario === usuario ? anterior.dados : null,
          consultadoEm: anterior?.chave === chave && anterior.usuario === usuario ? anterior.consultadoEm : null,
          erro: causa instanceof Error ? causa.message : "Não foi possível consultar os dados.",
        }));
      }
    });
    return () => { ativo = false; };
  }, [chave, usuario, habilitado, ttlMs, versao]);

  const atualizar = useCallback(() => {
    if (usuarioDoCacheCorresponde(usuario)) invalidarCache(chave);
    setVersao(v => v + 1);
  }, [chave, usuario]);

  const atual = estado?.chave === chave && estado.usuario === usuario ? estado : null;
  const pendente = habilitado && atual?.versao !== versao;
  const dados = atual?.dados ?? null;
  return {
    dados,
    erro: pendente ? null : atual?.erro ?? null,
    carregando: pendente && dados === null,
    atualizando: pendente && dados !== null,
    consultadoEm: atual?.consultadoEm ?? null,
    atualizar,
  };
}
