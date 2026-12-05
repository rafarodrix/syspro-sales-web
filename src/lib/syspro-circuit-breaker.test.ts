import { describe, expect, it, vi } from "vitest";
import { CircuitBreakerSyspro, CircuitoSysproAberto } from "./syspro-circuit-breaker";
const falha = new Error("offline");
const indisponivel = (erro: unknown) => erro === falha;
describe("circuit breaker por origem", () => {
  it("abre após três falhas, bloqueia e recupera com uma única sondagem", async () => {
    let agora = 1000;
    const circuito = new CircuitBreakerSyspro(3, 30_000, () => agora);
    const consultar = vi.fn(async () => { throw falha; });
    for (let i = 0; i < 3; i++) await expect(circuito.executar("a", consultar, indisponivel)).rejects.toBe(falha);
    await expect(circuito.executar("a", consultar, indisponivel)).rejects.toBeInstanceOf(CircuitoSysproAberto);
    expect(consultar).toHaveBeenCalledTimes(3);
    await expect(circuito.executar("b", async () => 2, indisponivel)).resolves.toBe(2);
    agora += 30_000;
    let resolver!: (valor: number) => void;
    const sondagem = circuito.executar("a", () => new Promise<number>(r => { resolver = r; }), indisponivel);
    await expect(circuito.executar("a", consultar, indisponivel)).rejects.toBeInstanceOf(CircuitoSysproAberto);
    resolver(1);
    await expect(sondagem).resolves.toBe(1);
    await expect(circuito.executar("a", async () => 3, indisponivel)).resolves.toBe(3);
  });
  it("ignora erros que não indicam indisponibilidade", async () => {
    const circuito = new CircuitBreakerSyspro();
    const erro = new Error("401");
    for (let i = 0; i < 5; i++) await expect(circuito.executar("a", async () => { throw erro; }, indisponivel)).rejects.toBe(erro);
    await expect(circuito.executar("a", async () => 1, indisponivel)).resolves.toBe(1);
  });
  it("não permite que sucesso anterior à abertura feche o circuito", async () => {
    const circuito = new CircuitBreakerSyspro(1);
    let resolver!: (valor: number) => void;
    const antiga = circuito.executar("a", () => new Promise<number>(r => { resolver = r; }), indisponivel);
    await expect(circuito.executar("a", async () => { throw falha; }, indisponivel)).rejects.toBe(falha);
    resolver(1);
    await antiga;
    await expect(circuito.executar("a", async () => 2, indisponivel)).rejects.toBeInstanceOf(CircuitoSysproAberto);
  });
  it("reabre quando a sondagem falha e permite nova recuperação após cooldown", async () => {
    let agora = 1000;
    const circuito = new CircuitBreakerSyspro(1, 30_000, () => agora);
    const consultar = async () => { throw falha; };
    await expect(circuito.executar("a", consultar, indisponivel)).rejects.toBe(falha);
    agora += 30_000;
    await expect(circuito.executar("a", consultar, indisponivel)).rejects.toBe(falha);
    await expect(circuito.executar("a", consultar, indisponivel)).rejects.toBeInstanceOf(CircuitoSysproAberto);
    agora += 30_000;
    await expect(circuito.executar("a", async () => 1, indisponivel)).resolves.toBe(1);
  });
});
