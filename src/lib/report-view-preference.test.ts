import { describe,expect,it } from "vitest";
import { chaveVisaoRelatorio,resolverVisaoSalva } from "./report-view-preference";
describe("preferências das visões",()=>{
  it("isola conta, relatório e campo e não usa títulos",()=>{
    const chave=chaveVisaoRelatorio("conta1:curva-abc","dimensao");
    expect(chave).not.toBe(chaveVisaoRelatorio("conta2:curva-abc","dimensao"));
    expect(chave).not.toBe(chaveVisaoRelatorio("conta1:clientes","dimensao"));
    expect(chave).not.toBe(chaveVisaoRelatorio("conta1:curva-abc","detalhamento"));
  });
  it("restaura somente identificadores ainda aceitos",()=>{
    const opcoes=["produto","fornecedor"] as const;
    expect(resolverVisaoSalva("fornecedor",opcoes,"produto")).toBe("fornecedor");
    expect(resolverVisaoSalva("Fornecedores",opcoes,"produto")).toBe("produto");
    expect(resolverVisaoSalva(null,opcoes,"produto")).toBe("produto");
  });
});
