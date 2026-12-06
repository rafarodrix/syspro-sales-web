import { analisarFrequenciaClientes } from "@/lib/clientes-frequencia";
import { erroPeriodo, type Periodo } from "@/lib/periodo";
import type { VendaProduto } from "@/lib/syspro-api";
import type { SinalOperacional } from "@/lib/oportunidades-gerenciais";

/** Somente comparação anterior, disjunta e de duração semelhante.
 * Nomes são identidade aproximada; não atribui carteira a vendedores.
 */
export function oportunidadeRecuperacao(vendas: VendaProduto[], anteriores: VendaProduto[], periodo: Periodo, anterior: Periodo, disponivel: boolean): SinalOperacional | null {
  if (!disponivel || erroPeriodo(periodo) || erroPeriodo(anterior) || anterior.final >= periodo.inicial) return null;
  const dias = (p:Periodo) => (Date.parse(p.final)-Date.parse(p.inicial))/86400000+1;
  if (Math.abs(dias(periodo)-dias(anterior)) > 3 || Math.min(dias(periodo),dias(anterior)) < 7) return null;
  const base = analisarFrequenciaClientes(vendas, anteriores, periodo, anterior, true);
  if (base.registrosSemData > 0) return null;
  const candidatos = base.itens.filter(c=> c.situacao==="sem-compra" && (c.diasAnteriores ?? 0)>=2 && (c.faturamentoAnterior ?? 0)>0 && (c.recenciaRelativa ?? 0)>=1.5)
    .sort((a,b)=>(b.faturamentoAnterior??0)-(a.faturamentoAnterior??0)||a.nome.localeCompare(b.nome));
  if (!candidatos.length) return null;
  const historico = candidatos.reduce((s,c)=>s+(c.faturamentoAnterior??0),0);
  return {id:"clientes-recuperacao",titulo:candidatos.length+" clientes recorrentes sem compra no período",detalhe:"Identidade aproximada pelo nome; receita anterior não representa venda futura garantida. Apenas períodos comparáveis.",nivel:"atencao",natureza:"oportunidade",prioridade:"media",acao:"Conferir cadastro e histórico; entrar em contato com clientes prioritários.",impacto:historico,tipoImpacto:"receita-historica",totalEvidencias:candidatos.length,evidencias:candidatos.slice(0,10).map(c=>({rotulo:c.nome,valor:c.faturamentoAnterior??undefined,detalhe:"Última compra observada: "+(c.ultimaCompra??"indisponível")+" · dias de compra anteriores: "+c.diasAnteriores}))};
}
