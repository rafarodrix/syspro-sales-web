import { normalizarCodigoProduto } from "@/lib/metricas-negocio";
import type { ItemRelatorioCompras } from "@/lib/relatorio-compras";

/** Identidade interna, dentro de uma empresa já autorizada. Não usa descrição
 * ou código auxiliar como chave de associação. */
export function selecionarEstoqueProduto(itens:readonly ItemRelatorioCompras[],produtoId:string,unidade:string){
 const id=normalizarCodigoProduto(produtoId,""),un=unidade.trim().toUpperCase();
 if(!id||!un||un==="-")return null;
 const encontrados=itens.filter(i=>normalizarCodigoProduto(i.produtoId,"")===id);
 if(encontrados.length!==1||encontrados[0].unidade.trim().toUpperCase()!==un)return null;
 const i=encontrados[0];
 return {estoqueAtual:i.estoqueAtual,coberturaDias:i.coberturaDias,mediaDiaria:i.mediaDiaria,diasComEstoque:i.diasComEstoque,diasEmRuptura:i.diasEmRuptura,semBaseEstoque:i.semBaseEstoque,custoEstoqueAquisicao:i.custoEstoqueAquisicao??null,dataUltimoMovimento:i.dataUltimoMovimento};
}
