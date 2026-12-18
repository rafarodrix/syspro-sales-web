import { z } from "zod";

/** Personal presentation only; no report filters, entities or business data. */
const views = {
  "curva-abc:dimensao": ["produto", "fornecedor", "xyz"],
  "curva-abc:detalhamento": ["analitico", "sintetico"],
  "clientes:dimensao": ["sintetico", "analitico", "frequencia", "rfm", "mix"],
  "departamentos:dimensao": ["departamentos", "sintetico", "analitico", "marcas"],
  "vendedores:dimensao": ["sintetico", "produtos", "analitico", "mix"],
  "fornecedores:dimensao": ["carteira", "itens", "mix"],
  "geografico:dimensao": ["uf", "cidade", "analitico", "mix"],
  "financeiro:dimensao": ["pagamento", "documento", "mix"],
  "margens:dimensao": ["produto", "faixa"],
  "sazonalidade:agrupamento": ["dia", "dia-semana", "quinzena", "mes"],
} as const;

const dashboardSchema = z.object({
  metrica: z.enum(["faturamento", "notas", "ticket"]),
  metricaProdutos: z.enum(["faturamento", "lucro"]),
  metricaRentabilidade: z.enum(["lucro", "margem"]),
  diagnosticoAberto: z.boolean(),
  mostrarRankings: z.boolean(),
}).strict();

export const DASHBOARD_PRESENTATION_KEY = "presentation:v1:dashboard";
export function reportPresentationKey(scope: string, userId: string, field: string): string | null {
  const prefix = userId + ":";
  if (!scope.startsWith(prefix)) return null;
  const id = scope.slice(prefix.length) + ":" + field;
  return Object.hasOwn(views, id) ? "presentation:v1:report:" + id : null;
}

export function validPresentationKey(key: string): boolean {
  return key === DASHBOARD_PRESENTATION_KEY ||
    (key.startsWith("presentation:v1:report:") && Object.hasOwn(views, key.slice("presentation:v1:report:".length)));
}

export function normalizePresentationValue(key: string, value: unknown): string | null {
  if (typeof value !== "string" || value.length > 512 || !validPresentationKey(key)) return null;
  if (key === DASHBOARD_PRESENTATION_KEY) {
    try {
      const parsed = dashboardSchema.safeParse(JSON.parse(value));
      return parsed.success ? JSON.stringify(parsed.data) : null;
    } catch { return null; }
  }
  const options: readonly string[] = views[key.slice("presentation:v1:report:".length) as keyof typeof views];
  return options.includes(value) ? value : null;
}
