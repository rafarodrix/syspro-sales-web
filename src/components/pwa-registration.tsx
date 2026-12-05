"use client";
import { useEffect } from "react";
export function PwaRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !window.isSecureContext || !("serviceWorker" in navigator)) return;
    let ativo = true;
    void navigator.serviceWorker.register("/sw.js", {scope:"/",updateViaCache:"none"}).then(registration=>{
      if(ativo) void registration.update().catch(()=>{});
    }).catch(()=>{});
    return ()=>{ativo=false;};
  },[]);
  return null;
}
