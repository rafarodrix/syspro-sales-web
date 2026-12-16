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

/** Projeta cabeçalhos e células juntos, sem modificar a coleção original. */
export function projetarExportacaoEmpresa(colunas:string[], linhas:(string|number)[][], quantidade?:number) {
  if (linhas.some(l=>l.length!==colunas.length)) throw new Error("Dimensões inconsistentes da exportação");
  const indices = colunas.map((_,i)=>i).filter(i=>quantidade!==1 || !["empresa","empresa / escopo"].includes(colunas[i].trim().toLocaleLowerCase("pt-BR")));
  if (!indices.length) throw new Error("Exportação sem colunas");
  return {colunas:indices.map(i=>colunas[i]), linhas:linhas.map(l=>indices.map(i=>l[i]))};
}

/** Não atribui um grupo único a seleções de empresas de grupos diferentes. */
export function rotuloEscopoEmpresas(empresas:readonly {razaoSocial:string;grupoId?:string|null;grupoNome?:string|null}[]):string {
  if (empresas.length===1) return empresas[0].razaoSocial;
  if (!empresas.length) return "Empresa selecionada";
  const primeiro=empresas[0];
  const grupo=primeiro.grupoId && primeiro.grupoNome && empresas.every(e=>e.grupoId===primeiro.grupoId) ? primeiro.grupoNome : null;
  return `${grupo ? grupo+" · " : ""}Consolidado (${empresas.length} empresas)`;
}
