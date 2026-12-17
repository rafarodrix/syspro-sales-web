import { z } from "zod";
import { OPCOES_PAGINACAO } from "./pagination";

const idColuna = z.string().min(1).max(120);
export const chaveTabelaSchema = z.string().min(1).max(300);
// O formato histórico sem versão explícita equivale à v1. A escrita mantém
// a representação v1 legível pela versão anterior; versões futuras serão migradas explicitamente.
export const VERSAO_PREFERENCIA_TABELA = 1 as const;
export const configuracaoTabelaSchema = z.object({
  schemaVersion: z.literal(VERSAO_PREFERENCIA_TABELA).optional(),
  sort: z.object({ id: idColuna, descending: z.boolean() }).nullable(),
  size: z.number().int().refine(n => OPCOES_PAGINACAO.some(v => v === n)),
  modoVisualizacao: z.enum(["tabela", "lista"]).optional(),
  density: z.enum(["compacta", "confortavel"]),
  hiddenColumnIds: z.array(idColuna).max(200),
  ordemColunas: z.array(idColuna).max(200),
  larguras: z.record(idColuna, z.number().int().min(80).max(720)).refine(v => Object.keys(v).length <= 200),
}).strict();
export type ConfiguracaoTabela = z.infer<typeof configuracaoTabelaSchema>;

export function serializarPreferenciaTabela(config: ConfiguracaoTabela): string {
  const dados = configuracaoTabelaSchema.parse(config);
  const { schemaVersion: _versao, ...compat } = dados;
  void _versao;
  return JSON.stringify(compat);
}
export const camposPreferenciaTabela = ["sort", "size", "modoVisualizacao", "density", "hiddenColumnIds", "ordemColunas", "larguras"] as const;
export type CampoPreferenciaTabela = typeof camposPreferenciaTabela[number];
export const camposPreferenciaSchema = z.array(z.enum(camposPreferenciaTabela)).min(1).max(camposPreferenciaTabela.length).refine(campos => new Set(campos).size === campos.length);
export function camposAlteradosPreferencia(base: ConfiguracaoTabela | null, proxima: ConfiguracaoTabela): CampoPreferenciaTabela[] {
  return camposPreferenciaTabela.filter(campo => !base || JSON.stringify(base[campo]) !== JSON.stringify(proxima[campo]));
}
