export function chaveConsulta(partes: Record<string, string | number | boolean | null | undefined>): string {
  return Object.entries(partes)
    .filter(([, valor]) => valor !== undefined && valor !== null && valor !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([campo, valor]) => `${encodeURIComponent(campo)}=${encodeURIComponent(String(valor))}`)
    .join("&");
}

