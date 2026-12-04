"use client";

import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function ConfirmarExclusao({ aberto, titulo, descricao, onFechar, onConfirmar }: {
  aberto: boolean;
  titulo: string;
  descricao: ReactNode;
  onFechar: () => void;
  onConfirmar: () => Promise<void>;
}) {
  const emCurso = useRef(false);
  const [excluindo, setExcluindo] = useState(false);
  async function confirmar() {
    if (emCurso.current) return;
    emCurso.current = true;
    setExcluindo(true);
    try { await onConfirmar(); }
    finally { emCurso.current = false; setExcluindo(false); }
  }
  return (
    <Dialog open={aberto} onOpenChange={open => { if (!open && !emCurso.current) onFechar(); }}>
      <DialogContent className="sm:max-w-md" onEscapeKeyDown={e => { if (emCurso.current) e.preventDefault(); }} onPointerDownOutside={e => { if (emCurso.current) e.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={excluindo} onClick={onFechar}>Cancelar</Button>
          <Button variant="destructive" disabled={excluindo} onClick={() => void confirmar()}>{excluindo ? "Excluindo..." : "Excluir"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
