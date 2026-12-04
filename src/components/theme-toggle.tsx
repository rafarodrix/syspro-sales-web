"use client";

import { Palette } from "lucide-react";
import { ThemeMenuItems } from "@/components/theme-menu-items";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent } from "@/components/ui/dropdown-menu";

export function ThemeToggle({ variant = "switch" }: { variant?: "icon" | "switch" }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button type="button" variant={variant === "icon" ? "ghost" : "outline"} size="icon" aria-label="Aparência"><Palette aria-hidden /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 max-w-[calc(100vw-2rem)]">
        <ThemeMenuItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
