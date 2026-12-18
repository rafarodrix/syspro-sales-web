"use client";

import { createContext, useContext } from "react";
import type { ContextoExportacao } from "./exportar-visao";

export const ReportContext = createContext<{
  titulo: string;
  contexto: ContextoExportacao;
  preferenceScope: string;
  /** Entrada com filtro explícito preserva a visão de destino sem gravar outra preferência. */
  visaoPadraoNaEntrada?: boolean;
} | null>(null);
export const useReportContext = () => useContext(ReportContext);
