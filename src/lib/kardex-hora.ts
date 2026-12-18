import type { MovimentoKardex } from "@/lib/kardex";
import { consultarDinamicaSyspro, SysproApiError, type SysproConfig } from "@/lib/syspro-api";
import { consultarSysproAdaptativamente, type JanelaConsulta } from "@/lib/syspro-consulta-adaptativa";
import { erroPeriodoSemLimite, normalizarDataIso } from "@/lib/periodo";

/**
 * Ordem cronológica dentro do dia.
 *
 * A rota `exporta/produto/kardex` devolve só a data (`kardex_data_movimento`), sem
 * hora. Quando o mesmo produto/depósito se move duas vezes no mesmo dia, a
 * ordem do array decide qual saldo é o "último" — e o array não garante ordem
 * (ex.: SAÍDA das 09:29 e ENTRADA das 11:48 voltam trocadas, e o estoque fecha
 * 2 unidades abaixo do real).
 *
 * A tabela KARDEX guarda `HR_MOVIMENTO`; buscamos apenas a hora (e a chave de
 * conciliação) via consulta dinâmica e ordenamos os movimentos por data + hora.
 * Se a consulta falhar, o comportamento anterior é mantido.
 */

const DIAS_POR_JANELA = 15;
const MAX_REGISTROS_POR_JANELA = 45_000;

export function chaveHora(partes: {
  produtoIdProduto?: string | null;
  dataMovimento: string;
  documento: string;
  quantidadeMovimentada: number;
  saldo: number;
}): string {
  const id = String(partes.produtoIdProduto ?? "").trim().toUpperCase();
  const data = normalizarDataIso(partes.dataMovimento);
  const doc = String(partes.documento ?? "").trim();
  const qtd = Number(partes.quantidadeMovimentada ?? 0).toFixed(4);
  const saldo = Number(partes.saldo ?? 0).toFixed(4);
  return `${id}|${data}|${doc}|${qtd}|${saldo}`;
}

function somarDias(iso: string, dias: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

function escapar(valor: string): string {
  return valor.replace(/'/g, "''");
}

/** Planeja janelas apenas para dias com movimentos autorizados, sem varrer lacunas históricas. */
export function planejarJanelasHorasKardex(movimentos: readonly Pick<MovimentoKardex, "dataMovimento">[]): JanelaConsulta[] {
  const dias = new Set<string>();
  for (const movimento of movimentos) {
    const dia = normalizarDataIso(movimento.dataMovimento);
    dias.add(dia);
  }
  const janelas: JanelaConsulta[] = [];
  for (const dia of [...dias].sort()) {
    if (erroPeriodoSemLimite({ inicial: dia, final: dia })) continue;
    const ultima = janelas.at(-1);
    if (ultima && dia <= somarDias(ultima.inicial, DIAS_POR_JANELA - 1)) ultima.final = dia;
    else janelas.push({ inicial: dia, final: dia });
  }
  return janelas;
}

export async function carregarHorasKardex(
  config: SysproConfig,
  empresaCodigo: string,
  movimentos: readonly MovimentoKardex[],
  signal?: AbortSignal,
): Promise<Map<string, string>> {
  const horas = new Map<string, string>();
  const codigo = escapar(String(empresaCodigo ?? "").trim());
  if (!codigo || !movimentos.length) return horas;

  const chaves = new Set(movimentos.map(chaveHora));
  for (const janela of planejarJanelasHorasKardex(movimentos)) {
    signal?.throwIfAborted();
    const linhas = await consultarSysproAdaptativamente(janela, async ({ inicial, final }) => {
      const sql = [
        "select k.ID_PRODUTO as id_produto, k.DT_MOVIMENTO as dt, k.HR_MOVIMENTO as hora,",
        "       k.NRO_DOCUMENTO as doc, k.QTDE_MOVIMENTO as qtd, k.QTDE_ATUAL as saldo",
        "from KARDEX k",
        "join EMPRESA emp on emp.ID_EMPRESA = k.ID_EMPRESA",
        `where k.DT_MOVIMENTO between '${inicial}' and '${final}' and emp.CD_EMPRESA = '${codigo}'`,
      ].join("\n");
      const dados = await consultarDinamicaSyspro(config, sql, signal);
      if (dados.length > MAX_REGISTROS_POR_JANELA) {
        throw new SysproApiError("Consulta de horários do Kardex excede o limite da janela.", 502);
      }
      return dados;
    }, signal);
    for (const linha of linhas) {
      const hora = String(linha.hora ?? "").trim();
      if (!hora) continue;
      const chave = chaveHora({
        produtoIdProduto: String(linha.id_produto ?? ""),
        dataMovimento: String(linha.dt ?? ""),
        documento: String(linha.doc ?? ""),
        quantidadeMovimentada: Number(linha.qtd ?? 0),
        saldo: Number(linha.saldo ?? 0),
      });
      // Não retenha horas de produtos/documentos que não fazem parte do recorte autorizado.
      if (chaves.has(chave) && !horas.has(chave)) horas.set(chave, hora);
    }
  }
  return horas;
}

/** Aplica a hora nos movimentos e devolve a lista em ordem cronológica estável. */
export function ordenarMovimentosPorHora<T extends MovimentoKardex>(
  movimentos: readonly T[],
  horas: ReadonlyMap<string, string>,
): T[] {
  const comHora = movimentos.map((movimento, indice) => {
    const hora = horas.get(chaveHora(movimento));
    return { movimento: (hora ? { ...movimento, horaMovimento: hora } : movimento) as T,
      data: normalizarDataIso(movimento.dataMovimento), indice };
  });
  return comHora
    .sort((a, b) => {
      const dataA = a.data;
      const dataB = b.data;
      if (dataA !== dataB) return dataA < dataB ? -1 : 1;
      const horaA = a.movimento.horaMovimento ?? "";
      const horaB = b.movimento.horaMovimento ?? "";
      if (horaA !== horaB) return horaA < horaB ? -1 : 1;
      return a.indice - b.indice;
    })
    .map((item) => item.movimento);
}
