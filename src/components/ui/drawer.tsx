"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Painel lateral de detalhe (drawer).
 *
 * Substitui a expansão da linha em tabelas densas: o contexto continua
 * visível à esquerda e o detalhe abre por cima, sem deslocar as linhas.
 */
function Drawer({
  aberto,
  onOpenChange,
  titulo,
  meta,
  acoes,
  children,
  largura = "420px",
  retornoFoco,
}: {
  aberto: boolean;
  onOpenChange: (aberto: boolean) => void;
  titulo: React.ReactNode;
  meta?: React.ReactNode;
  acoes?: React.ReactNode;
  children: React.ReactNode;
  largura?: string;
  retornoFoco?: React.RefObject<HTMLElement | null>;
}) {
  const focoAnterior = React.useRef<HTMLElement | null>(null);
  return (
    <DialogPrimitive.Root open={aberto} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/30 data-open:animate-in data-ending-style:animate-out data-open:fade-in-0 data-ending-style:fade-out-0 duration-150" />
        <DialogPrimitive.Popup
          initialFocus={() => {
            const ativo = document.activeElement;
            focoAnterior.current = ativo instanceof HTMLElement ? ativo : null;
            return true;
          }}
          finalFocus={() => {
            const alvo = retornoFoco?.current ?? focoAnterior.current;
            return alvo?.isConnected && !alvo.matches(":disabled") ? alvo : true;
          }}
          aria-describedby={undefined}
          style={{ "--drawer-width": largura } as React.CSSProperties}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[calc(100dvh-env(safe-area-inset-top)-0.5rem)] min-w-0 w-full flex-col rounded-t-2xl bg-card pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] shadow-xl outline-none sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[var(--drawer-width)] sm:max-w-full sm:rounded-none sm:border-l sm:border-border sm:pb-[env(safe-area-inset-bottom)] sm:pt-[env(safe-area-inset-top)]",
            "data-open:animate-in data-ending-style:animate-out data-open:slide-in-from-bottom data-ending-style:slide-out-to-bottom sm:data-open:slide-in-from-right sm:data-ending-style:slide-out-to-right duration-150 ease-out motion-reduce:animate-none"
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-2 border-b border-border px-4 py-2.5">
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="titulo-secao [overflow-wrap:anywhere] text-foreground">
                {titulo}
              </DialogPrimitive.Title>
              {meta ? (
                <div className="mt-0.5 break-words text-xs leading-normal text-muted-foreground">{meta}</div>
              ) : null}
            </div>
            <div className="flex max-w-[50%] shrink-0 flex-wrap items-center justify-end gap-1">
              {acoes}
              <DialogPrimitive.Close
                className="inline-flex size-11 lg:size-8 any-pointer-coarse:size-11 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
                aria-label="Fechar" title="Fechar"
              >
                <X className="size-4" />
              </DialogPrimitive.Close>
            </div>
          </div>
          <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain scroll-pb-6 [scrollbar-gutter:stable]">{children}</div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export { Drawer };
