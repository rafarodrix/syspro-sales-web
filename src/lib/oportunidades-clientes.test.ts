import { describe, expect, it } from "vitest";
import { oportunidadeRecuperacao } from "./oportunidades-clientes";
import { permissaoOportunidade } from "./oportunidades-acompanhamento";
import { temPermissao } from "./role-permissions";
import type { VendaProduto } from "./syspro-api";
const atual={inicial:"2026-11-01",final:"2026-11-30"};
const anterior={inicial:"2026-10-01",final:"2026-10-31"};
function venda(nome:string,data:string,valor=1000):VendaProduto{return {cliente_nome:nome,cliente_cidade:"Ituiutaba",cliente_uf:"MG",nf_dt_emissao:data,nf_numero:data,produto_id:"P1",produto_descricao:"Produto",produto_qtde:1,produto_un:"UN",produto_vlr_total_liquido:valor,produto_vlr_custo_reposicao:100,empresa_codigo:"1"} as VendaProduto;}
describe("recuperação comercial",()=>{
 it("prioriza clientes recorrentes ausentes sem confundir histórico com ganho previsto",()=>{
  const antigas=[venda("Cliente A","2026-10-03"),venda("Cliente A","2026-10-10"),venda("Cliente B","2026-10-04"),venda("Cliente B","2026-10-11"),venda("Cliente C","2026-10-03")];
  const alerta=oportunidadeRecuperacao([venda("Cliente B","2026-11-10")],antigas,atual,anterior,true);
  expect(alerta).toMatchObject({id:"clientes-recuperacao",impacto:2000,tipoImpacto:"receita-historica",totalEvidencias:1});
  expect(alerta?.evidencias?.[0].rotulo).toBe("CLIENTE A");
 });
 it("não produz oportunidade sem comparativo, com sobreposição ou data inválida",()=>{
  const vendas=[venda("Cliente A","2026-10-03"),venda("Cliente A","2026-10-10")];
  expect(oportunidadeRecuperacao([],vendas,atual,anterior,false)).toBeNull();
  expect(oportunidadeRecuperacao([],vendas,atual,atual,true)).toBeNull();
  expect(oportunidadeRecuperacao([], [...vendas,venda("Cliente A","inválida")],atual,anterior,true)).toBeNull();
 });
});
describe("permissões de acompanhamento",()=>{
 it("nega sinais desconhecidos e respeita os domínios existentes",()=>{
  expect(permissaoOportunidade("inventado")).toBeNull();
  expect(permissaoOportunidade("__proto__")).toBeNull();
  expect(permissaoOportunidade("estoque-ruptura")).toBe("compras:visualizar");
  expect(temPermissao("supervisor",permissaoOportunidade("estoque-ruptura")!)).toBe(false);
  expect(temPermissao("gerente",permissaoOportunidade("estoque-ruptura")!)).toBe(true);
  expect(temPermissao("vendas",permissaoOportunidade("receber-vencidos")!)).toBe(false);
 });
});
