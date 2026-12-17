/** Simulação unitária, não altera preço no ERP. Custo de reposição do Syspro;
 * despesas percentuais somente sobre a venda e ainda não incorporadas ao custo.
 */
export function simularPreco({custo,preco,desconto,despesasPercentuais,margemAlvo}:{custo:number;preco:number;desconto:number;despesasPercentuais:number;margemAlvo:number}){
 if(![custo,preco,desconto,despesasPercentuais,margemAlvo].every(Number.isFinite)||custo<=0||preco<=0||desconto<0||desconto>=100||despesasPercentuais<0||margemAlvo<0||despesasPercentuais+margemAlvo>=100)return null;
 const liquido=preco*(1-desconto/100),despesas=liquido*despesasPercentuais/100,resultado=liquido-custo-despesas;
 const precoMinimo=Math.ceil(custo/(1-(despesasPercentuais+margemAlvo)/100)*100-1e-8)/100;
 return {liquido,despesas,resultado,margem:100*resultado/liquido,precoMinimo,descontoMaximo:preco>=precoMinimo?100*(1-precoMinimo/preco):null};
}
