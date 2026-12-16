import type { VendaComEmpresa } from "./syspro-api";
const texto = (v: string | undefined) => v?.trim() ?? "";
const nome = (v: string | undefined) => texto(v).replace(/\s+/g," ").toLocaleUpperCase("pt-BR");

/** Identidades locais; não inferem equivalência de cadastros entre CNPJs. */
export function unidadeComercial(v: VendaComEmpresa): string {
  return texto(v.empresa_id) || texto(v.empresa_cnpj) || texto(v.empresa_codigo) || "sem-unidade";
}
export function identidadeItem(v: VendaComEmpresa): string {
  const codigo = nome(v.produto_id) || nome(v.produto_codigo_auxiliar);
  return JSON.stringify([unidadeComercial(v),codigo || nome(v.produto_descricao),nome(v.produto_un) || "UN"]);
}
export function identidadeCliente(v: VendaComEmpresa): string {
  const cliente = nome(v.cliente_nome) || "CLIENTE NÃO IDENTIFICADO";
  return JSON.stringify([unidadeComercial(v),cliente.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Z0-9]/g,""),nome(v.cliente_cidade),nome(v.cliente_uf)]);
}
export function identidadeVendedor(v: VendaComEmpresa): string {
  return JSON.stringify([unidadeComercial(v),nome(v.vendedor_nome)]);
}
export function identidadeFornecedor(v: VendaComEmpresa): string {
  return JSON.stringify([unidadeComercial(v),texto(v.fornecedor_codigo),nome(v.fornecedor_nome)]);
}
/** Chave documental provisória: a origem ainda não fornece série/chave fiscal universal. */
export function identidadeDocumento(v: VendaComEmpresa): string {
  return JSON.stringify([unidadeComercial(v),texto(v.nf_modelo)||"55",texto(v.nf_numero)||"Sem número"]);
}
