import { describe, expect, it } from "vitest";
import { cifrarTokenSyspro } from "@/lib/credencial-syspro";
import { resolverConfiguracaoSyspro, resolverConexao, type EmpresaComConexao } from "@/lib/config-syspro";

const CHAVE = "c".repeat(64);
const empresa: EmpresaComConexao = {
  id: "emp-1",
  sysproBaseUrl: "http://legado:1234",
  sysproUseIis: false,
  sysproToken: "token-legado",
  grupo: { id: "grupo-1", nome: "Vitrine", baseUrl: "http://grupo.serveftp.com:1234", useIis: true },
};

describe("resolução da conexão Syspro", () => {
  it("herda origem e modo do grupo", () => {
    expect(resolverConexao(empresa)).toEqual({ baseUrl: "http://grupo.serveftp.com:1234", useIis: true, fonte: "grupo" });
  });

  it("override da empresa vence o grupo", () => {
    expect(resolverConexao({ ...empresa, baseUrlOverride: "http://filial:1234", useIisOverride: false }))
      .toEqual({ baseUrl: "http://filial:1234", useIis: false, fonte: "empresa" });
  });

  it("sem grupo nem override, usa a configuração legada", () => {
    expect(resolverConexao({ id: "e", sysproBaseUrl: "http://legado:1234", sysproUseIis: false }))
      .toEqual({ baseUrl: "http://legado:1234", useIis: false, fonte: "legado" });
  });

  it("usa o token cifrado quando a chave está disponível", () => {
    const cfg = resolverConfiguracaoSyspro({ ...empresa, tokenCifrado: cifrarTokenSyspro("token-cifrado", "emp-1", CHAVE) }, CHAVE);
    expect(cfg.token).toBe("token-cifrado");
    expect(cfg.fonteToken).toBe("cifrado");
    expect(cfg.herdaConexao).toBe(true);
    expect(cfg.fonteConexao).toBe("grupo");
  });

  it("não usa token legado quando o envelope não abre", () => {
    const cfg = resolverConfiguracaoSyspro({ ...empresa, tokenCifrado: cifrarTokenSyspro("x", "outra-empresa", CHAVE) }, CHAVE);
    expect(cfg.token).toBeNull();
    expect(cfg.fonteToken).toBe("invalido");
  });

  it("não usa token legado quando não há chave mestra", () => {
    const cfg = resolverConfiguracaoSyspro({ ...empresa, tokenCifrado: cifrarTokenSyspro("x", "emp-1", CHAVE) }, "");
    expect(cfg.token).toBeNull();
    expect(cfg.fonteToken).toBe("invalido");
  });

  it("sinaliza credencial ausente", () => {
    const cfg = resolverConfiguracaoSyspro({ id: "e", sysproBaseUrl: "http://x:1234" }, CHAVE);
    expect(cfg.token).toBeNull();
    expect(cfg.fonteToken).toBe("ausente");
  });
});
