import { describe, expect, it } from "vitest";
import { cifrarCredencial, decifrarCredencial, validarChaveCredencial } from "./credencial-syspro";

const chave = "ab".repeat(32);
describe("credencial de servidor", () => {
  it("preserva o token e utiliza nonce aleatório", () => {
    const a = cifrarCredencial("token-de-teste", "servidor-a", chave);
    const b = cifrarCredencial("token-de-teste", "servidor-a", chave);
    expect(a).not.toBe(b);
    expect(a).not.toContain("token-de-teste");
    expect(decifrarCredencial(a, "servidor-a", chave)).toBe("token-de-teste");
  });
  it("rejeita chave incorreta e troca de servidor", () => {
    const envelope = cifrarCredencial("token", "a", chave);
    expect(() => decifrarCredencial(envelope, "a", "cd".repeat(32))).toThrow();
    expect(() => decifrarCredencial(envelope, "b", chave)).toThrow();
  });
  it("rejeita adulteração do ciphertext", () => {
    const [versao, iv, tag, dados] = cifrarCredencial("token", "a", chave).split(".");
    const bytes = Buffer.from(dados, "base64url");
    bytes[0] ^= 1;
    expect(() => decifrarCredencial([versao, iv, tag, bytes.toString("base64url")].join("."), "a", chave)).toThrow();
  });
  it("rejeita chave inválida e texto sem envelope", () => {
    expect(() => validarChaveCredencial("curta")).toThrow();
    expect(() => decifrarCredencial("token-antigo", "a", chave)).toThrow();
  });
});
