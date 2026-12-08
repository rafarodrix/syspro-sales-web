import { describe, expect, it } from "vitest";
import { cifrarTokenSyspro, decifrarTokenSyspro, chaveCredencialValida, impressaoDoToken } from "@/lib/credencial-syspro";

const CHAVE = "a".repeat(64);
const OUTRA = "b".repeat(64);

describe("credencial Syspro por CNPJ", () => {
  it("cifra e decifra o token da empresa", () => {
    const envelope = cifrarTokenSyspro("token-secreto", "empresa-1", CHAVE);
    expect(envelope.startsWith("v1.")).toBe(true);
    expect(envelope).not.toContain("token-secreto");
    expect(decifrarTokenSyspro(envelope, "empresa-1", CHAVE)).toBe("token-secreto");
  });

  it("não decifra com a empresa errada (AAD amarrada ao CNPJ)", () => {
    const envelope = cifrarTokenSyspro("token-secreto", "empresa-1", CHAVE);
    expect(() => decifrarTokenSyspro(envelope, "empresa-2", CHAVE)).toThrow(/autenticar/i);
  });

  it("não decifra com outra chave mestra", () => {
    const envelope = cifrarTokenSyspro("token-secreto", "empresa-1", CHAVE);
    expect(() => decifrarTokenSyspro(envelope, "empresa-1", OUTRA)).toThrow(/autenticar/i);
  });

  it("gera nonce diferente a cada cifragem", () => {
    expect(cifrarTokenSyspro("x", "e", CHAVE)).not.toBe(cifrarTokenSyspro("x", "e", CHAVE));
  });

  it("rejeita envelope inválido e chave fora do padrão", () => {
    expect(() => decifrarTokenSyspro("v1.abc", "e", CHAVE)).toThrow(/Formato/i);
    expect(chaveCredencialValida("curta")).toBe(false);
    expect(chaveCredencialValida(CHAVE)).toBe(true);
    expect(() => cifrarTokenSyspro("x", "e", "curta")).toThrow(/32 bytes/i);
  });

  it("exige identificador da empresa", () => {
    expect(() => cifrarTokenSyspro("x", "", CHAVE)).toThrow(/Identificador/i);
  });

  it("impressão do token não expõe o valor", () => {
    const marca = impressaoDoToken("token-secreto");
    expect(marca).toHaveLength(12);
    expect(marca).not.toContain("token");
  });
});
