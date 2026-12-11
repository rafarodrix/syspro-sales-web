import { describe, expect, it } from "vitest";
import { PreferenceQueue } from "./preference-queue";

describe("fila de preferências", () => {
  it("serializa operações da mesma tabela mesmo após remontagem", async () => {
    const fila = new PreferenceQueue();
    const eventos: string[] = [];
    let liberar!: () => void;
    const bloqueio = new Promise<void>(resolve => { liberar = resolve; });
    const primeira = fila.executar("usuario:tabela", async () => {
      eventos.push("inicio"); await bloqueio; eventos.push("fim");
    });
    const segunda = fila.executar("usuario:tabela", async () => { eventos.push("leitura"); });
    await Promise.resolve();
    expect(eventos).toEqual(["inicio"]);
    liberar();
    await Promise.all([primeira, segunda]);
    expect(eventos).toEqual(["inicio", "fim", "leitura"]);
  });
  it("não bloqueia outra conta ou tabela", async () => {
    const fila = new PreferenceQueue();
    let liberar!: () => void;
    const bloqueio = new Promise<void>(resolve => { liberar = resolve; });
    const primeira = fila.executar("a", () => bloqueio);
    expect(await fila.executar("b", async () => 42)).toBe(42);
    liberar();
    await primeira;
  });
  it("permite nova tentativa após falha", async () => {
    const fila = new PreferenceQueue();
    await expect(fila.executar("a", async () => { throw new Error("falha"); })).rejects.toThrow("falha");
    expect(await fila.executar("a", async () => true)).toBe(true);
    await fila.aguardar("a");
  });
});
