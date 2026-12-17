import { z } from "zod";
import { OPCOES_PAGINACAO } from "./pagination";

const idColuna = z.string().min(1).max(120);
export const chaveTabelaSchema = z.string().min(1).max(300);
export const configuracaoTabelaSchema = z.object({
  sort: z.object({ id: idColuna, descending: z.boolean() }).nullable(),
  size: z.number().int().refine(n => OPCOES_PAGINACAO.some(v => v === n)),
  modoVisualizacao: z.enum(["tabela", "lista"]).optional(),
  density: z.enum(["compacta", "confortavel"]),
  hiddenColumnIds: z.array(idColuna).max(200),
  ordemColunas: z.array(idColuna).max(200),
  larguras: z.record(idColuna, z.number().int().min(80).max(720)).refine(v => Object.keys(v).length <= 200),
}).strict();
export type ConfiguracaoTabela = z.infer<typeof configuracaoTabelaSchema>;
