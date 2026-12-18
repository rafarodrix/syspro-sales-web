import { createHash } from "node:crypto";

type EmpresaAutorizada = {
  id:string; updatedAt:Date; grupo?:{id:string;updatedAt:Date}|null;
};
/** Identidade opaca de autorização: não inclui rota, empresa selecionada nem token. */
export function escopoConsultasAutorizadas(sessionId:string,usuarioId:string,role:string,empresas:readonly EmpresaAutorizada[]) {
  return createHash("sha256").update(JSON.stringify([
    sessionId,usuarioId,role,
    empresas.map(e=>[e.id,e.updatedAt.toISOString(),e.grupo?.id,e.grupo?.updatedAt.toISOString()]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))),
  ])).digest("hex");
}
