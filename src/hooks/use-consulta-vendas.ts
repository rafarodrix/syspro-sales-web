"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { VendaComEmpresa, VendaProduto } from "@/lib/syspro-api";
import { buscarVendasApi } from "@/lib/vendas-client";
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

export function useConsultaVendas(initialVendas: Venda[] = [], initialError?: string, initialVendasAnteriores: Venda[] = [], initialComparacaoDisponivel = true) {
  const [vendas, setVendas] = useState<Venda[]>(initialVendas);
  const [vendasAnteriores, setVendasAnteriores] = useState<Venda[]>(initialVendasAnteriores);
  const [erro, setErro] = useState<string | null>(initialError ?? null);
  const [loading, setLoading] = useState(false);
  const [comparacaoDisponivel, setComparacaoDisponivel] = useState(initialComparacaoDisponivel);
  const [consultadoEm, setConsultadoEm] = useState<Date | null>(() =>
    initialVendas.length > 0 ? new Date() : null,
  );
  const consultaId = useRef(0);
  const abortController = useRef<AbortController | null>(null);

  useEffect(() => () => { consultaId.current++; abortController.current?.abort(); }, []);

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
    try {
      const [dadosAtuais, comparacao] = await Promise.all([
        buscarVendasApi(empresaId, periodo, { forcarAtualizacao, signal: controller.signal }),
        periodoAnterior?.inicial && periodoAnterior?.final
          ? buscarVendasApi(empresaId, periodoAnterior, { forcarAtualizacao, signal: controller.signal }).then(
              (dados) => ({ dados, disponivel: true }),
              () => ({ dados: [] as Venda[], disponivel: false }),
            )
          : Promise.resolve({ dados: [] as Venda[], disponivel: false }),
      ]);

      controller.signal.throwIfAborted();
      if (idAtual !== consultaId.current) throw new DOMException("Consulta substituída.", "AbortError");
      setVendas(dadosAtuais);
      setVendasAnteriores(comparacao.dados);
      setComparacaoDisponivel(comparacao.disponivel);
      setConsultadoEm(new Date());
      salvarPeriodoCookie(periodo);
      return dadosAtuais;
    } catch (causa) {
      if (controller.signal.aborted || idAtual !== consultaId.current) throw new DOMException("Consulta substituída.", "AbortError");
      const mensagem = causa instanceof Error ? causa.message : "Erro ao consultar as vendas.";
      if (idAtual === consultaId.current) setErro(mensagem);
      throw new Error(mensagem, { cause: causa });
    } finally {
      if (idAtual === consultaId.current) { abortController.current = null; setLoading(false); }
    }
  }, []);

  return { vendas, vendasAnteriores, comparacaoDisponivel, consultadoEm, erro, loading, consultar };
}
