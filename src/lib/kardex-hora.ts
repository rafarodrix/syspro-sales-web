import type { MovimentoKardex } from "@/lib/kardex";
import { consultarDinamicaSyspro, type SysproConfig } from "@/lib/syspro-api";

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
  const data = String(partes.dataMovimento ?? "").slice(0, 10);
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

export async function carregarHorasKardex(
  config: SysproConfig,
  empresaCodigo: string,
  inicialIso: string,
  finalIso: string,
  signal?: AbortSignal,
): Promise<Map<string, string>> {
  const horas = new Map<string, string>();
  const codigo = escapar(String(empresaCodigo ?? "").trim());
  if (!codigo) return horas;

  for (let inicio = inicialIso; inicio <= finalIso; inicio = somarDias(inicio, DIAS_POR_JANELA)) {
    const fim = somarDias(inicio, DIAS_POR_JANELA - 1) < finalIso ? somarDias(inicio, DIAS_POR_JANELA - 1) : finalIso;
    const sql = [
      "select k.ID_PRODUTO as id_produto, k.DT_MOVIMENTO as dt, k.HR_MOVIMENTO as hora,",
      "       k.NRO_DOCUMENTO as doc, k.QTDE_MOVIMENTO as qtd, k.QTDE_ATUAL as saldo",
      "from KARDEX k",
      "join EMPRESA emp on emp.ID_EMPRESA = k.ID_EMPRESA",
      `where k.DT_MOVIMENTO between '${inicio}' and '${fim}' and emp.CD_EMPRESA = '${codigo}'`,
    ].join("\n");

    const linhas = await consultarDinamicaSyspro(config, sql, signal);
    if (linhas.length > MAX_REGISTROS_POR_JANELA) {
      throw new Error("Consulta de horários do Kardex excedeu o limite da janela.");
    }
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
      if (!horas.has(chave)) horas.set(chave, hora);
    }
  }
  return horas;
}

/** Aplica a hora nos movimentos e devolve a lista em ordem cronológica estável. */
export function ordenarMovimentosPorHora<T extends MovimentoKardex>(
  movimentos: readonly T[],
  horas: ReadonlyMap<string, string>,
): T[] {
  const comHora = movimentos.map((movimento, indice) => ({
    movimento: (horas.size
      ? { ...movimento, horaMovimento: horas.get(chaveHora({
          produtoIdProduto: movimento.produtoIdProduto,
          dataMovimento: movimento.dataMovimento,
          documento: movimento.documento,
          quantidadeMovimentada: movimento.quantidadeMovimentada,
          saldo: movimento.saldo,
        })) ?? movimento.horaMovimento }
      : movimento) as T,
    indice,
  }));
  return comHora
    .sort((a, b) => {
      const dataA = a.movimento.dataMovimento.slice(0, 10);
      const dataB = b.movimento.dataMovimento.slice(0, 10);
      if (dataA !== dataB) return dataA < dataB ? -1 : 1;
      const horaA = a.movimento.horaMovimento ?? "";
      const horaB = b.movimento.horaMovimento ?? "";
      if (horaA !== horaB) return horaA < horaB ? -1 : 1;
      return a.indice - b.indice;
    })
    .map((item) => item.movimento);
}
