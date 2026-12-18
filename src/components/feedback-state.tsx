import type { ReactNode } from "react";
import { AlertCircle, Info, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

type FeedbackVariant = "error" | "empty" | "loading" | "unavailable";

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
export function FeedbackState({ variant, title, description, onRetry, retryLabel = "Tentar novamente", action, compact = true }: FeedbackStateProps) {
  const isError = variant === "error";
  const isUnavailable = variant === "unavailable";
  const isLoading = variant === "loading";
  const Icon = isError ? AlertCircle : isUnavailable ? Info : LoaderCircle;

  return (
    <div
      className={`flex min-w-0 flex-col items-center justify-center gap-2 px-3 text-center sm:px-4 ${compact ? "py-4" : "py-6 sm:py-8"}`}
    >
      {(isError || isUnavailable || isLoading) && <Icon className={`size-5 ${isError ? "text-negativo" : "text-muted-foreground"} ${isLoading ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />}
      <div className="space-y-1" role={isError ? "alert" : "status"} aria-atomic="true">
        <p className={`text-sm font-semibold ${isError ? "text-negativo" : "text-foreground"}`}>{title}</p>
        {description ? <p className="max-w-md [overflow-wrap:anywhere] text-xs text-muted-foreground">{description}</p> : null}
      </div>
      {!isLoading && action}
      {!isLoading && onRetry ? (
        <Button type="button" variant="outline" size="sm" className="min-h-11 gap-1.5 text-xs sm:min-h-9 any-pointer-coarse:min-h-11" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
