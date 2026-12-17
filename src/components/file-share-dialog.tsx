"use client";
import { baixarArquivo } from "@/lib/download-file";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog,DialogContent,DialogTitle,DialogDescription } from "@/components/ui/dialog";
export function FileShareDialog({arquivo,onClose}:{arquivo:File|null;onClose:()=>void}){
 const [mensagem,setMensagem]=useState("");
 const [ocupado,setOcupado]=useState(false);
 const compartilhando=useRef(false);
 if(!arquivo)return null;
 const extensao = arquivo.name.split(".").at(-1)?.toLowerCase();
 const formato = extensao === "xlsx" ? "Excel" : extensao === "csv" ? "CSV" : "PDF";
 let suportado=false;
 try {suportado=typeof navigator!=="undefined"&&typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare({files:[arquivo]});}catch{/* navegador não suporta arquivo */}
 function baixar(){if(arquivo) baixarArquivo(arquivo);}
 async function compartilhar(){if(!arquivo||!suportado||compartilhando.current)return;compartilhando.current=true;setOcupado(true);setMensagem("");try{await navigator.share({files:[arquivo],title:"Syspro Reports"});onClose();}catch(e){if(!(e instanceof Error&&e.name==="AbortError"))setMensagem("Não foi possível compartilhar. Você pode baixar o arquivo.");}finally{compartilhando.current=false;setOcupado(false);}}
 return <Dialog open onOpenChange={open=>{if(!open&&!ocupado)onClose()}}><DialogContent><DialogTitle>{formato} pronto</DialogTitle><DialogDescription>Documento confidencial. Compartilhe somente com destinatários autorizados.</DialogDescription><p className="break-all text-sm">{arquivo.name}</p>{suportado&&<Button disabled={ocupado} className="min-h-11" onClick={()=>void compartilhar()}>Compartilhar {formato}</Button>}<Button variant="outline" disabled={ocupado} className="min-h-11" onClick={baixar}>Baixar {formato}</Button><p role="status" className="text-xs">{mensagem}</p></DialogContent></Dialog>;
}
