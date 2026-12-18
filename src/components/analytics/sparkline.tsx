import { caminhoLinear, escalaLinear, valorObservado } from "@/lib/chart-scale";
import { classeTomGrafico, type TomGrafico } from "@/lib/chart-format";

/** Tendência decorativa compacta, sem carregar um segundo motor de gráficos. */
export function Sparkline({dados,tom="neutro",altura=28}:{dados:readonly (number|null)[];tom?:TomGrafico;altura?:number}) {
  if(dados.length<2||!dados.some((v,i)=>i>0&&valorObservado(v)&&valorObservado(dados[i-1])))return null;
  const escala=escalaLinear(dados);
  const caminho=caminhoLinear(dados.map((v,i)=>({x:1+i/(dados.length-1)*62,y:valorObservado(v)?26-(v-escala.minimo)/(escala.maximo-escala.minimo)*24:null})));
  return <svg viewBox="0 0 64 28" aria-hidden="true" className={`w-16 shrink-0 ${classeTomGrafico(tom)}`} style={{height:altura}}>
    <path d={caminho} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>
  </svg>;
}
