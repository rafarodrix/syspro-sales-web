"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { usePalette } from "@/components/theme-provider";
import { PALETAS } from "@/lib/appearance";
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";

/** Opções de aparência compartilhadas pelo login e pela conta autenticada. */
export function ThemeMenuItems() {
  const { modo, setModo, paleta, pronta, setPaleta, restaurar } = usePalette();
  return (
    <>
    <DropdownMenuLabel>Modo de exibição</DropdownMenuLabel>
    <DropdownMenuRadioGroup value={modo} onValueChange={setModo}>
      <DropdownMenuRadioItem disabled={!pronta} value="light"><Sun aria-hidden />Claro</DropdownMenuRadioItem>
      <DropdownMenuRadioItem disabled={!pronta} value="dark"><Moon aria-hidden />Escuro</DropdownMenuRadioItem>
      <DropdownMenuRadioItem disabled={!pronta} value="system"><Monitor aria-hidden />Sistema</DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
    <DropdownMenuSeparator />
    <DropdownMenuLabel>Paleta institucional</DropdownMenuLabel>
    <DropdownMenuRadioGroup value={paleta} onValueChange={setPaleta}>
      {PALETAS.map(item => <DropdownMenuRadioItem key={item.id} value={item.id} disabled={!pronta}>{item.label}</DropdownMenuRadioItem>)}
    </DropdownMenuRadioGroup>
    <DropdownMenuSeparator />
    <DropdownMenuItem disabled={!pronta} onSelect={restaurar}>Restaurar aparência padrão</DropdownMenuItem>
    </>
  );
}
