export type RegistroGestao={sinal:string;estado:string;responsavelId:string|null;prazo:string|null;createdAt:string;resolvidaEm:string|null};
export function resumirGestao(registros:readonly RegistroGestao[],hoje:string){
 const resolvidas=registros.filter(r=>r.estado==="resolvida");
 const abertas=registros.filter(r=>r.estado!=="resolvida");
 const atrasadas=abertas.filter(r=>r.prazo!==null&&r.prazo<hoje);
 const tempos=resolvidas.flatMap(r=>{if(!r.resolvidaEm)return [];const dias=(Date.parse(r.resolvidaEm)-Date.parse(r.createdAt))/86400000;return Number.isFinite(dias)&&dias>=0?[dias]:[]});
 const porResponsavel=new Map<string|null,number>();
 for(const r of abertas)porResponsavel.set(r.responsavelId,(porResponsavel.get(r.responsavelId)??0)+1);
 return {total:registros.length,resolvidas:resolvidas.length,abertas:abertas.length,atrasadas:atrasadas.length,taxa:registros.length?resolvidas.length/registros.length*100:null,tempoMedio:tempos.length?tempos.reduce((a,b)=>a+b,0)/tempos.length:null,resolucoesComData:tempos.length,porResponsavel:[...porResponsavel].map(([responsavelId,total])=>({responsavelId,total}))};
}
