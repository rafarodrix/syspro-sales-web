/**
 * Exportador universal para CSV compatível com Microsoft Excel em Português
 * (UTF-8 com BOM, separador ";" e decimais com ",").
 */

const CARACTERES_INJECAO = ["=", "+", "-", "@", "\t", "\r"];
const NUMERO_PT_BR = /^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+([.,]\d+)?$/;

export function gerarConteudoCSV(colunas: string[], linhas: (string | number | null | undefined)[][]) {
  const sanitizar = (texto: string) => {
    // Números no padrão pt-BR (ex.: -12,5) são preservados para o Excel reconhecer como valor
    const numerico = NUMERO_PT_BR.test(texto);
    // Previne CSV Injection (se iniciar com =, +, -, @, tab ou CR, prefixa com apóstrofo)
    const inicio = texto.replace(/^[\s\uFEFF]+/, "").charAt(0);
    const seguro = !numerico && (CARACTERES_INJECAO.includes(texto.charAt(0)) || CARACTERES_INJECAO.includes(inicio))
      ? `'${texto}`
      : texto;
    return seguro.replace(/"/g, '""');
  };

  const cabecalho = colunas.map((col) => `"${sanitizar(String(col))}"`).join(";");

  const corpo = linhas
    .map((linha) =>
      linha
        .map((valor) => {
          if (valor === null || valor === undefined) return '""';
          const formatado = sanitizar(String(valor));
          return `"${formatado}"`;
        })
        .join(";")
    )
    .join("\r\n");

  return "\uFEFF" + cabecalho + "\r\n" + corpo;
}

export function exportarParaCSV(nomeArquivo: string, colunas: string[], linhas: (string | number | null | undefined)[][]) {
  if (!colunas.length || linhas.some(linha => linha.length !== colunas.length)) {
    throw new Error("Coleção de exportação inconsistente.");
  }
  const csvCompleto = gerarConteudoCSV(colunas, linhas);
  const blob = new Blob([csvCompleto], { type: "text/csv;charset=utf-8;" });

  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", `${nomeArquivo}.csv`);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
