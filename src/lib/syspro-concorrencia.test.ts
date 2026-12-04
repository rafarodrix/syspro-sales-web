import { describe, expect, it, vi } from "vitest";
import { executarConsultaSyspro, LIMITE_GLOBAL_SYSPRO } from "./syspro-concorrencia";

function gate() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

describe("concorrência Syspro", () => {
  it("limita a duas consultas por origem, mesmo com caminhos diferentes", async () => {
    const g = gate();
    const tarefa = vi.fn(() => g.promise);
    const a = executarConsultaSyspro("https://erp-a.test/a", tarefa);
    const b = executarConsultaSyspro("https://erp-a.test/b", tarefa);
    const c = executarConsultaSyspro("https://erp-a.test/c", tarefa);
    expect(tarefa).toHaveBeenCalledTimes(2);
    g.release();
    await Promise.all([a,b,c]);
    expect(tarefa).toHaveBeenCalledTimes(3);
  });

  it("limita consultas simultâneas mesmo entre origens distintas", async () => {
    const g = gate();
    const tarefa = vi.fn(() => g.promise);
    const consultas = Array.from({ length: LIMITE_GLOBAL_SYSPRO + 3 }, (_, i) =>
      executarConsultaSyspro(`https://erp-global-${i}.test`, tarefa));
    try {
      expect(tarefa).toHaveBeenCalledTimes(LIMITE_GLOBAL_SYSPRO);
    } finally {
      g.release();
      await Promise.all(consultas);
    }
    expect(tarefa).toHaveBeenCalledTimes(LIMITE_GLOBAL_SYSPRO + 3);
  });

  it("remove consulta cancelada antes de ocupar uma vaga", async () => {
    const g = gate();
    const a = executarConsultaSyspro("https://erp-b.test", () => g.promise);
    const b = executarConsultaSyspro("https://erp-b.test", () => g.promise);
    const controller = new AbortController();
    const tarefa = vi.fn(async () => 1);
    const c = executarConsultaSyspro("https://erp-b.test", tarefa, controller.signal);
    const resultado = expect(c).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await resultado;
    g.release();
    await Promise.all([a,b]);
    expect(tarefa).not.toHaveBeenCalled();
    await expect(executarConsultaSyspro("https://erp-b.test", tarefa)).resolves.toBe(1);
  });

  it("não bloqueia outra origem e libera vaga após erro", async () => {
    const g = gate();
    const a = executarConsultaSyspro("https://erp-c.test", () => g.promise);
    const b = executarConsultaSyspro("https://erp-c.test", () => g.promise);
    await expect(executarConsultaSyspro("https://erp-d.test", async () => { throw new Error("falha"); })).rejects.toThrow("falha");
    await expect(executarConsultaSyspro("https://erp-d.test", async () => 2)).resolves.toBe(2);
    g.release();
    await Promise.all([a,b]);
  });
});
