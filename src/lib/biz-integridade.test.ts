import { describe,it,expect } from "vitest";
import { selecionarEstoqueProduto } from "./produto-360";
import type { ItemRelatorioCompras } from "./relatorio-compras";
import { resumirGestao } from "./oportunidades-gestao";
import { simularPreco } from "./simulador-preco";
import { calcularGmroi,sugerirTransferencia } from "./inteligencia-estoque";
const item={produtoId:"1",unidade:"UN",estoqueAtual:10,coberturaDias:5,mediaDiaria:2,diasComEstoque:20,diasEmRuptura:3,semBaseEstoque:false,custoEstoqueAquisicao:100,custoEstoqueReposicao:150,dataUltimoMovimento:"2026-11-30"} as ItemRelatorioCompras;
describe("produto 360",()=>{
 it("usa identidade interna e unidade, preservando saldo",()=>expect(selecionarEstoqueProduto([item],"1","un")?.estoqueAtual).toBe(10));
 it("exibe somente a reposição como capital gerencial",()=>{expect(selecionarEstoqueProduto([item],"1","UN")?.custoEstoqueReposicao).toBe(150);expect(selecionarEstoqueProduto([{...item,custoEstoqueReposicao:null}],"1","UN")?.custoEstoqueReposicao).toBeNull();});
 it("rejeita unidade incompatível e identidade duplicada",()=>{expect(selecionarEstoqueProduto([item],"1","CX")).toBeNull();expect(selecionarEstoqueProduto([item,item],"1","UN")).toBeNull();});
});
describe("gestão",()=>{
 it("mede somente registros com resolução conhecida e atraso estrito",()=>{
 const base={sinal:"x",responsavelId:null,prazo:"2026-12-05",createdAt:"2026-12-01T00:00:00Z",resolvidaEm:null};
 expect(resumirGestao([{...base,estado:"pendente"},{...base,estado:"resolvida",resolvidaEm:"2026-12-03T00:00:00Z"},{...base,estado:"em-tratamento",prazo:"2026-12-04"}],"2026-12-05")).toMatchObject({total:3,abertas:2,atrasadas:1,tempoMedio:2,resolucoesComData:1});
 });
});
describe("indicadores com base incompleta",()=>{
 it("não calcula GMROI sem base histórica completa",()=>expect(calcularGmroi(100,500,false)).toBeNull());
 it("não transfere entre identidades distintas",()=>{const a={empresa:"a",identidadeHomologada:"A",unidade:"UN",saldo:100,alvo:20,baseCompleta:true};expect(sugerirTransferencia(a,{...a,empresa:"b",identidadeHomologada:"B",saldo:0})).toBeNull();});
 it("calcula preço mínimo com despesas e margem sobre receita",()=>expect(simularPreco({custo:60,preco:100,desconto:10,despesasPercentuais:10,margemAlvo:20})?.precoMinimo).toBe(85.72));
});
