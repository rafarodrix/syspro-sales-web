/** Serializes pending operations for the same identity; idle entries are removed. */
export class PreferenceQueue {
  private readonly pendentes = new Map<string, Promise<void>>();

  aguardar(chave: string): Promise<void> {
    return this.pendentes.get(chave) ?? Promise.resolve();
  }

  executar<T>(chave: string, operacao: () => Promise<T>): Promise<T> {
    const resultado = this.aguardar(chave).then(operacao);
    const fim = resultado.then(() => undefined, () => undefined);
    this.pendentes.set(chave, fim);
    void fim.then(() => {
      if (this.pendentes.get(chave) === fim) this.pendentes.delete(chave);
    });
    return resultado;
  }
}
