import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSAO = "v1";
function chaveCredencial(chave = process.env.SYSPRO_CREDENTIAL_KEY): Buffer {
  if (!chave || !/^[a-fA-F0-9]{64}$/.test(chave)) {
    throw new Error("SYSPRO_CREDENTIAL_KEY deve conter 32 bytes em hexadecimal.");
  }
  return Buffer.from(chave, "hex");
}

function contexto(servidorId: string) {
  if (!servidorId) throw new Error("Identificador do servidor obrigatório.");
  return Buffer.from(JSON.stringify(["syspro-server-token", VERSAO, servidorId]), "utf8");
}

export function cifrarCredencial(token: string, servidorId: string, chave?: string): string {
  if (!token.trim()) throw new Error("Credencial vazia.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", chaveCredencial(chave), iv);
  cipher.setAAD(contexto(servidorId));
  const cifrado = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [VERSAO, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), cifrado.toString("base64url")].join(".");
}

export function decifrarCredencial(envelope: string, servidorId: string, chave?: string): string {
  const partes = envelope.split(".");
  if (partes.length !== 4 || partes[0] !== VERSAO || partes.slice(1).some(p => !/^[A-Za-z0-9_-]+$/.test(p))) {
    throw new Error("Formato de credencial inválido.");
  }
  const [, ivCodificado, tagCodificada, dadosCodificados] = partes;
  const iv = Buffer.from(ivCodificado, "base64url");
  const tag = Buffer.from(tagCodificada, "base64url");
  if (iv.length !== 12 || tag.length !== 16) throw new Error("Formato de credencial inválido.");
  const decipher = createDecipheriv("aes-256-gcm", chaveCredencial(chave), iv);
  decipher.setAAD(contexto(servidorId));
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(Buffer.from(dadosCodificados, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    throw new Error("Não foi possível autenticar a credencial do servidor.");
  }
}

export function validarChaveCredencial(chave?: string): void {
  chaveCredencial(chave);
}
