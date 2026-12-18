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
  it("aborta a origem quando o último consumidor cancela e permite nova consulta", async () => {
    const cache = criar();
    const consumidor = new AbortController();
    let origem!: AbortSignal;
    let resolver!: (value: number[]) => void;
    const buscar = vi.fn((signal: AbortSignal) => {
      origem = signal;
      return new Promise<number[]>(resolve => { resolver = resolve; });
    });
    const a = cache.consultar("a", buscar, { generation: 0, signal: consumidor.signal });
    const rejeicao = expect(a).rejects.toMatchObject({ name: "AbortError" });
    await Promise.resolve();
    consumidor.abort();
    await rejeicao;
    expect(origem.aborted).toBe(true);
    const nova = vi.fn(async () => [2]);
    await expect(cache.consultar("a", nova, { generation: 0 })).resolves.toEqual([2]);
    resolver([1]);
    await expect(cache.consultar("a", nova, { generation: 0 })).resolves.toEqual([2]);
    expect(nova).toHaveBeenCalledOnce();
  });
  it("deduplica duas atualizações forçadas concorrentes da mesma chave", async () => {
    const cache = criar();
    let resolver!: (v: number[]) => void;
    const buscar = vi.fn(() => new Promise<number[]>(r=>{resolver=r;}));
    const a=cache.consultar("a",buscar,{generation:0,forcar:true});
    const b=cache.consultar("a",buscar,{generation:0,forcar:true});
    const c=cache.consultar("a",buscar,{generation:0});
    await Promise.resolve();
    resolver([8]);
    await expect(Promise.all([a,b,c])).resolves.toEqual([[8],[8],[8]]);
    expect(buscar).toHaveBeenCalledOnce();
  });
  it("invalida também operações substituídas por atualização forçada", async () => {
    const cache = criar();
    const sinais: AbortSignal[] = [];
    const buscar = (signal: AbortSignal) => {
      sinais.push(signal);
      return new Promise<number[]>((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
    };
    const a = cache.consultar("a", buscar, { generation: 0 });
    const b = cache.consultar("a", buscar, { generation: 0, forcar: true });
    const rejeicoes = Promise.all([
      expect(a).rejects.toThrow("invalidado"),
      expect(b).rejects.toThrow("invalidado"),
    ]);
    await Promise.resolve();
    cache.invalidar();
    await rejeicoes;
    expect(sinais).toHaveLength(2);
    expect(sinais.every(signal => signal.aborted)).toBe(true);
  });
  it("limita trabalho ativo mesmo após invalidação e preserva deduplicação", async () => {
    const cache = new CacheConsultaServidor<number[]>({
      dominio: "teste", ttlMs: 1000, maxEntradas: 2, maxPeso: 4, maxEmVoo: 1,
      peso: dados => dados.length, erroInvalidacao: () => new Error("invalidado"),
    });
    let resolver!: (value: number[]) => void;
    const buscar = vi.fn(() => new Promise<number[]>(resolve => { resolver = resolve; }));
    const a = cache.consultar("a", buscar, { generation: 0 });
    const b = cache.consultar("a", buscar, { generation: 0 });
    const rejeicoes = Promise.all([expect(a).rejects.toThrow("invalidado"), expect(b).rejects.toThrow("invalidado")]);
    await Promise.resolve();
    await expect(cache.consultar("b", buscar, { generation: 0 })).rejects.toThrow("Limite");
    cache.invalidar();
    await rejeicoes;
    await expect(cache.consultar("b", buscar, { generation: 1 })).rejects.toThrow("Limite");
    expect(buscar).toHaveBeenCalledOnce();
    resolver([1]);
    const nova = vi.fn(async () => [2]);
    await vi.waitFor(async () => {
      await expect(cache.consultar("b", nova, { generation: 1 })).resolves.toEqual([2]);
    });
    expect(nova).toHaveBeenCalledOnce();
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
  it("limita peso agregado mesmo quando o número de entradas cabe na política", async () => {
    const cache=criar();
    const buscar=vi.fn(async()=>[1,2,3]);
    await cache.consultar("a",buscar,{generation:0});
    await cache.consultar("b",buscar,{generation:0});
    await cache.consultar("b",buscar,{generation:0});
    await cache.consultar("a",buscar,{generation:0});
    expect(buscar).toHaveBeenCalledTimes(3);
  });

});
