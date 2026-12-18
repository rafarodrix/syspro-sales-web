"use client";
import { Monitor, Moon, Sun } from "lucide-react";
import { useAppearance } from "@/components/theme-provider";
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";

export function ThemeMenuItems() {
  const { modo, setModo, pronta } = useAppearance();
  return (
    <DropdownMenuRadioGroup value={modo} onValueChange={setModo}>
      <DropdownMenuRadioItem className="any-pointer-coarse:min-h-11" closeOnClick disabled={!pronta} value="light"><Sun aria-hidden />Claro</DropdownMenuRadioItem>
      <DropdownMenuRadioItem className="any-pointer-coarse:min-h-11" closeOnClick disabled={!pronta} value="dark"><Moon aria-hidden />Escuro</DropdownMenuRadioItem>
      <DropdownMenuRadioItem className="any-pointer-coarse:min-h-11" closeOnClick disabled={!pronta} value="system"><Monitor aria-hidden />Sistema</DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
  );
}
