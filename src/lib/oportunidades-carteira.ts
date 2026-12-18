import { prepararPesquisa } from "./global-search";
import { ordenarAlertas360, type Alerta360 } from "./visao-360-export";
import {
  chaveRecorteOportunidade, dominioSinalOportunidade, rotuloSinalOportunidade, ROTULOS_ESTADO_OPORTUNIDADE,
  type EscopoOportunidade, type RegistroOportunidade, type RegistroOportunidadeAnterior,
} from "./oportunidades-acompanhamento";
export type LinhaOportunidade={
  chave:string; sinal:string; titulo:string; dominio:string; origem:"atual"|"sem-sinal"|"outro-recorte"|"carteira-consolidada";
  empresaNome?:string;
  alerta?:Alerta360; registro?:RegistroOportunidade; escopo:EscopoOportunidade; acompanhamentoConhecido:boolean;
};
export function montarCarteiraOportunidades(alertas:readonly Alerta360[], registros:readonly RegistroOportunidade[], anteriores:readonly RegistroOportunidadeAnterior[], escopo:EscopoOportunidade, acompanhamentoConhecido=true):LinhaOportunidade[]{
 const porSinal=new Map(registros.map(r=>[r.sinal,r]));
 const vistos=new Set<string>();
 const linhas:LinhaOportunidade[]=[];
 const adicionar=(sinal:string, origem:LinhaOportunidade["origem"], janela:EscopoOportunidade, alerta?:Alerta360, registro?:RegistroOportunidade)=>{
  const chave=JSON.stringify([janela.empresaId,chaveRecorteOportunidade(janela),sinal]);
  if(vistos.has(chave))return;
  vistos.add(chave);
  linhas.push({chave,sinal,titulo:alerta?.titulo??rotuloSinalOportunidade(sinal),dominio:alerta?.dominio??dominioSinalOportunidade(sinal),origem,alerta,registro,escopo:janela,acompanhamentoConhecido});
 };
 for(const alerta of ordenarAlertas360(alertas))adicionar(alerta.id,"atual",escopo,alerta,porSinal.get(alerta.id));
 for(const registro of registros)adicionar(registro.sinal,"sem-sinal",escopo,undefined,registro);
 for(const registro of anteriores){
  if(registro.estado==="resolvida"||registro.recorte===chaveRecorteOportunidade(escopo))continue;
  adicionar(registro.sinal,"outro-recorte",{empresaId:escopo.empresaId,...registro.janela},undefined,registro);
 }
 return linhas;
}
export type RegistroCarteiraConsolidada=RegistroOportunidadeAnterior&{empresaId:string;empresaNome:string};
export function montarCarteiraConsolidada(alertas:readonly Alerta360[],registros:readonly RegistroCarteiraConsolidada[],escopo:EscopoOportunidade,nomeConsolidado:string):LinhaOportunidade[]{
 const sinais=montarCarteiraOportunidades(alertas,[],[],escopo,false).map(l=>({...l,empresaNome:nomeConsolidado}));
 const vistos=new Set<string>();
 const abertas=registros.flatMap((r):LinhaOportunidade[]=>{
  if(r.estado==="resolvida")return [];
  const chave=JSON.stringify([r.empresaId,r.recorte,r.sinal]);
  if(vistos.has(chave))return [];
  vistos.add(chave);
  return [{chave,sinal:r.sinal,titulo:rotuloSinalOportunidade(r.sinal),dominio:dominioSinalOportunidade(r.sinal),origem:"carteira-consolidada",registro:r,escopo:{empresaId:r.empresaId,...r.janela},acompanhamentoConhecido:true,empresaNome:r.empresaNome}];
 });
 return [...sinais,...abertas];
}
export const ROTULOS_ORIGEM = {"atual":"Sinal atual","sem-sinal":"Sem sinal atual","outro-recorte":"Outro recorte","carteira-consolidada":"Acompanhamento individual"} as const;
export function estadoCarteira(linha:LinhaOportunidade){return linha.registro?.estado??(linha.acompanhamentoConhecido?"nao-registrada":"indisponivel");}
export function rotuloEstadoCarteira(linha:LinhaOportunidade){return linha.registro?ROTULOS_ESTADO_OPORTUNIDADE[linha.registro.estado]:linha.acompanhamentoConhecido?"Não registrada":"Indisponível";}
export function rotuloPrioridade(linha:LinhaOportunidade){return linha.alerta?.prioridade==="alta"?"Alta":linha.alerta?.prioridade==="media"?"Média":linha.alerta?.prioridade==="baixa"?"Baixa":"Indisponível";}
export const ROTULOS_NATUREZA={risco:"Risco",oportunidade:"Oportunidade",mudanca:"Mudança",informativo:"Informativo",indisponivel:"Indisponível"} as const;
export function rotuloNatureza(l:LinhaOportunidade){return ROTULOS_NATUREZA[l.alerta?.natureza??"indisponivel"];}
export function coberturaEvidenciasCarteira(l:LinhaOportunidade){
 if(!l.alerta)return "Indisponível";
 const exibidas=l.alerta.evidencias?.length??0,total=Math.max(exibidas,l.alerta.totalEvidencias??exibidas);
 return `${exibidas} de ${total}`;
}
export type FiltrosCarteira={natureza?:string;busca:string;dominio:string;prioridade:string;estado:string;origem:string;prazo:string;responsavel:string;empresa:string};
export function estadoPrazoCarteira(l:LinhaOportunidade,hoje:string){
 if(!l.acompanhamentoConhecido)return "indisponivel";
 if(!l.registro)return "nao-registrada";
 if(l.registro.estado==="resolvida")return "resolvida";
 if(!l.registro.prazo)return "sem-prazo";
 if(l.registro.prazo<hoje)return "vencido";
 return l.registro.prazo===hoje?"hoje":"a-vencer";
}
export function chaveResponsavelCarteira(l:LinhaOportunidade){
 if(!l.acompanhamentoConhecido)return "indisponivel";
 if(!l.registro)return "nao-registrada";
 return l.registro.responsavelId?"id:"+l.registro.responsavelId:"sem-responsavel";
}
/** Indicadores globais da mesma carteira deduplicada exibida na tabela, antes de busca/filtros. */
export function resumirCarteiraOportunidades(linhas: readonly LinhaOportunidade[], hoje: string) {
 const resumo={sinais:0,prioridadeAlta:0,abertas:0,vencidas:0};
 for(const linha of linhas){
  if(linha.origem==="atual"&&linha.alerta){
   resumo.sinais++;
   if(linha.alerta.prioridade==="alta") resumo.prioridadeAlta++;
  }
  if(linha.acompanhamentoConhecido&&linha.registro&&linha.registro.estado!=="resolvida"){
   resumo.abertas++;
   if(estadoPrazoCarteira(linha,hoje)==="vencido") resumo.vencidas++;
  }
 }
 return resumo;
}
export const FILTROS_CARTEIRA_PADRAO: FiltrosCarteira={natureza:"todas",busca:"",dominio:"todos",prioridade:"todas",estado:"todos",origem:"todas",prazo:"todos",responsavel:"todos",empresa:"todas"};
export function filtrarCarteiraOportunidades(linhas:readonly LinhaOportunidade[], filtro:FiltrosCarteira,hoje=""){
 const corresponde=prepararPesquisa(filtro.busca);
 return linhas.filter(l=>
  (!filtro.natureza||filtro.natureza==="todas"||(l.alerta?.natureza??"indisponivel")===filtro.natureza)&&
  (filtro.dominio==="todos"||l.dominio===filtro.dominio)&&
  (filtro.prioridade==="todas"||(l.alerta?.prioridade??"indisponivel")===filtro.prioridade)&&
  (filtro.estado==="todos"||(filtro.estado==="abertas"?Boolean(l.acompanhamentoConhecido&&l.registro&&l.registro.estado!=="resolvida"):estadoCarteira(l)===filtro.estado))&&
  (filtro.origem==="todas"||l.origem===filtro.origem)&&
  (filtro.prazo==="todos"||Boolean(hoje)&&estadoPrazoCarteira(l,hoje)===filtro.prazo)&&
  (filtro.responsavel==="todos"||chaveResponsavelCarteira(l)===filtro.responsavel)&&
  (filtro.empresa==="todas"||"id:"+l.escopo.empresaId===filtro.empresa)&&
  corresponde([
   {valor:l.titulo},{valor:l.empresaNome},{valor:l.sinal,tipo:"codigo"},{valor:l.dominio},{valor:l.alerta?.detalhe},{valor:l.alerta?.acao},
   {valor:rotuloEstadoCarteira(l)},{valor:rotuloNatureza(l)},{valor:rotuloPrioridade(l)},{valor:ROTULOS_ORIGEM[l.origem]},
   {valor:l.registro?.responsavelNome},{valor:l.registro?.observacao},{valor:l.registro?.prazo},
   ...(l.alerta?.evidencias??[]).flatMap(e=>[{valor:e.rotulo},{valor:e.referencia},{valor:e.detalhe}]),
  ]));
}
