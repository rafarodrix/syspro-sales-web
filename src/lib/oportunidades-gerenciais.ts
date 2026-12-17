import { situacaoEstoque } from "@/lib/compras-compra";
import type { ItemRelatorioCompras } from "@/lib/relatorio-compras";
import type { Alerta360 } from "@/lib/visao-360-export";

export type SinalOperacional = Omit<Alerta360, "href" | "dominio">;
export function oportunidadesEstoque(itens: readonly ItemRelatorioCompras[], alvo: number): SinalOperacional[] {
  if (!Number.isFinite(alvo) || alvo <= 0) return [];
  const sinais: SinalOperacional[] = [];
  const grupos = { ruptura: [] as ItemRelatorioCompras[], critica: [] as ItemRelatorioCompras[], excesso: [] as ItemRelatorioCompras[], parada: [] as ItemRelatorioCompras[] };
  let semBase = 0;
  for (const item of itens) {
    if (item.estoqueAtual === null || !Number.isFinite(item.estoqueAtual) || item.semBaseEstoque || !Number.isFinite(item.demandaLiquida)) { semBase++; continue; }
    if (item.demandaLiquida > 0 && (!Number.isFinite(item.mediaDiaria) || item.mediaDiaria <= 0)) { semBase++; continue; }
    const situacao = situacaoEstoque(item, alvo);
    if (situacao === "ruptura" || situacao === "critica" || situacao === "excesso") grupos[situacao].push(item);
    if (situacao === "sem-demanda" && item.estoqueAtual > 0) grupos.parada.push(item);
  }
  for (const [id, titulo, acao, prioridade] of [
    ["ruptura", "produtos em ruptura", "Revisar disponibilidade e reposição.", "alta"],
    ["critica", "produtos com cobertura crítica", "Conferir pedidos em aberto e prazo de reposição.", "alta"],
    ["excesso", "produtos acima do dobro da cobertura alvo", "Revisar novas compras e alternativas de transferência.", "media"],
    ["parada", "produtos com saldo e sem demanda líquida no recorte", "Revisar giro histórico antes de decidir sobre liquidação.", "media"],
  ] as const) {
    const grupo = grupos[id];
    if (!grupo.length) continue;
    const capital = grupo.filter(i => i.custoEstoqueReposicao != null && Number.isFinite(i.custoEstoqueReposicao) && i.custoEstoqueReposicao >= 0);
    const temCapital = (id === "excesso" || id === "parada") && capital.length > 0;
    const valor = capital.reduce((s,i)=>s+(i.custoEstoqueReposicao ?? 0),0);
    const evidencias = [...grupo].sort((a,b) => id === "ruptura" || id === "critica" ? b.demandaLiquida-a.demandaLiquida : (b.custoEstoqueReposicao ?? -1)-(a.custoEstoqueReposicao ?? -1)).slice(0,10).map(item => ({rotulo:item.produto || item.codigo || "Produto sem descrição",referencia:item.codigo,valor: item.custoEstoqueReposicao != null && Number.isFinite(item.custoEstoqueReposicao) && item.custoEstoqueReposicao >= 0 ? item.custoEstoqueReposicao : undefined,detalhe: `Saldo: ${item.estoqueAtual} ${item.unidade ?? ""} · demanda líquida: ${item.demandaLiquida} · valor ao custo de reposição (quando disponível)`}));
    sinais.push({ evidencias, totalEvidencias:grupo.length, id: "estoque-"+id, titulo: grupo.length+" "+titulo, detalhe: temCapital ? "Capital ao custo de reposição dos itens com custo conhecido: "+capital.length+" de "+grupo.length+". Não representa valor recuperável nem apenas o excedente." : "Produtos presentes na base de Compras; não representa todo o cadastro.", nivel:"atencao", natureza:"risco", prioridade, acao, ...(temCapital?{impacto:valor,tipoImpacto:"capital" as const}:{}) });
  }
  if(semBase) sinais.push({id:"estoque-sem-base",titulo:semBase+" produtos sem base confiável",detalhe:"Não foram classificados como ruptura ou excesso.",nivel:"informativo",natureza:"informativo",prioridade:"media",acao:"Conferir controle de estoque e grupo configurado."});
  return sinais;
}
