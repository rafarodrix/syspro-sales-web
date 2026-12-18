import { identidadeItem, unidadeComercial } from "./report-commercial-identity";
import { dataCompraIso } from "@/lib/clientes-frequencia";
import { erroPeriodo,type Periodo } from "@/lib/periodo";
import { paraNumero, normalizarCodigoProduto } from "@/lib/metricas-negocio";
import type { VendaComEmpresa } from "@/lib/syspro-api";
/** Variabilidade semanal das vendas observadas, não demanda corrigida por ruptura.
 * Usa semanas completas, unidade e empresa separadas. */
export function classificarXyz(vendas:readonly VendaComEmpresa[],periodo:Periodo){
 if(erroPeriodo(periodo))return [];
 const inicio=Date.parse(periodo.inicial),dias=(Date.parse(periodo.final)-inicio)/86400000+1,semanas=Math.floor(dias/7);
 if(semanas<8)return [];
 const mapa=new Map<string,{chave:string;empresa:string;produtoId:string;unidade:string;semanas:number[]}>();
 for(const v of vendas){
  const data=dataCompraIso(v.nf_dt_emissao),id=normalizarCodigoProduto(v.produto_id,""),q=paraNumero(v.produto_qtde);
  if(!data||!id||q<=0||!Number.isFinite(q))continue;
  const semana=Math.floor((Date.parse(data)-inicio)/604800000);
  if(semana<0||semana>=semanas)continue;
  const empresa=unidadeComercial(v),unidade=v.produto_un?.trim().toUpperCase()||"";
  if(!unidade)continue;
  const chave=identidadeItem(v),item=mapa.get(chave)??{chave,empresa,produtoId:id,unidade,semanas:Array<number>(semanas).fill(0)};
  item.semanas[semana]+=q;mapa.set(chave,item);
 }
 return [...mapa.values()].map(i=>{const media=i.semanas.reduce((a,b)=>a+b,0)/semanas;const cv=Math.sqrt(i.semanas.reduce((a,b)=>a+(b-media)**2,0)/semanas)/media;return {...i,media,cv,xyz:cv<=0.5?"X" as const:cv<=1?"Y" as const:"Z" as const};});
}
/** Indicador gerencial Syspro: lucro de reposição / estoque médio na mesma base. Não ativar sem histórico completo. */
export function calcularGmroi(lucroBruto:number|null,estoqueMedioReposicao:number|null,baseCompleta:boolean){
 if(!baseCompleta||lucroBruto===null||estoqueMedioReposicao===null||!Number.isFinite(lucroBruto)||!Number.isFinite(estoqueMedioReposicao)||estoqueMedioReposicao<=0)return null;
 return lucroBruto/estoqueMedioReposicao;
}
export type EstoqueTransferencia={empresa:string;identidadeHomologada:string;unidade:string;saldo:number;alvo:number;baseCompleta:boolean};
/** Só recebe identidade comum homologada e saldos comparáveis. Não movimenta ERP. */
export function sugerirTransferencia(origem:EstoqueTransferencia,destino:EstoqueTransferencia){
 if(!origem.baseCompleta||!destino.baseCompleta||origem.empresa===destino.empresa||!origem.identidadeHomologada||origem.identidadeHomologada!==destino.identidadeHomologada||!origem.unidade||origem.unidade!==destino.unidade||![origem.saldo,origem.alvo,destino.saldo,destino.alvo].every(v=>Number.isFinite(v)&&v>=0))return null;
 const quantidade=Math.min(Math.max(0,origem.saldo-origem.alvo),Math.max(0,destino.alvo-destino.saldo));
 return quantidade>0?{origem:origem.empresa,destino:destino.empresa,quantidade,unidade:origem.unidade}:null;
}
