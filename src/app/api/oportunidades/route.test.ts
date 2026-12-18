import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks=vi.hoisted(()=>({role:"supervisor",empresaPermitida:true,findMany:vi.fn(),usuarios:vi.fn(),empresas:vi.fn()}));
vi.mock("@/lib/api-route",()=>({
 autenticarApi:async()=>({ok:true,value:{user:{id:"u",role:mocks.role,name:"Teste"}}}),
 aplicarLimite:()=>null,
 validarJson:async(request:Request,schema:{parse:(body:unknown)=>unknown})=>({ok:true,value:schema.parse(await request.json())}),
 buscarEmpresaAutorizada:async(_session:unknown,id:string)=>mocks.empresaPermitida&&id==="a"?{id}:null,
 respostaErro:(erro:string,status:number)=>Response.json({error:erro},{status}),
}));
vi.mock("@/lib/database",()=>({prisma:{empresa:{findMany:mocks.empresas},oportunidadeAcompanhamento:{findMany:mocks.findMany},user:{findMany:mocks.usuarios}}}));
import { POST } from "./route";
const atual=JSON.stringify(["2026-12-01","2026-12-17",null,null]);
const outro=JSON.stringify(["2026-11-01","2026-11-17",null,null]);
const base={empresaId:"a",operacao:"listar",inicial:"2026-12-01",final:"2026-12-17"};
const request=(overrides:object={})=>POST(new Request("http://localhost/api/oportunidades",{method:"POST",body:JSON.stringify({...base,...overrides})}));
describe("Carteira de oportunidades autorizada",()=>{
 beforeEach(()=>{mocks.role="supervisor";mocks.empresaPermitida=true;mocks.findMany.mockReset();mocks.usuarios.mockReset();mocks.empresas.mockReset();mocks.usuarios.mockResolvedValue([]);});
 it("não consulta o banco de oportunidades de empresa não autorizada",async()=>{
  mocks.empresaPermitida=false;
  expect((await request({incluirAnteriores:true})).status).toBe(403);
  expect(mocks.findMany).not.toHaveBeenCalled();
 });
 it("delimita empresa e busca somente registros atuais e abertos de outros recortes, sem mostrar domínios não autorizados",async()=>{
  mocks.findMany.mockResolvedValue([
   {recorte:atual,sinal:"comercial-clientes-queda",estado:"pendente",responsavelId:null},
   {recorte:outro,sinal:"entregas-atrasadas",estado:"em-tratamento",responsavelId:null},
   {recorte:outro,sinal:"estoque-ruptura",estado:"pendente",responsavelId:null},
   {recorte:"inválido",sinal:"comercial-clientes-queda",estado:"pendente",responsavelId:null},
  ]);
  const res=await request({incluirAnteriores:true});
  expect(res.status).toBe(200);
  expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({where:{empresaId:"a",OR:[{recorte:atual},{recorte:{not:atual},estado:{not:"resolvida"}}]}}));
  const data=await res.json();
  expect(data.registros.map((r:{sinal:string})=>r.sinal)).toEqual(["comercial-clientes-queda"]);
  expect(data.anteriores).toEqual([expect.objectContaining({sinal:"entregas-atrasadas",janela:{periodo:{inicial:"2026-11-01",final:"2026-11-17"}}})]);
 });
 it("nega uma lista parcialmente autorizada antes de carregar qualquer acompanhamento",async()=>{
  mocks.empresas.mockResolvedValue([{id:"a",razaoSocial:"A"}]);
  expect((await request({operacao:"listar-consolidado",empresasIds:["a","b"]})).status).toBe(403);
  expect(mocks.findMany).not.toHaveBeenCalled();
 });
 it("consolida somente ações abertas de empresas e domínios autorizados, preservando a identidade e o responsável por empresa",async()=>{
  mocks.empresas.mockResolvedValue([{id:"a",razaoSocial:"A"},{id:"b",razaoSocial:"B"}]);
  mocks.findMany.mockResolvedValue([
   {empresaId:"a",recorte:atual,sinal:"comercial-clientes-queda",estado:"pendente",responsavelId:"r"},
   {empresaId:"b",recorte:outro,sinal:"entregas-atrasadas",estado:"pendente",responsavelId:"r"},
   {empresaId:"a",recorte:outro,sinal:"estoque-ruptura",estado:"pendente",responsavelId:null},
  ]);
  mocks.usuarios.mockResolvedValue([{id:"r",name:"Nome A",role:"supervisor",empresas:[{empresaId:"a"}]}]);
  const res=await request({operacao:"listar-consolidado",empresasIds:["a","b","a"]});
  expect(res.status).toBe(200);
  expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({where:{empresaId:{in:["a","b"]},estado:{not:"resolvida"}}}));
  expect((await res.json()).registros).toEqual([
   expect.objectContaining({empresaId:"a",empresaNome:"A",responsavelNome:"Nome A"}),
   expect.objectContaining({empresaId:"b",empresaNome:"B",responsavelNome:"Responsável indisponível"}),
  ]);
 });
 it("mantém a consulta legada limitada ao recorte exato",async()=>{
  mocks.findMany.mockResolvedValue([]);
  expect((await request()).status).toBe(200);
  expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({where:{empresaId:"a",OR:[{recorte:atual}]}}));
 });
});
