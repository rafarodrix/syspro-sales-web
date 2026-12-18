import { NextResponse } from "next/server";
import { z } from "zod";
import { aplicarLimite, autenticarApi, buscarEmpresaAutorizada, respostaErro, validarJson } from "@/lib/api-route";
import { prisma } from "@/lib/database";
import { ESTADOS_OPORTUNIDADE, permissaoOportunidade, interpretarRecorteOportunidade } from "@/lib/oportunidades-acompanhamento";
import { temPermissao, temAcessoTodasEmpresas } from "@/lib/role-permissions";
import { erroPeriodo } from "@/lib/periodo";

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const base = z.object({empresaId:z.string().min(1).max(128), inicial:data, final:data, anteriorInicial:data.optional(), anteriorFinal:data.optional()});
const schema = z.discriminatedUnion("operacao",[
  base.extend({operacao:z.literal("listar"), incluirAnteriores:z.boolean().optional()}),
  z.object({operacao:z.literal("listar-consolidado"),empresasIds:z.array(z.string().min(1).max(128)).min(1).max(200)}),
  base.extend({operacao:z.literal("historico"),sinal:z.string().max(80)}),
  base.extend({operacao:z.literal("responsaveis"),sinal:z.string().max(80)}),
  base.extend({operacao:z.literal("registrar"),sinal:z.string().max(80),estado:z.enum(ESTADOS_OPORTUNIDADE),observacao:z.string().trim().max(1000).default(""),responsavelId:z.string().min(1).max(128).nullable().optional(),prazo:data.nullable().optional(),versao:z.number().int().min(0).max(2147483646)}),
]);
const selecionar = {sinal:true,estado:true,observacao:true,versao:true,updatedAt:true,createdAt:true,responsavelId:true,prazo:true,resolvidaEm:true} as const;
export async function POST(request:Request) {
  const auth = await autenticarApi("dashboard:visualizar","Sem acesso à central.");
  if(!auth.ok)return auth.response;
  const session=auth.value;
  const limite=aplicarLimite("oportunidades:"+session.user.id,60,60000,"Limite de consultas excedido.");
  if(limite)return limite;
  const parsed=await validarJson(request,schema,"Dados inválidos.");
  if(!parsed.ok)return parsed.response;
  const p=parsed.value;
  const permitido=(sinal:string)=>{const perm=permissaoOportunidade(sinal);return perm!==null&&temPermissao(session.user.role,perm);};
  const responder=(dados:unknown)=>NextResponse.json(dados,{headers:{"Cache-Control":"private, no-store"}});
  if(p.operacao==="listar-consolidado"){
    const ids=[...new Set(p.empresasIds)];
    const empresas=await prisma.empresa.findMany({where:{id:{in:ids},ativa:true,...(temAcessoTodasEmpresas(session.user.role)?{}:{usuarios:{some:{userId:session.user.id}}})},select:{id:true,razaoSocial:true}});
    // Uma solicitação parcialmente autorizada não é uma carteira consolidada válida.
    if(empresas.length!==ids.length)return respostaErro("Uma ou mais empresas não estão liberadas.",403);
    const registros=await prisma.oportunidadeAcompanhamento.findMany({where:{empresaId:{in:ids},estado:{not:"resolvida"}},select:{...selecionar,empresaId:true,recorte:true}});
    const autorizados=registros.flatMap(r=>{const janela=interpretarRecorteOportunidade(r.recorte);return janela&&permitido(r.sinal)?[{...r,janela}]:[];});
    const responsaveisIds=[...new Set(autorizados.flatMap(r=>r.responsavelId?[r.responsavelId]:[]))];
    const usuarios=await prisma.user.findMany({where:{id:{in:responsaveisIds},OR:[{role:"admin"},{empresas:{some:{empresaId:{in:ids}}}}]},select:{id:true,name:true,role:true,empresas:{where:{empresaId:{in:ids}},select:{empresaId:true}}}});
    const porId=new Map(usuarios.map(u=>[u.id,u]));
    const nomes=new Map(empresas.map(e=>[e.id,e.razaoSocial]));
    return responder({registros:autorizados.map(r=>{
      const usuario=r.responsavelId?porId.get(r.responsavelId):undefined;
      const nome=usuario&&(temAcessoTodasEmpresas(usuario.role)||usuario.empresas.some(e=>e.empresaId===r.empresaId))?usuario.name:null;
      return {...r,empresaNome:nomes.get(r.empresaId),responsavelNome:r.responsavelId?nome??"Responsável indisponível":null};
    })});
  }
  if(erroPeriodo({inicial:p.inicial,final:p.final}) || Boolean(p.anteriorInicial)!==Boolean(p.anteriorFinal) || (p.anteriorInicial && p.anteriorFinal && erroPeriodo({inicial:p.anteriorInicial,final:p.anteriorFinal})))return respostaErro("Período inválido.",400);
  const empresa=await buscarEmpresaAutorizada(session,p.empresaId);
  if(!empresa)return respostaErro("Empresa não liberada.",403);
  const recorte=JSON.stringify([p.inicial,p.final,p.anteriorInicial??null,p.anteriorFinal??null]);
  if(p.operacao==="listar"){
    const registros=await prisma.oportunidadeAcompanhamento.findMany({where:{empresaId:empresa.id,OR:[{recorte},...(p.incluirAnteriores?[{recorte:{not:recorte},estado:{not:"resolvida"}}]:[])]},select:{...selecionar,recorte:true}});
    const autorizados=registros.filter(r=>permitido(r.sinal)&&interpretarRecorteOportunidade(r.recorte)!==null);
    const ids=[...new Set(autorizados.flatMap(r=>r.responsavelId?[r.responsavelId]:[]))];
    const usuarios=await prisma.user.findMany({where:{id:{in:ids},OR:[{role:"admin"},{empresas:{some:{empresaId:empresa.id}}}]},select:{id:true,name:true}});
    const nomes=Object.fromEntries(usuarios.map(u=>[u.id,u.name]));
    const comNome=autorizados.map(r=>({...r,responsavelNome:r.responsavelId?nomes[r.responsavelId]??"Responsável indisponível":null}));
    return responder({registros:comNome.filter(r=>r.recorte===recorte),anteriores:comNome.filter(r=>r.recorte!==recorte).flatMap(r=>{const janela=interpretarRecorteOportunidade(r.recorte);return janela?[{...r,janela}]:[];})});
  }
  if(!permitido(p.sinal))return respostaErro("Sinal não permitido.",403);
  const permissao = permissaoOportunidade(p.sinal)!;
  const candidatos = async () => (await prisma.user.findMany({where:{OR:[{role:"admin"},{empresas:{some:{empresaId:empresa.id}}}]},select:{id:true,name:true,role:true,empresas:{where:{empresaId:empresa.id},select:{empresaId:true}}},orderBy:{name:"asc"}})).filter(u=> (temAcessoTodasEmpresas(u.role)||u.empresas.length>0)&&temPermissao(u.role,"dashboard:visualizar")&&temPermissao(u.role,permissao));
  if(p.operacao==="responsaveis")return responder({responsaveis:(await candidatos()).map(u=>({id:u.id,nome:u.name}))});
  if(p.operacao==="historico"){
    const eventos=await prisma.oportunidadeEvento.findMany({where:{oportunidade:{empresaId:empresa.id,recorte,sinal:p.sinal}},orderBy:[{createdAt:"desc"},{id:"desc"}],take:100,select:{id:true,estado:true,estadoAnterior:true,observacao:true,autorNome:true,createdAt:true,responsavelId:true,prazo:true}});
    return responder({eventos});
  }
  if(p.prazo&&erroPeriodo({inicial:p.prazo,final:p.prazo}))return respostaErro("Prazo inválido.",400);
  if(p.responsavelId&&!(await candidatos()).some(u=>u.id===p.responsavelId))return respostaErro("Responsável sem acesso à empresa ou domínio.",403);
  try {
    const registro=await prisma.$transaction(async tx=>{
      const where={empresaId_sinal_recorte:{empresaId:empresa.id,sinal:p.sinal,recorte}};
      const atual=await tx.oportunidadeAcompanhamento.findUnique({where});
      if((atual?.versao??0)!==p.versao)return null;
      const dados={estado:p.estado,observacao:p.observacao,atualizadoPor:session.user.id,responsavelId:p.responsavelId===undefined?atual?.responsavelId??null:p.responsavelId,prazo:p.prazo===undefined?atual?.prazo??null:p.prazo,resolvidaEm:p.estado==="resolvida"?atual?.resolvidaEm??new Date():null};
      const evento={estado:p.estado,estadoAnterior:atual?.estado??null,observacao:p.observacao,autorId:session.user.id,autorNome:session.user.name,responsavelId:dados.responsavelId,prazo:dados.prazo};
      if(atual){
        const alteracao=await tx.oportunidadeAcompanhamento.updateMany({where:{id:atual.id,versao:p.versao},data:{...dados,versao:{increment:1}}});
        if(!alteracao.count)return null;
        await tx.oportunidadeEvento.create({data:{oportunidadeId:atual.id,...evento}});
        return tx.oportunidadeAcompanhamento.findUnique({where,select:selecionar});
      }
      return tx.oportunidadeAcompanhamento.create({data:{...dados,empresaId:empresa.id,sinal:p.sinal,recorte,eventos:{create:evento}},select:selecionar});
    });
    if(!registro)return respostaErro("A oportunidade foi alterada. Atualize antes de salvar.",409);
    return responder({registro});
  } catch(error){
    if((error as {code?:string})?.code==="P2002")return respostaErro("A oportunidade foi registrada por outra pessoa. Atualize antes de salvar.",409);
    return respostaErro("Não foi possível registrar o acompanhamento.",503);
  }
}
