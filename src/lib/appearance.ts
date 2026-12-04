export const PALETAS = [
  { id: "blue", label: "Azul institucional" },
  { id: "indigo", label: "Indigo" },
  { id: "emerald", label: "Esmeralda" },
  { id: "graphite", label: "Grafite" },
] as const;
export type Paleta = typeof PALETAS[number]["id"];
export const PALETA_PADRAO: Paleta = "blue";
export function validarPaleta(valor: unknown): Paleta {
  return PALETAS.find(p => p.id === valor)?.id ?? PALETA_PADRAO;
}
export function chavePaleta(usuarioId?: string): string {
  return "syspro:appearance:palette:v1:" + JSON.stringify(usuarioId ? ["account", usuarioId] : ["guest"]);
}

export const MODOS = ["light", "dark", "system"] as const;
export type Modo = typeof MODOS[number];
export type Aparencia = { modo: Modo; paleta: Paleta };
export function validarModo(value: unknown): Modo {
  return MODOS.find(modo => modo === value) ?? "system";
}
export const APARENCIA_PADRAO: Aparencia = { modo: "system", paleta: PALETA_PADRAO };
export const COOKIE_APARENCIA_VISITANTE = "syspro_guest_appearance";
