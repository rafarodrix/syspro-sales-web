/** Download local sem retenção permanente de object URLs. */
export function baixarArquivo(arquivo: File): void {
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement("a");
  link.href = url;
  link.download = arquivo.name;
  link.hidden = true;
  try { document.body.appendChild(link); link.click(); }
  finally { link.remove(); window.setTimeout(()=>URL.revokeObjectURL(url),60_000); }
}
