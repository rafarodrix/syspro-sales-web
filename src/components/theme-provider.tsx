"use client";
import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { toast } from "sonner";
import { salvarModo } from "@/app/actions/appearance";
import { APARENCIA_PADRAO, validarModo, type Aparencia } from "@/lib/appearance";

const AppearanceContext = React.createContext({ ...APARENCIA_PADRAO, pronta: false, setModo: (_value: string) => {} });
export const useAppearance = () => React.useContext(AppearanceContext);

export function ThemeProvider({ children, inicial, usuarioId, ...props }: React.ComponentProps<typeof NextThemesProvider> & { inicial: Aparencia; usuarioId: string | null }) {
  const [salvando, setSalvando] = React.useState(false);
  const ocupado = React.useRef(false);
  async function alterarModo(value: string) {
    if (ocupado.current) return;
    ocupado.current = true;
    setSalvando(true);
    try {
      if (!await salvarModo(validarModo(value), usuarioId)) throw new Error("Modo não salvo");
    } catch { toast.error("Não foi possível salvar o modo de exibição."); }
    finally { ocupado.current = false; setSalvando(false); }
  }
  return <NextThemesProvider {...props} forcedTheme={inicial.modo} storageKey="syspro:appearance:resolver">
    <AppearanceContext.Provider value={{ ...inicial, pronta: !salvando, setModo: value => { void alterarModo(value); } }}>{children}</AppearanceContext.Provider>
  </NextThemesProvider>;
}
