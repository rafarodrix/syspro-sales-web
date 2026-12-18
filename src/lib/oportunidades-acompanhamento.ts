import { erroPeriodo, type Periodo } from "./periodo";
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

/** Mantém a identidade histórica exata: nunca associa um sinal novo a uma ação antiga automaticamente. */
export type JanelaOportunidade = { periodo: Periodo; anterior?: Periodo };
export function interpretarRecorteOportunidade(recorte: string): JanelaOportunidade | null {
  try {
    const dados: unknown = JSON.parse(recorte);
    if (!Array.isArray(dados) || dados.length !== 4) return null;
    const [inicial, final, ai, af] = dados;
    if (typeof inicial !== "string" || typeof final !== "string") return null;
    const periodo = { inicial, final };
    if (erroPeriodo(periodo)) return null;
    if (ai === null && af === null) return { periodo };
    if (typeof ai !== "string" || typeof af !== "string") return null;
    const anterior = { inicial: ai, final: af };
    return erroPeriodo(anterior) ? null : { periodo, anterior };
  } catch { return null; }
}
export function chaveRecorteOportunidade(janela: JanelaOportunidade): string {
  return JSON.stringify([janela.periodo.inicial, janela.periodo.final, janela.anterior?.inicial ?? null, janela.anterior?.final ?? null]);
}

export type RegistroOportunidade = {
  sinal:string; estado:EstadoOportunidade; observacao:string; versao:number; updatedAt:string; createdAt:string;
  responsavelId:string|null; responsavelNome?:string|null; prazo:string|null; resolvidaEm:string|null;
};
export type RegistroOportunidadeAnterior = RegistroOportunidade & { recorte:string; janela:JanelaOportunidade };
export type EscopoOportunidade = JanelaOportunidade & {empresaId:string};
export const ROTULOS_ESTADO_OPORTUNIDADE: Record<EstadoOportunidade,string> = {
  pendente:"Pendente", "em-analise":"Em análise", "em-tratamento":"Em tratamento", resolvida:"Resolvida",
};
export const ROTULOS_SINAL_OPORTUNIDADE: Record<keyof typeof PERMISSOES_OPORTUNIDADE,string> = {
  "estoque-ruptura":"Ruptura de estoque","estoque-critica":"Cobertura crítica","estoque-excesso":"Excesso de estoque","estoque-parada":"Saldo sem demanda","estoque-sem-base":"Estoque sem base confiável",
  "entregas-atrasadas":"Entregas atrasadas","receber-vencidos":"Recebíveis vencidos","pagar-vencidos":"Obrigações vencidas","clientes-recuperacao":"Recuperação de clientes",
  "comercial-custo-incompleto":"Cobertura de custo incompleta","comercial-produtos-margem-negativa":"Produtos com margem negativa","comercial-alto-volume-baixa-margem":"Alto volume e baixa margem","comercial-clientes-queda":"Clientes em queda","comercial-desconto-sem-retorno":"Desconto sem retorno","comercial-ticket-em-queda":"Ticket em queda","comercial-oportunidade-vendedor":"Oportunidade por vendedor","comercial-classe-a-perda":"Perda na classe A","comercial-renovacao-mix":"Renovação do mix",
};
export function rotuloSinalOportunidade(sinal:string):string {
 return Object.hasOwn(ROTULOS_SINAL_OPORTUNIDADE,sinal) ? ROTULOS_SINAL_OPORTUNIDADE[sinal as keyof typeof ROTULOS_SINAL_OPORTUNIDADE] : sinal;
}
export function dominioSinalOportunidade(sinal:string):string {
 const permissao=permissaoOportunidade(sinal);
 if(permissao==="compras:visualizar")return "Estoque e compras";
 if(permissao==="entregas:visualizar")return "Pedidos e entregas";
 if(sinal.startsWith("receber-"))return "Contas a receber";
 if(sinal.startsWith("pagar-"))return "Contas a pagar";
 return "Comercial";
}
