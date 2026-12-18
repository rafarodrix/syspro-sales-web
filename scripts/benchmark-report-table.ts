import { performance } from "node:perf_hooks";
import { renderReportTableModel } from "../src/lib/report-table-test-support";
import { reportFeatures, reportColumnDefs } from "../src/lib/report-table-model";
import { ordenarRegistros } from "../src/lib/table-engine";
import { linhasExportacaoRelatorio } from "../src/lib/report-table-export";
import { prepararPesquisa } from "../src/lib/global-search";

type Linha = { id: number; nome: string; valor: number | null };
const columns = [
  { id: "nome", value: (r: Linha) => r.nome },
  { id: "valor", value: (r: Linha) => r.valor },
];
function medir(fn: () => void, repeticoes = 7) {
  fn();
  const tempos = Array.from({ length: repeticoes }, () => {
    const inicio = performance.now();
    fn();
    return performance.now() - inicio;
  }).sort((a,b) => a-b);
  return { medianaMs: +tempos[Math.floor(tempos.length/2)].toFixed(2), p95Ms: +tempos[Math.ceil(tempos.length*.95)-1].toFixed(2) };
}
for (const quantidade of [1000, 10000, 100000]) {
  const data: Linha[] = Array.from({length: quantidade}, (_,id)=>({
    id, nome: "Produto " + ((id * 7919) % quantidade), valor: id % 13 === 0 ? null : (id * 7919) % 100003,
  }));
  const defs = reportColumnDefs(columns);
  const criar = () => renderReportTableModel({
    features: reportFeatures, data, columns: defs,
    initialState: {sorting:[{id:"valor",desc:false}],pagination:{pageIndex:0,pageSize:25}},
    autoResetPageIndex:false,
  }, table => table);
  const esperado = ordenarRegistros(data,columns,{id:"valor",descending:false});
  const tabela = criar();
  const obtido = tabela.getSortedRowModel().rows;
  if (obtido.length !== esperado.length || obtido.some((r,i)=>r.original.id!==esperado[i].id)) throw new Error("Divergencia de ordenacao: "+quantidade);
  const primeira = tabela.getRowModel().rows;
  if (primeira.length !== Math.min(25,quantidade) || primeira.some((r,i)=>r.original.id!==esperado[i].id)) throw new Error("Divergencia de paginacao");
  const corresponde = prepararPesquisa("produto 12");
  const integral = tabela.getSortedRowModel().rows.map(r=>r.original);
  const exportado = linhasExportacaoRelatorio(integral, columns, true);
  if (exportado.length !== quantidade || exportado.some((r,i)=>r[0]!==esperado[i].nome || r[1] !== (esperado[i].valor ?? "—"))) throw new Error("Divergencia na exportacao integral");
  const resultado = {
    quantidade,
    legado: medir(()=>{ordenarRegistros(data,columns,{id:"valor",descending:false});}),
    montagemSSR: medir(()=>{criar();}),
    montagemCore: medir(()=>{criar().getCoreRowModel();}),
    montagemOrdenacao: medir(()=>{criar().getSortedRowModel();}),
    ordenacaoAquecida: medir(()=>{tabela.getSortedRowModel();}),
    trocaPagina: medir(()=>{
      const proxima = tabela.atoms.pagination.get().pageIndex === 0 ? 1 : 0;
      tabela.setPageIndex(proxima);
      const pagina = tabela.getRowModel().rows;
      if (pagina.length !== 25 || pagina.some((r,i)=>r.original.id!==esperado[proxima*25+i].id)) throw new Error("Divergencia na troca de pagina");
    }),
    paginaCacheAquecido: medir(()=>{tabela.getRowModel();}),
    pesquisa: medir(()=>{data.filter(r=>corresponde([{valor:r.nome}]));}),
    extracaoIntegral: medir(()=>{linhasExportacaoRelatorio(tabela.getSortedRowModel().rows.map(r=>r.original), columns, true);}),
  };
  console.log(JSON.stringify(resultado));
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,escopo:"modelo React SSR sem DOM/rede/serializacao de arquivo; montagem inclui custo SSR; paginaCacheAquecido mede leitura; trocaPagina alterna paginas e verifica identidade dos registros"}));
