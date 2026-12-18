/** Escalas de exibição: nunca modificam os dados ou o conjunto exportado. */
export const valorObservado = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function escalaLinear(valores: readonly (number | null | undefined)[], inteiro = false) {
  let minimo = 0, maximo = 0;
  for (const valor of valores) {
    if (!valorObservado(valor)) continue;
    minimo = Math.min(minimo, valor);
    maximo = Math.max(maximo, valor);
  }
  const amplitude = maximo - minimo;
  if (amplitude === 0 || !Number.isFinite(amplitude)) return { minimo: 0, maximo: 4, marcas: [0, 1, 2, 3, 4] };
  const alvo = Math.max(amplitude / 4, inteiro ? 1 : 0.01);
  const potencia = 10 ** Math.floor(Math.log10(alvo));
  const passo = ([1, 2, 5, 10] as const).map(n => n * potencia).find(n => n >= alvo) ?? 10 * potencia;
  const inferior = Math.floor(minimo / passo);
  const superior = Math.max(inferior + 1, Math.ceil(maximo / passo));
  const marcas = Array.from({ length: superior - inferior + 1 }, (_, i) => (inferior + i) * passo);
  return { minimo: marcas[0], maximo: marcas[marcas.length - 1], marcas };
}
export function posicaoDia(indice: number, total: number) {
  return total <= 1 ? 50 : 2 + (indice / (total - 1)) * 96;
}
export function diaMaisProximo(percentual: number, total: number) {
  if (total <= 1) return 0;
  return Math.max(0, Math.min(total - 1, Math.round((percentual - 2) / 96 * (total - 1))));
}
export function indicesDeEixo(total: number, limite: number): number[] {
  if (total <= 0) return [];
  const n = Math.min(total, Math.max(2, limite));
  if (n === 1) return [0];
  return Array.from({ length: n }, (_, i) => Math.round(i / (n - 1) * (total - 1)));
}
export function caminhoLinear(pontos: readonly {x:number; y:number|null}[]): string {
  let anterior = false;
  return pontos.map(p => {
    if (!valorObservado(p.y)) { anterior = false; return ""; }
    const comando = anterior ? "L" : "M";
    anterior = true;
    return `${comando} ${p.x},${p.y}`;
  }).filter(Boolean).join(" ");
}
const compactador = new Intl.NumberFormat("pt-BR", { notation:"compact", maximumFractionDigits:2 });
export function rotuloEixo(valor:number) { return compactador.format(valor); }
