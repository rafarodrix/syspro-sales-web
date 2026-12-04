/** Same-origin administrative writes. No automatic retry: mutations may already have committed. */
export async function executarMutacaoAdministrativa(
  url: string,
  options: { method: "POST" | "PATCH" | "DELETE"; body?: string; headers?: HeadersInit },
): Promise<{ ok: true } | { ok: false; error: string | null }> {
  if (!url.startsWith("/api/") || url.includes("\\")) throw new Error("Rota administrativa inválida.");
  try {
    const resposta = await fetch(url, { ...options, cache: "no-store", credentials: "same-origin", redirect: "error" });
    if (resposta.ok) return { ok: true };
    const json: unknown = await resposta.json().catch(() => null);
    const erro = json && typeof json === "object" && "error" in json && typeof json.error === "string" ? json.error : null;
    return { ok: false, error: erro };
  } catch {
    return { ok: false, error: "Não foi possível confirmar a operação. Atualize a listagem antes de tentar novamente." };
  }
}
