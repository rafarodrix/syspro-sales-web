"use client";
import Image from "next/image";
import { useSyncExternalStore } from "react";
import { useAppearance } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

function subscribe(callback:()=>void) {
  const media=window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change",callback);
  return ()=>media.removeEventListener("change",callback);
}
function snapshot(){return window.matchMedia("(prefers-color-scheme: dark)").matches;}
function serverSnapshot(){return false;}

export function InstitutionalLogo({className,eager=false}:{className?:string;eager?:boolean}) {
  const {modo}=useAppearance();
  const sistemaEscuro=useSyncExternalStore(subscribe,snapshot,serverSnapshot);
  const escuro=modo==="dark"||(modo==="system"&&sistemaEscuro);
  return <Image src={escuro?"/logo-clara.png":"/logo-escura.png"} alt="Trilink Software" width={256} height={escuro?73:72} loading={eager?"eager":"lazy"} className={cn("block w-auto max-w-full shrink-0 object-contain",className)} />;
}
