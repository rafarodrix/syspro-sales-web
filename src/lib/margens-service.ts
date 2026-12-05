import { obterDadosComerciaisComKardex } from "@/lib/comercial-dados-service";
import { montarBaseComercial } from "@/lib/comercial-produtos";
import { medirOperacao } from "@/lib/observability";
import { montarAnaliseMargens } from "@/lib/analise-margens";
import type { EmpresaInfo } from "@/lib/sales-service";

export async function obterAnaliseMargens({
  actorId,
  empresas,
  dtInicial,
  dtFinal,
  forcarAtualizacao = false,
  signal,
}: {
  actorId: string;
  empresas: EmpresaInfo[];
  dtInicial: string;
  dtFinal: string;
  forcarAtualizacao?: boolean;
  signal?: AbortSignal;
}) {
  // Poucas empresas são esperadas por instalação. O paralelismo evita uma
  // cascata entre filiais; cada consulta interna já divide períodos grandes.
  const resultados = await Promise.all(
    empresas.map(async (empresa) => {
      const dados = await obterDadosComerciaisComKardex({
        actorId,
        empresa,
        dtInicial,
        dtFinal,
        forcarAtualizacao,
        consultarSaldoAtual: false,
        signal,
      });
      const itens = await medirOperacao("commercial_margin_aggregate", { empresaId: empresa.id, vendas: dados.vendas.length, movimentos: dados.movimentos.length }, async () => montarBaseComercial(dados.vendas, dados.movimentos, dados.periodo, empresa.grupoEstoquePadrao));
      return { empresaId: empresa.id, empresaNome: empresa.razaoSocial, relatorio: { itens } };
    }),
  );
  return montarAnaliseMargens(resultados);
}
