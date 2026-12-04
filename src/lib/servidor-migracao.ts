import { normalizarOrigemServidor } from "./servidor-syspro";

type EmpresaOrigem = {
  id: string;
  sysproBaseUrl: string;
  sysproUseIis: boolean;
  sysproToken: string | null;
};

export function planejarMigracaoServidores(empresas: EmpresaOrigem[]) {
  const grupos = new Map<string, { origem: string; useIis: boolean; empresas: string[]; tokens: Set<string>; semToken: number }>();
  const invalidas: string[] = [];
  for (const empresa of empresas) {
    let origem: string;
    try {
      const url = new URL(empresa.sysproBaseUrl.trim());
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error("Origem inválida");
      origem = normalizarOrigemServidor(url.origin);
    } catch {
      invalidas.push(empresa.id);
      continue;
    }
    const chave = JSON.stringify([origem, empresa.sysproUseIis]);
    const grupo = grupos.get(chave) ?? { origem, useIis: empresa.sysproUseIis, empresas: [], tokens: new Set<string>(), semToken: 0 };
    grupo.empresas.push(empresa.id);
    const token = empresa.sysproToken?.trim();
    if (token) grupo.tokens.add(token);
    else grupo.semToken++;
    grupos.set(chave, grupo);
  }
  const servidores = Array.from(grupos.values(), grupo => ({
    origem: grupo.origem,
    useIis: grupo.useIis,
    empresas: grupo.empresas.sort(),
    credencial: grupo.tokens.size > 1 ? "conflito" as const : grupo.tokens.size === 0 ? "ausente" as const : grupo.semToken > 0 ? "parcial" as const : "uniforme" as const,
  })).sort((a,b) => a.origem.localeCompare(b.origem) || Number(a.useIis) - Number(b.useIis));
  return { servidores, invalidas: invalidas.sort(), bloqueada: invalidas.length > 0 || servidores.some(s => s.credencial === "conflito" || s.credencial === "parcial") };
}
