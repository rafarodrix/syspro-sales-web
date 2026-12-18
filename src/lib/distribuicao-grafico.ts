type Categoria = {nome:string;total:number};
export type FatiaDistribuicao = Categoria & {id:string;percentual:number;agrupada:boolean};

/** Composição só existe sobre totais finitos, não negativos e denominador positivo. */
export function distribuicaoGrafico(itens: readonly Categoria[], limite = 5) {
  const finitos = itens.every(i=>Number.isFinite(i.total));
  const soma = finitos ? itens.reduce((s,i)=>s+i.total,0) : NaN;
  const total = Number.isFinite(soma) ? soma : null;
  const valida = total!==null && total>0 && itens.every(i=>i.total>=0);
  const percentual = (valor:number):number|null => {
    const resultado = total!==null && total!==0 ? valor/total*100 : NaN;
    return Number.isFinite(resultado) ? resultado : null;
  };
  if(!valida)return {total,valida,fatias:[] as FatiaDistribuicao[],percentual};
  const positivos=itens.map((i,indice)=>({...i,id:`categoria:${indice}`})).filter(i=>i.total>0).sort((a,b)=>b.total-a.total);
  const fatias:FatiaDistribuicao[]=positivos.slice(0,limite).map(i=>({...i,percentual:percentual(i.total)!,agrupada:false}));
  const outros=positivos.slice(limite).reduce((s,i)=>s+i.total,0);
  if(outros>0)fatias.push({id:"grupo:demais",nome:"Demais categorias (agrupadas)",total:outros,percentual:percentual(outros)!,agrupada:true});
  return {total,valida,fatias,percentual};
}
