import { ArrowLeftRight, FileText, LayoutList, type LucideIcon } from "lucide-react";
import { useClientReady } from "@/hooks/use-client-ready";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ReportViewOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

interface ReportViewSelectorProps<T extends string> {
  view: T;
  onViewChange: (view: T) => void;
  options: readonly ReportViewOption<T>[];
  ariaLabel?: string;
  pronto?: boolean;
}

/** Padrão único para alternar perspectivas válidas de um relatório. */
export function ReportViewSelector<T extends string>({
  view,
  onViewChange,
  options,
  ariaLabel = "Visão do relatório",
  pronto = true,
}: ReportViewSelectorProps<T>) {
  const hidratado = useClientReady();
  const indisponivel = !hidratado || !pronto;
  return (
    <section className="flex w-full min-w-0 max-w-full flex-wrap items-center sm:w-auto">
      {options.length > 3 && <select disabled={indisponivel} aria-label={ariaLabel} value={view} onChange={event => { const option = options.find(item => item.value === event.target.value); if (option && option.value !== view) onViewChange(option.value); }} className="min-h-11 w-full min-w-0 rounded-md border bg-background px-3 text-base lg:hidden">{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>}
      <div
        className={cn("w-full flex-wrap items-center gap-0.5 rounded-lg bg-muted/50 p-0.5 sm:w-auto", options.length > 3 ? "hidden lg:flex" : "flex")}
        role="group"
        aria-label={ariaLabel}
      >
        {options.map(({ value, label, icon: Icon }) => {
          const active = view === value;
          return (
            <Button
              key={value}
              disabled={indisponivel}
              type="button"
              aria-pressed={active}
              variant={active ? "secondary" : "ghost"}
              className={cn(
                "min-h-11 min-w-11 max-w-full flex-1 whitespace-normal gap-1.5 text-xs lg:min-h-8 any-pointer-coarse:min-h-11 sm:flex-none",
                active
                  ? "bg-background font-semibold text-foreground shadow-2xs"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
              )}
              onClick={() => { if (!active) onViewChange(value); }}
            >
              {Icon && <Icon className="size-3.5 shrink-0" aria-hidden />}
              {label}
            </Button>
          );
        })}
      </div>
    </section>
  );
}

export type ReportDetailMode = "sintetico" | "analitico" | "comparativo";

/** Comparação é uma perspectiva transitória, não um filtro nem um segundo modo ativo. */
export function ReportDetailSelector({ view, onViewChange, ariaLabel, pronto }: {
  view: ReportDetailMode;
  onViewChange: (mode: ReportDetailMode) => void;
  ariaLabel: string;
  pronto?: boolean;
}) {
  return <ReportViewSelector<ReportDetailMode> view={view} pronto={pronto} onViewChange={onViewChange} ariaLabel={ariaLabel} options={[
    { value: "sintetico", label: "Sintético", icon: LayoutList },
    { value: "analitico", label: "Analítico", icon: FileText },
    { value: "comparativo", label: "Comparativo", icon: ArrowLeftRight },
  ]}/>;
}
