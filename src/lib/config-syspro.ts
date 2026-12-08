import { decifrarTokenSyspro, chaveCredencialValida } from "@/lib/credencial-syspro";

/**
 * Resolução da configuração Syspro efetiva de uma empresa.
 *
 * Cascata (mais específico primeiro):
 *   origem .... baseUrlOverride  ?? grupo.baseUrl  ?? sysproBaseUrl (legado)
 *   modo ...... useIisOverride   ?? grupo.useIis   ?? sysproUseIis  (legado)
 *   token ..... tokenCifrado     ?? sysproToken    (legado, em claro)
 *
 * A credencial é sempre da empresa (CNPJ). O grupo nunca fornece token.
 */

export interface GrupoSysproConexao {
  id?: string;
  nome?: string;
  baseUrl: string;
  useIis: boolean;
}

export interface EmpresaComConexao {
  id: string;
  sysproBaseUrl?: string | null;
  sysproUseIis?: boolean | null;
  sysproToken?: string | null;
  tokenCifrado?: string | null;
  baseUrlOverride?: string | null;
  useIisOverride?: boolean | null;
  grupo?: GrupoSysproConexao | null;
}

export type FonteConexao = "empresa" | "grupo" | "legado";
export type FonteToken = "cifrado" | "legado" | "ausente";

export interface ConfiguracaoSysproResolvida {
  baseUrl: string;
  useIis: boolean;
  token: string | null;
  fonteConexao: FonteConexao;
  fonteToken: FonteToken;
  /** Diagnóstico: a empresa herda a conexão do grupo. */
  herdaConexao: boolean;
}

function limpar(valor: string | null | undefined): string {
  return String(valor ?? "").trim();
}

export function resolverConexao(empresa: EmpresaComConexao): {
  baseUrl: string;
  useIis: boolean;
  fonte: FonteConexao;
} {
  const overrideUrl = limpar(empresa.baseUrlOverride);
  if (overrideUrl) {
    return { baseUrl: overrideUrl, useIis: Boolean(empresa.useIisOverride ?? empresa.grupo?.useIis ?? empresa.sysproUseIis), fonte: "empresa" };
  }
  const grupoUrl = limpar(empresa.grupo?.baseUrl);
  if (grupoUrl) {
    const useIis = empresa.useIisOverride ?? Boolean(empresa.grupo?.useIis);
    const fonte: FonteConexao = empresa.useIisOverride != null ? "empresa" : "grupo";
    return { baseUrl: grupoUrl, useIis, fonte };
  }
  return { baseUrl: limpar(empresa.sysproBaseUrl), useIis: Boolean(empresa.sysproUseIis), fonte: "legado" };
}

export function resolverConfiguracaoSyspro(
  empresa: EmpresaComConexao,
  chave = process.env.SYSPRO_CREDENTIAL_KEY,
): ConfiguracaoSysproResolvida {
  const conexao = resolverConexao(empresa);

  let token: string | null = null;
  let fonteToken: FonteToken = "ausente";
  const cifrado = limpar(empresa.tokenCifrado);
  if (cifrado && chaveCredencialValida(chave)) {
    try {
      token = decifrarTokenSyspro(cifrado, empresa.id, chave);
      fonteToken = "cifrado";
    } catch {
      // Chave trocada ou envelope inválido: cai para o legado para não derrubar a consulta.
      token = null;
    }
  }
  if (!token) {
    const legado = limpar(empresa.sysproToken);
    if (legado) {
      token = legado;
      fonteToken = "legado";
    }
  }

  return {
    baseUrl: conexao.baseUrl,
    useIis: conexao.useIis,
    token,
    fonteConexao: conexao.fonte,
    fonteToken,
    herdaConexao: conexao.fonte === "grupo",
  };
}
