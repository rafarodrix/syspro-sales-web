import { describe, expect, it, vi } from "vitest";
import { executarConsultaSyspro, LIMITE_GLOBAL_SYSPRO, FilaSysproOcupada } from "./syspro-concorrencia";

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

  it("rejeita sobrecarga por origem e recupera capacidade após cancelamento", async () => {
    const g = gate();
    const origem = "https://erp-overload.test";
    const controller = new AbortController();
    const tarefa = vi.fn(() => g.promise);
    const ativas = [executarConsultaSyspro(origem, tarefa), executarConsultaSyspro(origem, tarefa)];
    const espera = Array.from({ length: 32 }, () => executarConsultaSyspro(origem, tarefa, controller.signal));
    const resultados = Promise.allSettled(espera);
    try {
      await expect(executarConsultaSyspro(origem, tarefa)).rejects.toBeInstanceOf(FilaSysproOcupada);
      controller.abort();
      expect((await resultados).every(r => r.status === "rejected")).toBe(true);
      expect(tarefa).toHaveBeenCalledTimes(2);
    } finally {
      controller.abort();
      g.release();
      await Promise.all(ativas);
      await resultados;
    }
    await expect(executarConsultaSyspro(origem, async () => 1)).resolves.toBe(1);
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
