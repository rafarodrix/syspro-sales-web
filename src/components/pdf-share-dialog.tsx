"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog,DialogContent,DialogTitle,DialogDescription } from "@/components/ui/dialog";
export function PdfShareDialog({arquivo,onClose}:{arquivo:File|null;onClose:()=>void}){
 const [mensagem,setMensagem]=useState("");
 const [ocupado,setOcupado]=useState(false);
 if(!arquivo)return null;
 const formato = arquivo.name.toLowerCase().endsWith(".xlsx") ? "Excel" : "PDF";
 let suportado=false;
 try {suportado=typeof navigator!=="undefined"&&typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare({files:[arquivo]});}catch{/* navegador não suporta arquivo */}
 function baixar(){if(!arquivo)return;const url=URL.createObjectURL(arquivo);const a=document.createElement("a");a.href=url;a.download=arquivo.name;document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),60_000);}
 async function compartilhar(){if(!arquivo||!suportado||ocupado)return;setOcupado(true);setMensagem("");try{await navigator.share({files:[arquivo],title:"Syspro Reports"});onClose();}catch(e){if(!(e instanceof Error&&e.name==="AbortError"))setMensagem("Não foi possível compartilhar. Você pode baixar o arquivo.");}finally{setOcupado(false);}}
 return <Dialog open onOpenChange={open=>{if(!open&&!ocupado)onClose()}}><DialogContent><DialogTitle>{formato} pronto</DialogTitle><DialogDescription>Documento confidencial. Compartilhe somente com destinatários autorizados.</DialogDescription><p className="break-all text-sm">{arquivo.name}</p>{suportado&&<Button disabled={ocupado} className="min-h-11" onClick={()=>void compartilhar()}>Compartilhar {formato}</Button>}<Button variant="outline" disabled={ocupado} className="min-h-11" onClick={baixar}>Baixar {formato}</Button><p role="status" className="text-xs">{mensagem}</p></DialogContent></Dialog>;
}
