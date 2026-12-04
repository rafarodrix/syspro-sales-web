import type { ReactNode } from "react";
import { AlertCircle, Inbox, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type FeedbackVariant = "error" | "empty" | "loading";

interface FeedbackStateProps {
  variant: FeedbackVariant;
  title: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  action?: ReactNode;
  compact?: boolean;
}

/** Estado padronizado para resultados vazios e falhas recuperáveis das consultas. */
export function FeedbackState({ variant, title, description, onRetry, retryLabel = "Tentar novamente", action, compact = false }: FeedbackStateProps) {
  const isError = variant === "error";
  const isLoading = variant === "loading";
  const Icon = isError ? AlertCircle : isLoading ? LoaderCircle : Inbox;

  return (
    <div
      className={`flex min-w-0 flex-col items-center justify-center gap-2 px-4 text-center ${compact ? "py-5" : "py-8 sm:py-10"}`}
      aria-busy={isLoading}
    >
      <Icon className={`size-5 ${isError ? "text-negativo" : "text-muted-foreground"} ${isLoading ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
      <div className="space-y-1" role={isError ? "alert" : "status"}>
        <p className={`text-sm font-semibold ${isError ? "text-negativo" : "text-foreground"}`}>{title}</p>
        {description ? <p className="max-w-md break-words text-[length:var(--texto-base)] text-muted-foreground">{description}</p> : null}
      </div>
      {!isLoading && action}
      {!isLoading && onRetry ? (
        <Button type="button" variant="outline" size="sm" className="min-h-11 gap-1.5 sm:min-h-9" onClick={onRetry}>
          <RefreshCw className="size-3.5" aria-hidden="true" />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
