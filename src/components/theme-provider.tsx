"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { toast } from "sonner";
import { salvarAparencia } from "@/app/actions/appearance";
import { APARENCIA_PADRAO, validarModo, validarPaleta, type Aparencia } from "@/lib/appearance";

const PaletteContext = React.createContext({ ...APARENCIA_PADRAO, pronta: false, setPaleta: (_value: string) => {}, setModo: (_value: string) => {}, restaurar: () => {} });
export const usePalette = () => React.useContext(PaletteContext);

export function ThemeProvider({ children, inicial, usuarioId, ...props }: React.ComponentProps<typeof NextThemesProvider> & { inicial: Aparencia; usuarioId: string | null }) {
  const [confirmada, setConfirmada] = React.useState(inicial);
  const [salvando, setSalvando] = React.useState(false);
  const ocupado = React.useRef(false);
  async function alterar(valor: Aparencia) {
    if (ocupado.current) return;
    ocupado.current = true;
    setSalvando(true);
    try {
      if (!await salvarAparencia(valor, usuarioId)) throw new Error("Aparência não salva");
      setConfirmada(valor);
      document.documentElement.dataset.palette = valor.paleta;
    } catch { toast.error("Não foi possível salvar a aparência. Tente novamente."); }
    finally { ocupado.current = false; setSalvando(false); }
  }
  React.useEffect(() => { document.documentElement.dataset.palette = confirmada.paleta; }, [confirmada.paleta]);
  return <NextThemesProvider {...props} forcedTheme={confirmada.modo} storageKey="syspro:appearance:resolver">
    <PaletteContext.Provider value={{ ...confirmada, pronta: !salvando, setPaleta: value => { void alterar({ ...confirmada, paleta: validarPaleta(value) }); }, setModo: value => { void alterar({ ...confirmada, modo: validarModo(value) }); }, restaurar: () => { void alterar(APARENCIA_PADRAO); } }}>{children}</PaletteContext.Provider>
  </NextThemesProvider>;
}
