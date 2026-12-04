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

export const MODOS = ["light", "dark", "system"] as const;
export type Modo = typeof MODOS[number];
export type Aparencia = { modo: Modo; paleta: Paleta };
export function validarModo(value: unknown): Modo {
  return MODOS.find(modo => modo === value) ?? "system";
}
export const APARENCIA_PADRAO: Aparencia = { modo: "system", paleta: PALETA_PADRAO };
export const COOKIE_MODO_VISITANTE = "syspro_guest_mode";
export const SYSTEM_SETTINGS_ID = "global";
