import type { Permissao } from "@/lib/role-permissions";
export const ESTADOS_OPORTUNIDADE = ["pendente","em-analise","em-tratamento","resolvida"] as const;
export type EstadoOportunidade = typeof ESTADOS_OPORTUNIDADE[number];
export const PERMISSOES_OPORTUNIDADE = {
  "estoque-ruptura":"compras:visualizar", "estoque-critica":"compras:visualizar", "estoque-excesso":"compras:visualizar", "estoque-parada":"compras:visualizar", "estoque-sem-base":"compras:visualizar",
  "entregas-atrasadas":"entregas:visualizar", "receber-vencidos":"relatorios:visualizar", "pagar-vencidos":"relatorios:visualizar",
  "clientes-recuperacao":"relatorios:visualizar",
  "comercial-custo-incompleto":"relatorios:visualizar","comercial-produtos-margem-negativa":"relatorios:visualizar","comercial-alto-volume-baixa-margem":"relatorios:visualizar","comercial-clientes-queda":"relatorios:visualizar","comercial-desconto-sem-retorno":"relatorios:visualizar","comercial-ticket-em-queda":"relatorios:visualizar","comercial-oportunidade-vendedor":"relatorios:visualizar","comercial-classe-a-perda":"relatorios:visualizar","comercial-renovacao-mix":"relatorios:visualizar",
} as const satisfies Record<string, Permissao>;
export function permissaoOportunidade(id:string): Permissao | null {
  return Object.hasOwn(PERMISSOES_OPORTUNIDADE,id) ? PERMISSOES_OPORTUNIDADE[id as keyof typeof PERMISSOES_OPORTUNIDADE] : null;
}
