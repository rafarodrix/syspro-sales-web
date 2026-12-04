import type { ReactNode } from "react";

/**
 * Cabeçalho oficial de página (docs/design-system.md › UX03/UX04).
 *
 * Uma linha: título + contexto (empresa, período, atualização) à esquerda,
 * ações à direita. Substitui o antigo card de consulta com título, descrição
 * longa e rodapé — eram ~190 px antes do primeiro dado.
 */
export function PageHeader({
  titulo,
  meta,
  acoes,
  children,
}: {
  titulo: string;
  /** Contexto curto: empresa · período · atualização. */
  meta?: ReactNode;
  acoes?: ReactNode;
  /** Conteúdo extra na mesma faixa (ex.: seletor de visão). */
  children?: ReactNode;
}) {
  return (
    <header className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1 basis-48">
        <h1 className="titulo-pagina break-words text-foreground">{titulo}</h1>
        {meta ? (
          <p className="mt-1 break-words text-[length:var(--texto-xs)] leading-snug text-muted-foreground">{meta}</p>
        ) : null}
      </div>
      {children || acoes ? (
        <div className="no-print flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          {children}
          {acoes}
        </div>
      ) : null}
    </header>
  );
}
