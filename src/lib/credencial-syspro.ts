import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Credencial Syspro por CNPJ.
 *
 * Regra do produto: a **conexão** (origem/DDNS e modo SysproServer x IIS) é do
 * grupo; a **credencial** é única por empresa (CNPJ). Este módulo só cuida do
 * envelope cifrado — quem resolve a configuração efetiva é `config-syspro.ts`.
 *
 * Envelope: `v1.<iv base64url>.<tag base64url>.<dados base64url>`
 *  - AES-256-GCM, nonce aleatório de 12 bytes, tag de 16 bytes.
 *  - AAD amarrada ao id interno da empresa: copiar o ciphertext de uma empresa
 *    para outra falha na autenticação.
 */

const VERSAO = "v1";
const HEX_32_BYTES = /^[a-fA-F0-9]{64}$/;

function chaveMestra(chave = process.env.SYSPRO_CREDENTIAL_KEY): Buffer {
  if (!chave || !HEX_32_BYTES.test(chave)) {
    throw new Error("SYSPRO_CREDENTIAL_KEY deve conter 32 bytes em hexadecimal (64 caracteres).");
  }
  return Buffer.from(chave, "hex");
}

function contexto(empresaId: string): Buffer {
  if (!empresaId) throw new Error("Identificador da empresa obrigatório para cifrar a credencial.");
  return Buffer.from(JSON.stringify(["syspro-company-token", VERSAO, empresaId]), "utf8");
}

export function chaveCredencialValida(chave = process.env.SYSPRO_CREDENTIAL_KEY): boolean {
  return Boolean(chave && HEX_32_BYTES.test(chave));
}

export function cifrarTokenSyspro(token: string, empresaId: string, chave?: string): string {
  const limpo = token.trim();
  if (!limpo) throw new Error("Credencial vazia.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", chaveMestra(chave), iv);
  cipher.setAAD(contexto(empresaId));
  const dados = Buffer.concat([cipher.update(limpo, "utf8"), cipher.final()]);
  return [VERSAO, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), dados.toString("base64url")].join(".");
}

export function decifrarTokenSyspro(envelope: string, empresaId: string, chave?: string): string {
  const partes = envelope.split(".");
  if (partes.length !== 4 || partes[0] !== VERSAO || partes.slice(1).some((p) => !/^[A-Za-z0-9_-]+$/.test(p))) {
    throw new Error("Formato de credencial inválido.");
  }
  const [, ivTexto, tagTexto, dadosTexto] = partes;
  const iv = Buffer.from(ivTexto, "base64url");
  const tag = Buffer.from(tagTexto, "base64url");
  if (iv.length !== 12 || tag.length !== 16) throw new Error("Formato de credencial inválido.");
  const decipher = createDecipheriv("aes-256-gcm", chaveMestra(chave), iv);
  decipher.setAAD(contexto(empresaId));
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(Buffer.from(dadosTexto, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    throw new Error("Não foi possível autenticar a credencial da empresa.");
  }
}

/** Marca estável para diagnóstico/log — nunca expõe o token. */
export function impressaoDoToken(token: string | null | undefined): string {
  const valor = String(token ?? "").trim();
  return valor ? createHash("sha256").update(valor).digest("hex").slice(0, 12) : "";
}
