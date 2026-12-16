/** Escopo aplicado à consulta, não quantidade de empresas com movimento. */
export function escopoEmpresas<T extends {id:string}>(selecao:string, autorizadas:readonly T[]): T[] {
  const ids = new Set(selecao.split(",").map(id=>id.trim()).filter(Boolean));
  return autorizadas.filter(e=>selecao==="todas" || ids.has(e.id));
}

/** Colunas de unidade só são redundantes quando exatamente uma unidade foi consultada. */
export function exibirColunaEmpresa(quantidade?:number): boolean {
  return quantidade !== 1;
}
export function colunasPorEscopo<T extends {id:string}>(colunas:T[], quantidade?:number):T[] {
  if (exibirColunaEmpresa(quantidade)) return colunas;
  const filtradas = colunas.filter(c=>c.id!=="empresa");
  return filtradas.length ? filtradas : colunas;
}
export function nomeArquivoRelatorio(titulo:string, empresa:string, cnpj:string|undefined, inicial:string, final:string) {
  const escopo = [empresa,cnpj].filter(Boolean).join("-");
  return [titulo,escopo,inicial,"a",final].join("-").replace(/[<>:"/\\|?*\u0000-\u001f]/g,"-");
}
