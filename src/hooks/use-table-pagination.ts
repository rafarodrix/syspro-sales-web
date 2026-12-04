"use client";

import { useCallback, useMemo, useState } from "react";
import { calcularPaginacao, paginarRegistros, TAMANHO_PAGINA_PADRAO } from "@/lib/pagination";

export function useTablePagination<T>(itens: T[], quantidadeInicial = TAMANHO_PAGINA_PADRAO) {
  const [pagina, setPagina] = useState(1);
  const [itensPorPagina, setItensPorPaginaState] = useState(() => calcularPaginacao(0, 1, quantidadeInicial).tamanho);
  const recorte = useMemo(() => paginarRegistros(itens, pagina, itensPorPagina), [itens, pagina, itensPorPagina]);
  const paginaAtual = recorte.pagina;
  const itensPaginados = recorte.registros;

  const setItensPorPagina = useCallback((quantidade: number) => {
    setItensPorPaginaState(calcularPaginacao(0, 1, quantidade).tamanho);
    setPagina(1);
  }, []);
  const reiniciar = useCallback(() => setPagina(1), []);

  return {
    itensPaginados,
    paginaAtual,
    itensPorPagina,
    setPagina,
    setItensPorPagina,
    reiniciar,
  };
}
