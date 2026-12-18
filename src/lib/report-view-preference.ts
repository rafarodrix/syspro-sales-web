/** IDs de visão são estáveis e não dependem dos rótulos exibidos. */
export const chaveVisaoRelatorio = (escopo:string,campo:string) =>
  "syspro:report-view:v1:"+JSON.stringify([escopo,campo]);

export function resolverVisaoSalva<T extends string>(salva:string|null,opcoes:readonly T[],padrao:T):T {
  return opcoes.find(opcao=>opcao===salva) ?? padrao;
}
