import { registrarEvento } from "./observability";

type Estado = { falhas: number; abertoAte: number; sondagem: boolean; versao: number };
export class CircuitoSysproAberto extends Error {
  constructor() { super("Servidor Syspro temporariamente indisponível. Tente novamente em instantes."); this.name = "CircuitoSysproAberto"; }
}

/** Circuito local por origem. Falhas de configuração, cancelamentos e limites
 * de resposta não devem ser contabilizados como indisponibilidade. */
export class CircuitBreakerSyspro {
  private estados = new Map<string, Estado>();
  constructor(private readonly limite = 3, private readonly esperaMs = 30_000, private readonly agora = Date.now) {}
  indisponivel(origem: string): boolean {
    const estado = this.estados.get(origem);
    return Boolean(estado && (estado.abertoAte > this.agora() || estado.sondagem));
  }
  async executar<T>(origem: string, tarefa: () => Promise<T>, indisponivel: (erro: unknown) => boolean): Promise<T> {
    let estado = this.estados.get(origem);
    if (!estado) {
      estado = { falhas: 0, abertoAte: 0, sondagem: false, versao: 0 };
      this.estados.set(origem, estado);
    }
    if (estado.abertoAte > this.agora() || estado.sondagem) throw new CircuitoSysproAberto();
    const sondagem = estado.abertoAte !== 0;
    if (sondagem) estado.sondagem = true;
    const versao = estado.versao;
    try {
      const resultado = await tarefa();
      if (estado.versao === versao) {
        if (sondagem) registrarEvento("syspro_circuit_closed");
        estado.falhas = 0;
        estado.abertoAte = 0;
        estado.sondagem = false;
      }
      return resultado;
    } catch (erro) {
      if (estado.versao === versao) {
        if (indisponivel(erro)) {
          estado.falhas++;
          if (sondagem || estado.falhas >= this.limite) {
            estado.abertoAte = this.agora() + this.esperaMs;
            estado.versao++;
            estado.sondagem = false;
            registrarEvento("syspro_circuit_open", { cooldownMs: this.esperaMs });
          }
        }
        estado.sondagem = false;
      }
      throw erro;
    }
  }
}
export const circuitoSyspro = new CircuitBreakerSyspro();
