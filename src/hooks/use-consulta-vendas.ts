"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import type { VendaComEmpresa, VendaProduto } from "@/lib/syspro-api";
import { buscarVendasApi } from "@/lib/vendas-client";
import { reportQueryKeys } from "@/lib/query-key";
import { salvarPeriodoCookie, type Periodo } from "@/components/date-range-filter";
import { erroPeriodo } from "@/lib/periodo";

type Venda = VendaProduto | VendaComEmpresa;

interface ConsultaParams {
  empresaId: string;
  periodo: Periodo;
  forcarAtualizacao?: boolean;
  /** Quando informado, busca também o período anterior equivalente (comparativos). */
  periodoAnterior?: Periodo | null;
}

export function useConsultaVendas(initialVendas: Venda[] = [], initialError?: string, initialVendasAnteriores: Venda[] = [], initialComparacaoDisponivel = true, comparacaoInicial?: { empresaId: string; periodo: Periodo }) {
  const queryClient = useQueryClient();
  const [vendas, setVendas] = useState<Venda[]>(initialVendas);
  const [vendasAnteriores, setVendasAnteriores] = useState<Venda[]>(initialVendasAnteriores);
  const [erro, setErro] = useState<string | null>(initialError ?? null);
  const [loading, setLoading] = useState(false);
  const [comparando, setComparando] = useState(Boolean(comparacaoInicial));
  const [comparacaoDisponivel, setComparacaoDisponivel] = useState(initialComparacaoDisponivel);
  const [consultadoEm, setConsultadoEm] = useState<Date | null>(() =>
    initialVendas.length > 0 ? new Date() : null,
  );
  const consultaId = useRef(0);
  const abortController = useRef<AbortController | null>(null);

  useEffect(() => () => { consultaId.current++; abortController.current?.abort(); }, []);

  const empresaComparacaoInicial = comparacaoInicial?.empresaId;
  const inicioComparacaoInicial = comparacaoInicial?.periodo.inicial;
  const fimComparacaoInicial = comparacaoInicial?.periodo.final;
  useEffect(() => {
    if (!empresaComparacaoInicial || !inicioComparacaoInicial || !fimComparacaoInicial) return;
    const id = ++consultaId.current;
    const controller = new AbortController();
    abortController.current = controller;
    const vigente = () => id === consultaId.current && !controller.signal.aborted;
    void buscarVendasApi(empresaComparacaoInicial, { inicial: inicioComparacaoInicial, final: fimComparacaoInicial }, { signal: controller.signal, queryClient })
      .then(dados => {
        if (!vigente()) return;
        setVendasAnteriores(dados);
        setComparacaoDisponivel(true);
      })
      .catch(() => { if (vigente()) setComparacaoDisponivel(false); })
      .finally(() => { if (vigente()) { setComparando(false); abortController.current = null; } });
    return () => controller.abort();
  }, [empresaComparacaoInicial, inicioComparacaoInicial, fimComparacaoInicial, queryClient]);

  const consultar = useCallback(async ({
    empresaId,
    periodo,
    forcarAtualizacao = false,
    periodoAnterior = null,
  }: ConsultaParams) => {
    const erroDatas = erroPeriodo(periodo);
    if (!empresaId || erroDatas) {
      throw new Error(erroDatas ?? "Empresa é obrigatória para a consulta.");
    }

    const idAtual = ++consultaId.current;
    abortController.current?.abort();
    const controller = new AbortController();
    abortController.current = controller;
    setLoading(true);
    setErro(null);
    setComparacaoDisponivel(false);
    setVendasAnteriores([]);
    setComparando(Boolean(periodoAnterior));
    let atualConcluido = false;
    const vigente = () => !controller.signal.aborted && idAtual === consultaId.current;
    try {
      const dadosAtuais = await buscarVendasApi(empresaId, periodo, { forcarAtualizacao, signal: controller.signal, queryClient });
      controller.signal.throwIfAborted();
      if (idAtual !== consultaId.current) throw new DOMException("Consulta substituída.", "AbortError");
      setVendas(dadosAtuais);

      const consultado = queryClient.getQueryState(reportQueryKeys.vendas(empresaId,periodo))?.dataUpdatedAt;
      setConsultadoEm(consultado?new Date(consultado):null);
      salvarPeriodoCookie(periodo);
      atualConcluido = true;
      if (periodoAnterior) {
        void buscarVendasApi(empresaId, periodoAnterior, { forcarAtualizacao, signal: controller.signal, queryClient })
          .then(dados => {
            if (!vigente()) return;
            setVendasAnteriores(dados);
            setComparacaoDisponivel(true);
          })
          .catch(() => { if (vigente()) setComparacaoDisponivel(false); })
          .finally(() => {
            if (vigente()) { setComparando(false); abortController.current = null; }
          });
      }
      return dadosAtuais;
    } catch (causa) {
      if (controller.signal.aborted || idAtual !== consultaId.current) throw new DOMException("Consulta substituída.", "AbortError");
      const mensagem = causa instanceof Error ? causa.message : "Erro ao consultar as vendas.";
      if (idAtual === consultaId.current) setErro(mensagem);
      throw new Error(mensagem, { cause: causa });
    } finally {
      if (vigente()) {
        setLoading(false);
        if (!atualConcluido || !periodoAnterior) { setComparando(false); abortController.current = null; }
      }
    }
  }, [queryClient]);

  return { vendas, vendasAnteriores, comparacaoDisponivel, comparando, consultadoEm, erro, loading, consultar };
}
