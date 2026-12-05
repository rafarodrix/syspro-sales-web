import { aguardarConsulta } from "./consulta-compartilhada";
import { registrarEvento } from "./observability";

type Entrada<T> = { data: T; timestamp: number; peso: number };

/** Cache local de resultados já autorizados e filtrados pelo domínio.
 * Não utilizar para respostas brutas de múltiplas empresas.
 */
export class CacheConsultaServidor<T> {
  private cache = new Map<string, Entrada<T>>();
  private emVoo = new Map<string, Promise<T>>();
  private geracao = 0;

  constructor(private readonly politica: {
    dominio: string; ttlMs: number; maxEntradas: number; maxPeso: number;
    peso: (data: T) => number; erroInvalidacao: () => Error;
  }) {}

  get generation() { return this.geracao; }

  invalidar() {
    this.geracao++;
    this.cache.clear();
    this.emVoo.clear();
  }

  private limpar() {
    const agora = Date.now();
    for (const [chave, entrada] of this.cache) {
      if (agora - entrada.timestamp >= this.politica.ttlMs) this.cache.delete(chave);
    }
    let peso = Array.from(this.cache.values()).reduce((total, item) => total + item.peso, 0);
    for (const [chave, entrada] of this.cache) {
      if (this.cache.size <= this.politica.maxEntradas && peso <= this.politica.maxPeso) break;
      this.cache.delete(chave);
      peso -= entrada.peso;
    }
  }

  consultar(chave: string, buscar: () => Promise<T>, opcoes: {
    signal?: AbortSignal; forcar?: boolean; generation: number;
  }): Promise<T> {
    opcoes.signal?.throwIfAborted();
    if (opcoes.generation !== this.geracao) return Promise.reject(this.politica.erroInvalidacao());
    this.limpar();
    const campos = { dominio: this.politica.dominio };
    const entrada = this.cache.get(chave);
    if (!opcoes.forcar && entrada) {
      this.cache.delete(chave);
      this.cache.set(chave, entrada);
      registrarEvento("syspro_cache_hit", campos);
      return Promise.resolve(entrada.data);
    }
    const existente = this.emVoo.get(chave);
    if (!opcoes.forcar && existente) {
      registrarEvento("syspro_inflight_join", campos);
      return aguardarConsulta(existente, opcoes.signal);
    }
    if (opcoes.forcar) this.cache.delete(chave);
    registrarEvento("syspro_cache_miss", campos);
    const geracao = this.geracao;
    const promessa = Promise.resolve().then(buscar).then(data => {
      if (geracao !== this.geracao) throw this.politica.erroInvalidacao();
      if (this.emVoo.get(chave) === promessa) {
        const peso = this.politica.peso(data);
        if (peso <= this.politica.maxPeso) this.cache.set(chave, { data, timestamp: Date.now(), peso });
        this.limpar();
      }
      return data;
    }).finally(() => {
      if (this.emVoo.get(chave) === promessa) this.emVoo.delete(chave);
    });
    this.emVoo.set(chave, promessa);
    return aguardarConsulta(promessa, opcoes.signal);
  }
}
