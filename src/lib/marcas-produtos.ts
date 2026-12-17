import { consultarDinamicaSyspro, type SysproConfig, type VendaProduto } from "@/lib/syspro-api";

/**
 * Marca do produto para as vendas.
 *
 * A rota `exporta/produto/venda` não devolve `produto_marca` em nenhuma base
 * (31 campos conferidos — Mundial, Vitrine, Casa do Produtor). A marca existe
 * no Syspro: `PRODUTO.ID_MARCA` → `MARCA.DESCRICAO`, e é lida pela rota
 * `/api/dynamic/query` (SQL fixo, só datas e código de empresa entram, validados).
 *
 * Quando a rota ou o campo não existirem, o consumidor segue sem marca
 * (o comportamento anterior). Nada aqui é obrigatório.
 */

const DIAS_POR_JANELA = 30;
const MAX_REGISTROS_POR_JANELA = 45_000;
/** Uma origem que responde 404 na rota dinâmica fica um tempo sem ser sondada. */
const TTL_ROTA_AUSENTE_MS = 10 * 60_000;

const rotaAusenteAte = new Map<string, number>();

export function chaveProdutoMarca(valor: unknown): string {
  return String(valor ?? "").trim().replace(/^\{/, "").replace(/\}$/, "").toUpperCase();
}

function origem(config: SysproConfig): string {
  return `${config.baseUrl.replace(/\/+$/, "")}|${config.useIis ? "iis" : "api"}|${config.token ?? ""}`;
}

function somarDias(iso: string, dias: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

function escapar(valor: string): string {
  return valor.replace(/'/g, "''");
}

function rotaDinamicaAusente(config: SysproConfig): boolean {
  const ate = rotaAusenteAte.get(origem(config));
  if (!ate) return false;
  if (Date.now() < ate) return true;
  rotaAusenteAte.delete(origem(config));
  return false;
}

/**
 * Mapa `chaveProdutoMarca(produto_id)` → descrição da marca, para os produtos
 * vendidos pela empresa no período. Lança em falha de rede/consulta; o chamador
 * decide se segue sem marca.
 */
export async function carregarMarcasPorProduto(
  config: SysproConfig,
  empresaCodigo: string,
  inicialIso: string,
  finalIso: string,
  signal?: AbortSignal,
): Promise<Map<string, string>> {
  const marcas = new Map<string, string>();
  const codigo = escapar(String(empresaCodigo ?? "").trim());
  if (!codigo) return marcas;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicialIso) || !/^\d{4}-\d{2}-\d{2}$/.test(finalIso)) return marcas;
  if (rotaDinamicaAusente(config)) return marcas;

  try {
    for (let inicio = inicialIso; inicio <= finalIso; inicio = somarDias(inicio, DIAS_POR_JANELA)) {
      const limite = somarDias(inicio, DIAS_POR_JANELA - 1);
      const fim = limite < finalIso ? limite : finalIso;
      const sql = [
        "select distinct trim(p.ID_PRODUTO) as id_produto, m.DESCRICAO as marca",
        "from PEDIDO_PROD pp",
        "join PEDIDO pd on pd.ID_PEDIDO = pp.ID_PEDIDO",
        "join EMPRESA e on e.ID_EMPRESA = pd.ID_EMPRESA",
        "join PRODUTO p on p.ID_PRODUTO = pp.ID_PRODUTO",
        "join MARCA m on m.ID_MARCA = p.ID_MARCA",
        `where pd.DT_VENDA between '${inicio}' and '${fim}' and e.CD_EMPRESA = '${codigo}'`,
      ].join("\n");

      const linhas = await consultarDinamicaSyspro(config, sql, signal);
      if (linhas.length > MAX_REGISTROS_POR_JANELA) {
        throw new Error("Consulta de marcas por produto excedeu o limite da janela.");
      }
      for (const linha of linhas) {
        const chave = chaveProdutoMarca(linha.id_produto);
        const marca = String(linha.marca ?? "").trim();
        if (chave && marca) marcas.set(chave, marca);
      }
    }
    rotaAusenteAte.delete(origem(config));
  } catch (err) {
    if ((err as { status?: number } | null)?.status === 404) {
      rotaAusenteAte.set(origem(config), Date.now() + TTL_ROTA_AUSENTE_MS);
    }
    throw err;
  }
  return marcas;
}

/** Preenche `produto_marca` só onde a venda ainda não tem marca e o mapa conhece o produto. */
export function aplicarMarcas<T extends Pick<VendaProduto, "produto_id" | "produto_marca">>(
  vendas: readonly T[],
  marcas: ReadonlyMap<string, string>,
): T[] {
  if (!marcas.size) return [...vendas];
  let alterou = false;
  const saida = vendas.map((venda) => {
    if (venda.produto_marca?.trim()) return venda;
    const marca = marcas.get(chaveProdutoMarca(venda.produto_id));
    if (!marca) return venda;
    alterou = true;
    return { ...venda, produto_marca: marca };
  });
  return alterou ? saida : [...vendas];
}
