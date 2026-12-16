/** Pesquisa determinística por campos explicitamente autorizados. */
export type CampoPesquisa = { valor: string | number | null | undefined; tipo?: "texto" | "codigo" | "telefone" | "cpf" | "cnpj" };

export function normalizarPesquisa(valor: string): string {
  return valor.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR").trim().replace(/\s+/g, " ");
}

export function prepararPesquisa(entrada: string) {
  const tokens = (normalizarPesquisa(entrada).match(/"[^"]*"|(?:\(\d{2}\)\s*\d{4,5}-?\d{4})|\S+/g) ?? [])
    .map(t => t.replace(/^"|"$/g, "")).filter(Boolean);
  const digitos = /^[\d\s()+./-]+$/.test(entrada) ? entrada.replace(/\D/g, "") : "";
  return (campos: readonly CampoPesquisa[]): boolean => {
    if (!tokens.length) return true;
    const valores = campos.filter(c => c.valor != null).map(c => {
      const texto = normalizarPesquisa(String(c.valor));
      const numerico = c.tipo === "telefone" || c.tipo === "cpf" || c.tipo === "cnpj";
      return { texto, numero: numerico ? texto.replace(/\D/g, "") : "" };
    });
    if (digitos && valores.some(v => v.numero.includes(digitos))) return true;
    return tokens.every(token => valores.some(v =>
      v.texto.includes(token) || (/^[\d\s()+./-]+$/.test(token) && /\d/.test(token) && v.numero.includes(token.replace(/\D/g, ""))),
    ));
  };
}
