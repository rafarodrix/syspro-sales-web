import { describe, expect, it } from "vitest";
import { planejarMigracaoServidores } from "./servidor-migracao";

const empresa = (id: string, token: string | null, url = "https://erp.example", iis = false) => ({ id, sysproBaseUrl: url, sysproUseIis: iis, sysproToken: token });

describe("pré-validação da migração de servidores", () => {
  it("agrupa origens equivalentes e mantém modo IIS separado", () => {
    const plano = planejarMigracaoServidores([empresa("a", "secret"), empresa("b", "secret", "https://ERP.example/"), empresa("c", null, "https://erp.example", true)]);
    expect(plano.bloqueada).toBe(false);
    expect(plano.servidores).toHaveLength(2);
    expect(plano.servidores[0].empresas).toEqual(["a", "b"]);
    expect(JSON.stringify(plano)).not.toContain("secret");
  });
  it("bloqueia credenciais divergentes e origens inválidas", () => {
    const plano = planejarMigracaoServidores([empresa("a", "token-a"), empresa("b", "token-b"), empresa("c", null, "https://erp.example/private")]);
    expect(plano.bloqueada).toBe(true);
    expect(plano.invalidas).toEqual(["c"]);
    expect(plano.servidores[0].credencial).toBe("conflito");
    expect(JSON.stringify(plano)).not.toContain("token-a");
  });
  it("exige revisão de autenticação parcial antes da migração", () => {
    expect(planejarMigracaoServidores([empresa("a", "secret"), empresa("b", null)]).bloqueada).toBe(true);
  });
});
