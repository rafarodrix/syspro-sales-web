import { describe, expect, it, vi } from "vitest";
import { CacheConsultaServidor } from "./cache-consulta-servidor";
const criar = () => new CacheConsultaServidor<number[]>({
  dominio: "teste", ttlMs: 45_000, maxEntradas: 2, maxPeso: 4,
  peso: dados => dados.length, erroInvalidacao: () => new Error("invalidado"),
});
describe("cache canônico do servidor", () => {
  it("deduplica consumidores e preserva os demais após cancelamento", async () => {
    const cache = criar();
    let resolve!: (value: number[]) => void;
    const buscar = vi.fn(() => new Promise<number[]>(r => { resolve = r; }));
    const controller = new AbortController();
    const a = cache.consultar("a", buscar, { generation: 0, signal: controller.signal });
    const b = cache.consultar("a", buscar, { generation: 0 });
    const rejeicao = expect(a).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await rejeicao;
    resolve([1]);
    await expect(b).resolves.toEqual([1]);
    expect(buscar).toHaveBeenCalledOnce();
  });
  it("não aceita resultado invalidado nem repovoa cache", async () => {
    const cache = criar();
    let resolve!: (value: number[]) => void;
    const a = cache.consultar("a", () => new Promise<number[]>(r => { resolve = r; }), { generation: 0 });
    const rejeicao = expect(a).rejects.toThrow("invalidado");
    await Promise.resolve();
    cache.invalidar();
    resolve([1]);
    await rejeicao;
    const buscar = vi.fn(async () => [2]);
    await expect(cache.consultar("a", buscar, { generation: 1 })).resolves.toEqual([2]);
    expect(buscar).toHaveBeenCalledOnce();
  });
  it("não guarda falhas nem resultados acima do limite de peso", async () => {
    const cache = criar();
    const buscar = vi.fn().mockRejectedValueOnce(new Error("falha")).mockResolvedValue([1,2,3,4,5]);
    await expect(cache.consultar("a", buscar, { generation: 0 })).rejects.toThrow("falha");
    await cache.consultar("a", buscar, { generation: 0 });
    await cache.consultar("a", buscar, { generation: 0 });
    expect(buscar).toHaveBeenCalledTimes(3);
  });
  it("expira resultados e elimina a entrada menos recentemente utilizada", async () => {
    const cache = criar();
    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    try {
      const buscar = vi.fn(async () => [1]);
      await cache.consultar("a", buscar, { generation: 0 });
      await cache.consultar("b", buscar, { generation: 0 });
      await cache.consultar("a", buscar, { generation: 0 });
      await cache.consultar("c", buscar, { generation: 0 });
      await cache.consultar("b", buscar, { generation: 0 });
      expect(buscar).toHaveBeenCalledTimes(4);
      clock.mockReturnValue(46_000);
      await cache.consultar("b", buscar, { generation: 0 });
      expect(buscar).toHaveBeenCalledTimes(5);
    } finally { clock.mockRestore(); }
  });
});
