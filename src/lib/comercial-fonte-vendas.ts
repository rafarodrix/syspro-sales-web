import { paraNumero, valorLiquidoItem } from "@/lib/metricas-negocio";
import type { VendaProduto } from "@/lib/syspro-api";

/** Diagnóstico, não modifica o universo legado de vendas. A ausência de EDV
 * na amostra não prova que a instalação não desconta devoluções no servidor. */
export function diagnosticarFonteVendas(vendas: readonly VendaProduto[]) {
  const grupos = new Map<string, { linhas: number; quantidade: number; valor: number }>();
  let linhasNegativas = 0;
  for (const venda of vendas) {
    const grupo = venda.nf_cd_grupo_documento?.trim().toUpperCase() || "SEM_GRUPO";
    const quantidade = paraNumero(venda.produto_qtde);
    const valor = valorLiquidoItem(venda);
    if (quantidade < 0 || valor < 0) linhasNegativas++;
    const atual = grupos.get(grupo) ?? { linhas: 0, quantidade: 0, valor: 0 };
    atual.linhas++;
    atual.quantidade += quantidade;
    atual.valor += valor;
    grupos.set(grupo, atual);
  }
  const documentos = [...grupos.entries()].map(([grupo, totais]) => ({ grupo, ...totais })).sort((a,b) => a.grupo.localeCompare(b.grupo));
  const gruposNaoConfirmados = documentos.filter(d => d.grupo !== "EVP" && d.grupo !== "EVD").map(d => d.grupo);
  return { documentos, linhasNegativas, gruposNaoConfirmados,
    exigeReconciliacao: true as const,
    apenasGruposVenda: vendas.length > 0 && gruposNaoConfirmados.length === 0 && linhasNegativas === 0 };
}
