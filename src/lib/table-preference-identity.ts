/** Preserve as chaves v3/v4 estáveis e resolva aliases apenas no mesmo escopo. */
export function chavesPreferenciaTabela({ usuarioId, preferenceId, legacyPreferenceId, reportScope, unidade = false }: {
  usuarioId?: string;
  preferenceId: string;
  legacyPreferenceId?: string;
  reportScope?: string;
  unidade?: boolean;
}): { preferenceKey: string | null; legacyPreferenceKey: string | null } {
  if (reportScope !== undefined) {
    const chave = (id: string) => `syspro:report-table:v3:${reportScope}:${id}${unidade ? ":unidade" : ""}`;
    return {
      preferenceKey: chave(preferenceId),
      legacyPreferenceKey: legacyPreferenceId && legacyPreferenceId !== preferenceId ? chave(legacyPreferenceId) : null,
    };
  }
  return {
    preferenceKey: usuarioId ? `syspro:report-table:v4:${JSON.stringify([usuarioId, preferenceId])}` : null,
    legacyPreferenceKey: null,
  };
}
