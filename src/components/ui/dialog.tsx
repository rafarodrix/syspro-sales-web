"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root {...props} />
}

function DialogTrigger({ asChild, children, ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger> & { asChild?: boolean }) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} render={asChild ? React.Children.only(children) as React.ReactElement : props.render}>{asChild ? undefined : children}</DialogPrimitive.Trigger>
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal {...props} />
}

function DialogClose({ asChild, children, ...props }: React.ComponentProps<typeof DialogPrimitive.Close> & { asChild?: boolean }) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} render={asChild ? React.Children.only(children) as React.ReactElement : props.render}>{asChild ? undefined : children}</DialogPrimitive.Close>
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Backdrop>) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-ending-style:animate-out data-ending-style:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Popup> & {
  showCloseButton?: boolean
}) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-50 grid max-h-[85dvh] overflow-y-auto overscroll-contain scroll-pb-6 w-full max-w-[calc(100%_-_2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-ending-style:animate-out data-ending-style:fade-out-0 data-ending-style:zoom-out-95",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogClose asChild>
            <Button
              variant="ghost"
              className="absolute top-2 right-2 size-11 sm:size-8 any-pointer-coarse:size-11"
              size="icon-sm"
            >
              <XIcon
              />
              <span className="sr-only">Fechar</span>
            </Button>
          </DialogClose>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex min-w-0 flex-col gap-2 pr-10 sm:pr-7 any-pointer-coarse:pr-10", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogClose asChild>
          <Button variant="outline">Fechar</Button>
        </DialogClose>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading break-words text-base leading-snug font-medium",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "break-words text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

/**
 * Apresentação única para consultar detalhes de registros.
 * Centro no desktop; folha inferior adaptativa no celular (Core).
 * Usa a mesma infraestrutura modal/portal de DialogContent.
 */
function DetailDialog({
  aberto, onOpenChange, titulo, meta, children, largura = "ampla",
}: {
  aberto: boolean;
  onOpenChange: (aberto: boolean) => void;
  titulo: React.ReactNode;
  meta?: React.ReactNode;
  children: React.ReactNode;
  largura?: "compacta" | "ampla";
}) {
  const focoAnterior = React.useRef<HTMLElement | null>(null);
  const tituloRef = React.useRef<HTMLHeadingElement>(null);
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent
        data-detail-dialog=""
        initialFocus={() => {
          const ativo = document.activeElement;
          focoAnterior.current = ativo instanceof HTMLElement ? ativo : null;
          return tituloRef.current ?? true;
        }}
        finalFocus={() => {
          const alvo = focoAnterior.current;
          return alvo?.isConnected && !alvo.matches(":disabled") ? alvo : true;
        }}
        className={cn(
          "flex min-h-0 min-w-0 flex-col gap-0 overflow-hidden bg-card p-0 text-card-foreground motion-reduce:animate-none",
          "max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:max-h-[calc(100dvh_-_env(safe-area-inset-top)_-_0.5rem)] max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)] max-sm:pl-[env(safe-area-inset-left)] max-sm:pr-[env(safe-area-inset-right)]",
          "sm:w-[calc(100%_-_2rem)]",
          largura === "compacta" ? "sm:max-w-xl" : "sm:max-w-4xl",
        )}
      >
        <DialogHeader className="shrink-0 gap-1 border-b border-border px-4 py-3 pr-14 sm:px-5 sm:pr-12 any-pointer-coarse:pr-14">
          <DialogTitle ref={tituloRef} tabIndex={-1} className="break-words outline-none">{titulo}</DialogTitle>
          {meta ? <DialogDescription className="text-xs">{meta}</DialogDescription> : null}
        </DialogHeader>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain scroll-pb-6 [scrollbar-gutter:stable]">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  )
}


export {
  DetailDialog,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
