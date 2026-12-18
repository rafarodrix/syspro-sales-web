import { aguardarConsulta } from "./consulta-compartilhada";
import { medirOperacao, registrarEvento } from "./observability";

type Voo<T> = {
  controller: AbortController;
  promessa: Promise<T>;
  consumidores: number;
  concluido: boolean;
  forcar: boolean;
};

type Entrada<T> = { data: T; timestamp: number; peso: number };
type EstadoCache = { entradas: number; peso: number; expiradas: number; removidasPorLimite: number };

/** Cache local de resultados já autorizados e filtrados pelo domínio.
 * Não utilizar para respostas brutas de múltiplas empresas.
 */
export class CacheConsultaServidor<T> {
  private cache = new Map<string, Entrada<T>>();
  private emVoo = new Map<string, Voo<T>>();
  private ativos = new Set<Voo<T>>();
  private geracao = 0;

  constructor(private readonly politica: {
    dominio: string; ttlMs: number; maxEntradas: number; maxPeso: number;
    peso: (data: T) => number; erroInvalidacao: () => Error;
    maxEmVoo?: number; erroSobrecarga?: () => Error;
  }) {}

  get generation() { return this.geracao; }

  invalidar() {
    this.geracao++;
    this.cache.clear();
    this.emVoo.clear();
    for (const voo of this.ativos) voo.controller.abort(this.politica.erroInvalidacao());
    // A vaga permanece ocupada até a operação realmente terminar.
  }

  private limpar(): EstadoCache {
    const agora = Date.now();
    let peso = 0, expiradas = 0, removidasPorLimite = 0;
    for (const [chave, entrada] of this.cache) {
      if (agora - entrada.timestamp >= this.politica.ttlMs) {
        this.cache.delete(chave);
        expiradas++;
      } else peso += entrada.peso;
    }
    for (const [chave, entrada] of this.cache) {
      if (this.cache.size <= this.politica.maxEntradas && peso <= this.politica.maxPeso) break;
      this.cache.delete(chave);
      peso -= entrada.peso;
      removidasPorLimite++;
    }
    return { entradas: this.cache.size, peso, expiradas, removidasPorLimite };
  }

  private registrarEstado(estado: EstadoCache) {
    registrarEvento("syspro_cache_state", {
      dominio: this.politica.dominio, ...estado,
      ativos: this.ativos.size,
      // RSS é do processo inteiro, não o tamanho em bytes deste cache.
      rssBytes: process.memoryUsage.rss(),
    });
  }

  private acompanhar(chave: string, voo: Voo<T>, signal?: AbortSignal): Promise<T> {
    voo.consumidores++;
    const espera = signal ? AbortSignal.any([signal, voo.controller.signal]) : voo.controller.signal;
    return aguardarConsulta(voo.promessa, espera).finally(() => {
      voo.consumidores--;
      if (!voo.concluido && voo.consumidores === 0 && !voo.controller.signal.aborted) {
        if (this.emVoo.get(chave) === voo) this.emVoo.delete(chave);
        voo.controller.abort(new DOMException("Consulta sem consumidores ativos.", "AbortError"));
        registrarEvento("syspro_inflight_abandoned", { dominio: this.politica.dominio });
      }
    });
  }

  consultar(chave: string, buscar: (signal: AbortSignal) => Promise<T>, opcoes: {
    signal?: AbortSignal; forcar?: boolean; generation: number;
  }): Promise<T> {
    opcoes.signal?.throwIfAborted();
    if (opcoes.generation !== this.geracao) return Promise.reject(this.politica.erroInvalidacao());
    const estado = this.limpar();
    if (estado.expiradas || estado.removidasPorLimite) this.registrarEstado(estado);
    const campos = { dominio: this.politica.dominio };
    const entrada = this.cache.get(chave);
    if (!opcoes.forcar && entrada) {
      this.cache.delete(chave);
      this.cache.set(chave, entrada);
      registrarEvento("syspro_cache_hit", campos);
      return Promise.resolve(entrada.data);
    }
    const existente = this.emVoo.get(chave);
    if (existente && (!opcoes.forcar || existente.forcar)) {
      registrarEvento("syspro_inflight_join", campos);
      return this.acompanhar(chave, existente, opcoes.signal);
    }
    if (this.ativos.size >= (this.politica.maxEmVoo ?? 64)) {
      registrarEvento("syspro_cache_overload", { ...campos, ativos: this.ativos.size });
      return Promise.reject(this.politica.erroSobrecarga?.() ?? new Error("Limite de consultas simultâneas atingido."));
    }
    if (opcoes.forcar) this.cache.delete(chave);
    registrarEvento("syspro_cache_miss", campos);
    const geracao = this.geracao;
    const controller = new AbortController();
    const voo: Voo<T> = {
      controller, consumidores: 0, concluido: false, forcar: Boolean(opcoes.forcar),
      promessa: Promise.resolve().then(() => {
        controller.signal.throwIfAborted();
        return medirOperacao("syspro_cache_load", campos, () => buscar(controller.signal));
      }).then(data => {
        if (geracao !== this.geracao) throw this.politica.erroInvalidacao();
        controller.signal.throwIfAborted();
        if (this.emVoo.get(chave) === voo) {
          const peso = this.politica.peso(data);
          if (Number.isFinite(peso) && peso >= 0 && peso <= this.politica.maxPeso) this.cache.set(chave, { data, timestamp: Date.now(), peso });
          this.registrarEstado(this.limpar());
        }
        return data;
      }).finally(() => {
        voo.concluido = true;
        this.ativos.delete(voo);
        if (this.emVoo.get(chave) === voo) this.emVoo.delete(chave);
      }),
    };
    this.ativos.add(voo);
    this.emVoo.set(chave, voo);
    return this.acompanhar(chave, voo, opcoes.signal);
  }
}
