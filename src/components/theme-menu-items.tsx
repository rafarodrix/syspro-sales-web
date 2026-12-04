"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";

/** Opções de aparência compartilhadas pelo login e pela conta autenticada. */
export function ThemeMenuItems() {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
      <DropdownMenuRadioItem value="light"><Sun aria-hidden />Claro</DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="dark"><Moon aria-hidden />Escuro</DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="system"><Monitor aria-hidden />Sistema</DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
  );
}
