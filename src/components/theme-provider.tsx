"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { authClient } from "@/lib/auth-client";
import { chavePaleta, validarPaleta, PALETA_PADRAO, type Paleta } from "@/lib/appearance";

const PaletteContext = React.createContext<{ paleta: Paleta; pronta: boolean; setPaleta: (value: string) => void }>({
  paleta: PALETA_PADRAO, pronta: false, setPaleta: () => {},
});
export const usePalette = () => React.useContext(PaletteContext);

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  const { data: session, isPending } = authClient.useSession();
  const chave = isPending ? null : chavePaleta(session?.user.id);
  const [preferencia, setPreferencia] = React.useState<{ chave: string; paleta: Paleta } | null>(null);
  const pronta = chave !== null && preferencia?.chave === chave;
  const paleta = pronta && preferencia ? preferencia.paleta : PALETA_PADRAO;
  React.useEffect(() => {
    let ativo = true;
    queueMicrotask(() => {
      if (!ativo || chave === null) return;
      let valor = PALETA_PADRAO;
      try { valor = validarPaleta(localStorage.getItem(chave)); } catch { /* Storage opcional. */ }
      setPreferencia({ chave, paleta: valor });
    });
    return () => { ativo = false; };
  }, [chave]);
  React.useEffect(() => {
    document.documentElement.dataset.palette = paleta;
  }, [paleta]);
  const setPaleta = (value: string) => {
    if (!pronta || chave === null) return;
    const valor = validarPaleta(value);
    setPreferencia({ chave, paleta: valor });
    try { localStorage.setItem(chave, valor); } catch { /* Mantém escolha em memória. */ }
  };
  return <NextThemesProvider {...props}><PaletteContext.Provider value={{ paleta, pronta, setPaleta }}>{children}</PaletteContext.Provider></NextThemesProvider>;
}
