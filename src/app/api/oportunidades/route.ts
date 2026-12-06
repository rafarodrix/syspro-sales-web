import { NextResponse } from "next/server";
import { z } from "zod";
import { aplicarLimite, autenticarApi, buscarEmpresaAutorizada, respostaErro, validarJson } from "@/lib/api-route";
import { prisma } from "@/lib/database";
import { ESTADOS_OPORTUNIDADE, permissaoOportunidade } from "@/lib/oportunidades-acompanhamento";
import { temPermissao } from "@/lib/role-permissions";
import { erroPeriodo } from "@/lib/periodo";

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const base = z.object({empresaId:z.string().min(1).max(128), inicial:data, final:data, anteriorInicial:data.optional(), anteriorFinal:data.optional()});
const schema = z.discriminatedUnion("operacao",[
  base.extend({operacao:z.literal("listar")}),
  base.extend({operacao:z.literal("registrar"),sinal:z.string().max(80),estado:z.enum(ESTADOS_OPORTUNIDADE),observacao:z.string().trim().max(1000).default(""),versao:z.number().int().min(0).max(2147483646)}),
]);
const selecionar = {sinal:true,estado:true,observacao:true,versao:true,updatedAt:true} as const;
export async function POST(request:Request) {
  const auth = await autenticarApi("dashboard:visualizar","Sem acesso à central.");
  if(!auth.ok)return auth.response;
  const session=auth.value;
  const limite=aplicarLimite("oportunidades:"+session.user.id,60,60000,"Limite de consultas excedido.");
  if(limite)return limite;
  const parsed=await validarJson(request,schema,"Dados inválidos.");
  if(!parsed.ok)return parsed.response;
  const p=parsed.value;
  if(erroPeriodo({inicial:p.inicial,final:p.final}) || Boolean(p.anteriorInicial)!==Boolean(p.anteriorFinal) || (p.anteriorInicial && p.anteriorFinal && erroPeriodo({inicial:p.anteriorInicial,final:p.anteriorFinal})))return respostaErro("Período inválido.",400);
  const empresa=await buscarEmpresaAutorizada(session,p.empresaId);
  if(!empresa)return respostaErro("Empresa não liberada.",403);
  const recorte=JSON.stringify([p.inicial,p.final,p.anteriorInicial??null,p.anteriorFinal??null]);
  const permitido=(sinal:string)=>{const perm=permissaoOportunidade(sinal);return perm!==null&&temPermissao(session.user.role,perm);};
  const responder=(dados:unknown)=>NextResponse.json(dados,{headers:{"Cache-Control":"private, no-store"}});
  if(p.operacao==="listar"){
    const registros=await prisma.oportunidadeAcompanhamento.findMany({where:{empresaId:empresa.id,recorte},select:selecionar});
    return responder({registros:registros.filter(r=>permitido(r.sinal))});
  }
  if(!permitido(p.sinal))return respostaErro("Sinal não permitido.",403);
  try {
    const registro=await prisma.$transaction(async tx=>{
      const where={empresaId_sinal_recorte:{empresaId:empresa.id,sinal:p.sinal,recorte}};
      const atual=await tx.oportunidadeAcompanhamento.findUnique({where});
      if((atual?.versao??0)!==p.versao)return null;
      const dados={estado:p.estado,observacao:p.observacao,atualizadoPor:session.user.id};
      if(atual){
        const alteracao=await tx.oportunidadeAcompanhamento.updateMany({where:{id:atual.id,versao:p.versao},data:{...dados,versao:{increment:1}}});
        if(!alteracao.count)return null;
        await tx.oportunidadeEvento.create({data:{oportunidadeId:atual.id,estado:p.estado,observacao:p.observacao,autorId:session.user.id}});
        return tx.oportunidadeAcompanhamento.findUnique({where,select:selecionar});
      }
      return tx.oportunidadeAcompanhamento.create({data:{...dados,empresaId:empresa.id,sinal:p.sinal,recorte,eventos:{create:{estado:p.estado,observacao:p.observacao,autorId:session.user.id}}},select:selecionar});
    });
    if(!registro)return respostaErro("A oportunidade foi alterada. Atualize antes de salvar.",409);
    return responder({registro});
  } catch(error){
    if((error as {code?:string})?.code==="P2002")return respostaErro("A oportunidade foi registrada por outra pessoa. Atualize antes de salvar.",409);
    return respostaErro("Não foi possível registrar o acompanhamento.",503);
  }
}
