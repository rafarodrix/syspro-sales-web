import { describe, expect, it } from "vitest";
import { chaveRecorteOportunidade, interpretarRecorteOportunidade, permissaoOportunidade, type RegistroOportunidade, type RegistroOportunidadeAnterior } from "./oportunidades-acompanhamento";
import { montarCarteiraOportunidades, montarCarteiraConsolidada, filtrarCarteiraOportunidades, FILTROS_CARTEIRA_PADRAO, estadoCarteira, estadoPrazoCarteira, chaveResponsavelCarteira, coberturaEvidenciasCarteira, rotuloNatureza, resumirCarteiraOportunidades } from "./oportunidades-carteira";
import type { Alerta360 } from "./visao-360-export";

const escopo={empresaId:"a",periodo:{inicial:"2026-12-01",final:"2026-12-17"},anterior:{inicial:"2026-11-01",final:"2026-11-17"}};
const janela={periodo:{inicial:"2026-10-01",final:"2026-10-17"}};
const alerta:Alerta360={id:"estoque-ruptura",titulo:"Ruptura de estoque",dominio:"Estoque e compras",detalhe:"Produto sem saldo",href:"/relatorios/compras",nivel:"atencao",prioridade:"alta",evidencias:[{rotulo:"Produto X",referencia:"P-123",detalhe:"Cobertura crítica"}]};
const registro:RegistroOportunidade={sinal:alerta.id,estado:"em-tratamento",observacao:"Revisão de fornecedor",versao:1,updatedAt:"2026-12-17T00:00:00Z",createdAt:"2026-10-17T00:00:00Z",responsavelId:"r",responsavelNome:"João",prazo:"2026-12-20",resolvidaEm:null};
const anterior:RegistroOportunidadeAnterior={...registro,recorte:chaveRecorteOportunidade(janela),janela};
describe("Carteira de oportunidades",()=>{
 it("mantém registros de outros recortes sem mesclar evidências do sinal atual",()=>{
  const linhas=montarCarteiraOportunidades([alerta],[registro],[anterior],escopo);
  expect(linhas).toHaveLength(2);
  expect(linhas[0]).toMatchObject({origem:"atual",alerta,registro});
  expect(linhas[1]).toMatchObject({origem:"outro-recorte",escopo:{empresaId:"a",...janela}});
  expect(linhas[1].alerta).toBeUndefined();
  expect(linhas[0].chave).not.toBe(linhas[1].chave);
 });
 it("não confunde ausência de sinal com resolução e deduplica a identidade exata",()=>{
  const linhas=montarCarteiraOportunidades([alerta,alerta],[registro,{...registro,sinal:"entregas-atrasadas"}],[anterior,anterior,{...anterior,sinal:"pagar-vencidos",estado:"resolvida"}],escopo);
  expect(linhas.map(l=>l.origem)).toEqual(["atual","sem-sinal","outro-recorte"]);
  expect(linhas[1].registro?.estado).toBe("em-tratamento");
  expect(montarCarteiraOportunidades([alerta],[],[],{...escopo,empresaId:"b"})[0].chave).not.toBe(linhas[0].chave);
 });
 it("não associa um acompanhamento antigo ao sinal novo e pesquisa evidências/estado com acentos",()=>{
  const linhas=montarCarteiraOportunidades([alerta],[],[anterior],escopo);
  expect(linhas[0].registro).toBeUndefined();
  expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,busca:"produto p-123",prioridade:"alta"})).toEqual([linhas[0]]);
  expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,busca:"joao fornecedor",estado:"em-tratamento"})).toEqual([linhas[1]]);
  expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,origem:"outro-recorte",prioridade:"alta"})).toEqual([]);
 });
 it("filtra prazos vencidos e responsáveis por identidade, sem considerar sinais sem registro como atrasos",()=>{
  const linhas=montarCarteiraOportunidades([alerta],[],[anterior],escopo);
  expect(estadoPrazoCarteira(linhas[0],"2026-12-21")).toBe("nao-registrada");
  expect(estadoPrazoCarteira(linhas[1],"2026-12-20")).toBe("hoje");
  expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,prazo:"vencido",responsavel:chaveResponsavelCarteira(linhas[1])},"2026-12-21")).toEqual([linhas[1]]);
  expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,prazo:"vencido"},"2026-12-20")).toEqual([]);
 });
 it("mantém o sinal agregado separado de ações de empresas distintas",()=>{
  const linhas=montarCarteiraConsolidada([alerta],[{...anterior,empresaId:"a",empresaNome:"Empresa A"},{...anterior,empresaId:"b",empresaNome:"Empresa B"}],{...escopo,empresaId:"todas"},"Consolidado");
  expect(linhas).toHaveLength(3);
  expect(linhas[0].registro).toBeUndefined();
  expect(linhas[0].acompanhamentoConhecido).toBe(false);
  expect(linhas.slice(1).map(l=>l.empresaNome)).toEqual(["Empresa A","Empresa B"]);
  expect(new Set(linhas.map(l=>l.chave)).size).toBe(3);
  expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,busca:"Empresa B"})).toEqual([linhas[2]]);
 });
 it("não apresenta ação como não registrada antes de confirmar acompanhamento",()=>{
  expect(estadoCarteira(montarCarteiraOportunidades([alerta],[],[],escopo,false)[0])).toBe("indisponivel");
 });
 it("valida janela persistida sem inventar datas nem aceitar sinais desconhecidos",()=>{
  expect(interpretarRecorteOportunidade(chaveRecorteOportunidade(escopo))).toEqual({periodo:escopo.periodo,anterior:escopo.anterior});
  expect(interpretarRecorteOportunidade(chaveRecorteOportunidade(janela))).toEqual(janela);
  for(const bruto of ["null","[]","{}",JSON.stringify(["2026-02-30","2026-03-01",null,null]),JSON.stringify(["2026-10-01","2026-10-17",null,"2026-09-17"])]) expect(interpretarRecorteOportunidade(bruto)).toBeNull();
  expect(permissaoOportunidade("__proto__")).toBeNull();
  expect(permissaoOportunidade("estoque-ruptura")).toBe("compras:visualizar");
 });
});

it("distingue natureza observada e cobertura parcial de evidências de registros históricos",()=>{
 const linhas=montarCarteiraOportunidades([{...alerta,natureza:"risco",totalEvidencias:15}],[],[anterior],escopo);
 expect(rotuloNatureza(linhas[0])).toBe("Risco");
 expect(coberturaEvidenciasCarteira(linhas[0])).toBe("1 de 15");
 expect(coberturaEvidenciasCarteira(linhas[1])).toBe("Indisponível");
 expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,natureza:"risco"})).toEqual([linhas[0]]);
 expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,natureza:"indisponivel"})).toEqual([linhas[1]]);
});

it("conta sinais e acompanhamentos por identidade da carteira e fecha com os filtros rápidos",()=>{
 const hoje="2026-12-21";
 const linhas=montarCarteiraOportunidades([alerta,alerta],[registro],[anterior,anterior],escopo);
 const resumo=resumirCarteiraOportunidades(linhas,hoje);
 expect(resumo).toEqual({sinais:1,prioridadeAlta:1,abertas:2,vencidas:2});
 expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,prioridade:"alta"},hoje)).toHaveLength(resumo.prioridadeAlta);
 expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,estado:"abertas"},hoje)).toHaveLength(resumo.abertas);
 expect(filtrarCarteiraOportunidades(linhas,{...FILTROS_CARTEIRA_PADRAO,prazo:"vencido"},hoje)).toHaveLength(resumo.vencidas);
 expect(resumirCarteiraOportunidades(montarCarteiraOportunidades([alerta],[{...registro,estado:"resolvida"}],[],escopo),hoje)).toEqual({sinais:1,prioridadeAlta:1,abertas:0,vencidas:0});
 expect(resumirCarteiraOportunidades(montarCarteiraOportunidades([alerta],[],[],escopo,false),hoje)).toEqual({sinais:1,prioridadeAlta:1,abertas:0,vencidas:0});
});
