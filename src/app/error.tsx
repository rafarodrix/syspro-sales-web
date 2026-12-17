"use client";

import { useEffect } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorBoundary({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[app-error]", error);
  }, [error]);

  return (
    <main className="flex min-h-[50dvh] items-center justify-center p-4">
      <section className="flex max-w-lg flex-col items-center gap-3 rounded-xl bg-destructive/5 p-4 sm:p-8 text-center" role="alert">
        <AlertCircle className="size-8 text-destructive" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <h1 className="text-base font-semibold sm:text-xl">Não foi possível abrir esta tela</h1>
          <p className="text-sm text-muted-foreground">
            Tente novamente. Se o problema continuar, informe o código {error.digest ?? "do horário da ocorrência"} ao suporte.
          </p>
        </div>
        <Button type="button" className="min-h-11" onClick={retry}>
          <RefreshCw data-icon="inline-start" />
          Tentar novamente
        </Button>
      </section>
    </main>
  );
}
