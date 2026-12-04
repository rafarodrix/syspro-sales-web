"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeToggle({ variant = "switch" }: { variant?: "icon" | "switch" }) {
  const { resolvedTheme, setTheme } = useTheme();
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
    <button
      aria-label={isDark ? "Ativar tema claro" : "Ativar tema escuro"}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border bg-muted/60 px-2 py-1 text-muted-foreground transition-colors hover:bg-muted sm:min-h-9 sm:px-2 focus-visible:outline-2 focus-visible:outline-primary"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      type="button"
    >
      <SunIcon className={`size-3.5 ${!isDark ? "text-foreground" : "opacity-60"}`} />
      <span className="relative flex h-4 w-7 items-center rounded-full bg-primary/20 transition-colors">
        <span
          className={`inline-block size-3 rounded-full bg-primary transition-transform ${
            isDark ? "translate-x-3.5" : "translate-x-0.5"
          }`}
        />
      </span>
      <MoonIcon className={`size-3.5 ${isDark ? "text-foreground" : "opacity-60"}`} />
    </button>
  );
}
