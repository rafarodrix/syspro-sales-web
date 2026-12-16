import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/server-auth";
import { temPermissao, rotaInicialPermitida } from "@/lib/role-permissions";
export default async function PedidosRedirect({searchParams}:{searchParams:Promise<{empresa?:string;periodoInicial?:string;periodoFinal?:string}>}) {
  const {userRole,empresas}=await requireAuth();
  const {empresa,periodoInicial,periodoFinal}=await searchParams;
  const destino=temPermissao(userRole,"entregas:visualizar")?"/relatorios/entregas":temPermissao(userRole,"separacao:visualizar")?"/relatorios/separacao":rotaInicialPermitida(userRole);
  const params=new URLSearchParams();
  if(empresa && empresas.some(e=>e.id===empresa)) params.set("empresa",empresa);
  if(periodoInicial&&periodoFinal&&destino.startsWith("/relatorios/")) {params.set("periodoInicial",periodoInicial);params.set("periodoFinal",periodoFinal);}
  redirect(params.size?destino+"?"+params.toString():destino);
}
