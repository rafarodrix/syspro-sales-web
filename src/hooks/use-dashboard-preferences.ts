"use client";

import { lerPreferenciasDashboard, type PreferenciasDashboard } from "@/lib/dashboard-preferences";
import { DASHBOARD_PRESENTATION_KEY } from "@/lib/presentation-preferences";
import { usePresentationPreference } from "./use-presentation-preference";

export function useDashboardPreferences(usuarioId?: string) {
  const chave = usuarioId ? "syspro:visao360:v2:" + usuarioId : null;
  const legado = usuarioId ? "syspro:visao360:v1:" + usuarioId : null;
  const [salva, salvar, pronta] = usePresentationPreference(usuarioId, DASHBOARD_PRESENTATION_KEY, chave, legado);
  const valor = lerPreferenciasDashboard(salva, null);
  function atualizar(patch: Partial<PreferenciasDashboard>) {
    salvar(JSON.stringify({ ...valor, ...patch }));
  }
  return [valor, atualizar, pronta] as const;
}
