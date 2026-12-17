import type { ReactNode } from "react";

/**
 * Barra de consulta/filtros oficial (docs/design-system.md › UX06).
 *
 * Faixa única e compacta: filtros à esquerda, ações à direita. Substitui o card
 * de consulta com título, descrição e rodapé. Tudo que altera a consulta entra
 * aqui; filtro de visão entra na barra do próprio relatório.
 */
export function SearchToolbar({
  filtros,
  acoes,
  aviso,
  className,
  rotulo = "Consulta e filtros",
}: {
  filtros: ReactNode;
  acoes?: ReactNode;
  /** Texto curto de estado: período aplicado, período pendente, última atualização. */
  aviso?: ReactNode;
  className?: string;
  rotulo?: string;
}) {
  return (
    <section
      aria-label={rotulo}
      className={
        className ??
        "no-print flex min-w-0 flex-wrap items-center justify-between gap-1.5 border-b border-linha pb-2 sm:gap-2 sm:pb-3"
      }
    >
      <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-1">{filtros}</div>
      {aviso || acoes ? <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-1.5 empty:hidden sm:w-auto sm:justify-end sm:gap-2">
        {aviso ? (
          <span className="text-[length:var(--texto-xs)] text-muted-foreground">{aviso}</span>
        ) : null}
        {acoes}
      </div> : null}
    </section>
  );
}
