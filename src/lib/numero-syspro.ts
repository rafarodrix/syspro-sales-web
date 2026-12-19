/** Valores numéricos da API Syspro podem vir como number, PT-BR ou en-US.
 * Conserva casas decimais e não presume unidade, embalagem ou sinal.
 * Entradas ambíguas sem separador decimal explícito são interpretadas como
 * decimais, preservando a precisão em vez de inferir agrupamento de milhar.
 */
export function numeroOpcionalSyspro(valor: number | string | null | undefined): number | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  const texto = valor.trim().replace(/\s/g, "");
  if (!texto) return null;
  const ultimaVirgula = texto.lastIndexOf(",");
  const ultimoPonto = texto.lastIndexOf(".");
  const normalizado = ultimaVirgula > ultimoPonto
    ? texto.replace(/\./g, "").replace(",", ".")
    : ultimaVirgula >= 0 ? texto.replace(/,/g, "") : texto;
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}
