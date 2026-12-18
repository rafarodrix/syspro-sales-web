"use client";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ComparativoToggle({ativo,onChange}:{ativo:boolean;onChange:(ativo:boolean)=>void}) {
  return <Button type="button" size="sm" variant={ativo?"secondary":"outline"} className="min-h-11 shrink-0 sm:min-h-9 any-pointer-coarse:min-h-11" aria-pressed={ativo} onClick={()=>onChange(!ativo)}><ArrowLeftRight className="size-4" aria-hidden/>Comparativo</Button>;
}
