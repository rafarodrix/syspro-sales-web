"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { usePalette } from "@/components/theme-provider";
import { PALETAS } from "@/lib/appearance";
import { DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";

/** Opções de aparência compartilhadas pelo login e pela conta autenticada. */
export function ThemeMenuItems() {
  const { theme, setTheme } = useTheme();
  const { paleta, pronta, setPaleta } = usePalette();
  return (
    <>
    <DropdownMenuLabel>Modo de exibição</DropdownMenuLabel>
    <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
      <DropdownMenuRadioItem value="light"><Sun aria-hidden />Claro</DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="dark"><Moon aria-hidden />Escuro</DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="system"><Monitor aria-hidden />Sistema</DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
    <DropdownMenuSeparator />
    <DropdownMenuLabel>Paleta institucional</DropdownMenuLabel>
    <DropdownMenuRadioGroup value={paleta} onValueChange={setPaleta}>
      {PALETAS.map(item => <DropdownMenuRadioItem key={item.id} value={item.id} disabled={!pronta}>{item.label}</DropdownMenuRadioItem>)}
    </DropdownMenuRadioGroup>
    </>
  );
}
