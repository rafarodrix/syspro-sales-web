import { z } from "zod";

/** Personal presentation and explicitly scoped report selections, never results or customer data. */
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

const scopedPrefix = "presentation:v1:scope:";
const comparativeFields = {
  clientes: ["cliente"], vendedores: ["vendedor"], fornecedores: ["fornecedor"],
  departamentos: ["marca", "departamento", "produto"], margens: ["produto"],
  geografico: ["uf", "cidade"], financeiro: ["pagamento", "documento"],
} as const;
const compareSchema = z.object({
  ordenacao: z.enum(["impacto", "crescimento", "queda", "participacao", "faturamento"]),
  metrica: z.enum(["faturamento", "quantidade", "pedidos", "ticket", "lucro", "margem", "cobertura"]),
}).strict();
const participantesSchema = z.object({
  produtos: z.array(z.string().min(1).max(512)).max(100),
  departamentos: z.array(z.string().min(1).max(256)).max(100),
  agrupamento: z.enum(["cliente", "dia", "mes", "detalhado"]),
}).strict();
const scopedKeySchema = z.tuple([
  z.string().max(100),
  z.array(z.string().regex(/^[A-Za-z0-9_-]{1,80}$/)).min(1).max(100),
]);
function validScopedField(field: string): boolean {
  if (field === "curva-abc:xyz" || field === "departamentos:participantes") return true;
  const [report, type, dimension, extra] = field.split(":");
  return type === "comparativo" && extra === undefined && Object.hasOwn(comparativeFields, report) &&
    (comparativeFields[report as keyof typeof comparativeFields] as readonly string[]).includes(dimension);
}

/** Chave canônica por conjunto de empresas, sem depender de nome/CNPJ exibido. */
export function scopedPresentationKey(scope: string, userId: string, field: string, companies: readonly string[]): string | null {
  if (!scope.startsWith(userId + ":")) return null;
  const candidate = scope.slice(userId.length + 1) + ":" + field;
  const parsed = scopedKeySchema.safeParse([candidate, [...new Set(companies)].sort()]);
  return parsed.success && validScopedField(candidate) ? scopedPrefix + JSON.stringify(parsed.data) : null;
}

export function parseScopedPresentationKey(key: string) {
  if (!key.startsWith(scopedPrefix) || key.length > 9_000) return null;
  try {
    const parsed = scopedKeySchema.safeParse(JSON.parse(key.slice(scopedPrefix.length)));
    if (!parsed.success) return null;
    const [field, companies] = parsed.data;
    if (!validScopedField(field) || JSON.stringify([field, [...new Set(companies)].sort()]) !== key.slice(scopedPrefix.length)) return null;
    return { field, companies };
  } catch { return null; }
}

export type ParticipantesPresentation = z.infer<typeof participantesSchema>;
export const PARTICIPANTES_PADRAO: ParticipantesPresentation = { produtos: [], departamentos: [], agrupamento: "detalhado" };
export function readParticipantesPresentation(value: string | null): ParticipantesPresentation {
  try {
    const p = JSON.parse(value ?? "null");
    if (!p || typeof p !== "object") return PARTICIPANTES_PADRAO;
    const strings = (v: unknown): string[] => Array.isArray(v) ? [...new Set(v.filter((item): item is string => typeof item === "string" && item.length > 0))] : [];
    const agrupamento = participantesSchema.shape.agrupamento.safeParse(p.agrupamento);
    return { produtos: strings(p.produtos), departamentos: strings(p.departamentos), agrupamento: agrupamento.success ? agrupamento.data : PARTICIPANTES_PADRAO.agrupamento };
  } catch { return PARTICIPANTES_PADRAO; }
}

export const DASHBOARD_PRESENTATION_KEY = "presentation:v1:dashboard";
export function reportPresentationKey(scope: string, userId: string, field: string): string | null {
  const prefix = userId + ":";
  if (!scope.startsWith(prefix)) return null;
  const id = scope.slice(prefix.length) + ":" + field;
  return Object.hasOwn(views, id) ? "presentation:v1:report:" + id : null;
}

export function validPresentationKey(key: string): boolean {
  return key === DASHBOARD_PRESENTATION_KEY || parseScopedPresentationKey(key) !== null ||
    (key.startsWith("presentation:v1:report:") && Object.hasOwn(views, key.slice("presentation:v1:report:".length)));
}

export function normalizePresentationValue(key: string, value: unknown): string | null {
  if (typeof value !== "string" || value.length > 96_000 || !validPresentationKey(key)) return null;
  const scoped = parseScopedPresentationKey(key);
  if (scoped) {
    if (scoped.field === "curva-abc:xyz") return ["8","12","26"].includes(value) ? value : null;
    try {
      const data: unknown = JSON.parse(value);
      if (scoped.field === "departamentos:participantes") {
        const parsed = participantesSchema.safeParse(data);
        if (!parsed.success) return null;
        // Product identity must belong to a company in the exact authorized scope.
        if (parsed.data.produtos.some(id => {
          try {
            const identity: unknown = JSON.parse(id);
            return !Array.isArray(identity) || identity.length !== 3 || !identity.every(v => typeof v === "string") || !scoped.companies.includes(identity[0]);
          } catch { return true; }
        })) return null;
        return JSON.stringify({ ...parsed.data, produtos: [...new Set(parsed.data.produtos)].sort(), departamentos: [...new Set(parsed.data.departamentos)].sort() });
      }
      const parsed = compareSchema.safeParse(data);
      return parsed.success ? JSON.stringify(parsed.data) : null;
    } catch { return null; }
  }
  if (value.length > 512) return null;
  if (key === DASHBOARD_PRESENTATION_KEY) {
    try {
      const parsed = dashboardSchema.safeParse(JSON.parse(value));
      return parsed.success ? JSON.stringify(parsed.data) : null;
    } catch { return null; }
  }
  const options: readonly string[] = views[key.slice("presentation:v1:report:".length) as keyof typeof views];
  return options.includes(value) ? value : null;
}
