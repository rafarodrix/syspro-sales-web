"use client";

import { Monitor, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";

export function ThemeToggle({ variant = "switch" }: { variant?: "icon" | "switch" }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  if (variant === "icon") {
    return (
      <Button
        aria-label={isDark ? "Ativar tema claro" : "Ativar tema escuro"}
        onClick={() => setTheme(isDark ? "light" : "dark")}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        {isDark ? <SunIcon /> : <MoonIcon />}
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="icon" aria-label="Aparência">{isDark ? <MoonIcon /> : <SunIcon />}</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light"><SunIcon />Claro</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark"><MoonIcon />Escuro</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system"><Monitor />Sistema</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
