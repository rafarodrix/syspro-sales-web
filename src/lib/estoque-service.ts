import { criarCacheSyspro, chaveConsultaSyspro } from "@/lib/syspro-cache-policy";
import { consultarKardex, SysproApiError } from "@/lib/syspro-api";
import {
  normalizarMovimentoKardex,
  validarPeriodoKardex,
  type MovimentoKardex,
} from "@/lib/kardex";
import { dataInputParaSyspro } from "@/lib/vendas";
import type { EmpresaInfo } from "@/lib/sales-service";
import { resolverConfiguracaoSyspro } from "@/lib/config-syspro";
import { consultarSysproAdaptativamente } from "@/lib/syspro-consulta-adaptativa";
import { mesmaEmpresaCodigo } from "@/lib/empresa-codigo";

const cacheEstoque = criarCacheSyspro<MovimentoKardex[]>("estoque", () => new SysproApiError("A configuração mudou durante a consulta. Consulte novamente.", 409));

export class EstoqueQueryError extends Error {
  constructor(message: string, public status: 400 | 429) {
    super(message);
    this.name = "EstoqueQueryError";
  }
}

export async function obterMovimentosEstoque({
  empresa,
  dtInicial,
  dtFinal,
  codigoAuxiliar,
  signal,
  forcarAtualizacao = false,
}: {
  empresa: EmpresaInfo;
  dtInicial: string;
  dtFinal: string;
  codigoAuxiliar?: string;
  signal?: AbortSignal;
  forcarAtualizacao?: boolean;
}): Promise<MovimentoKardex[]> {
  if (!validarPeriodoKardex(dtInicial, dtFinal)) {
    throw new EstoqueQueryError("Informe um período válido para consultar o Kardex.", 400);
  }
  const configuracao = resolverConfiguracaoSyspro(empresa);
  if (!configuracao.baseUrl) {
    throw new EstoqueQueryError("A empresa selecionada não possui uma origem Syspro configurada.", 400);
  }

  const paraSyspro = (data: string) => data.includes("-") ? dataInputParaSyspro(data) : data;
  const codigoNormalizado = codigoAuxiliar?.trim().toLocaleUpperCase("pt-BR");
  const chave = chaveConsultaSyspro(empresa, dtInicial, dtFinal, [codigoAuxiliar?.trim() ?? null]);
  return cacheEstoque.consultar(chave, async (consultaSignal) => {
  const dados = await consultarSysproAdaptativamente(
    { inicial: dtInicial, final: dtFinal },
    (janela) => consultarKardex({
      baseUrl: configuracao.baseUrl,
      useIis: configuracao.useIis,
      token: configuracao.token,
    }, {
      dtInicial: paraSyspro(janela.inicial),
      dtFinal: paraSyspro(janela.final),
      codigoAuxiliar: codigoAuxiliar?.trim() || undefined,
    }, consultaSignal),
    consultaSignal,
  );

  return dados
    .map(normalizarMovimentoKardex)
    .filter((movimento) => mesmaEmpresaCodigo(movimento.empresaCodigo, empresa.empresaCodigo))
    .filter((movimento) => !codigoNormalizado
      || movimento.produtoCodigoAuxiliar.trim().toLocaleUpperCase("pt-BR") === codigoNormalizado)
    .map((movimento) => ({
      ...movimento,
      empresaId: empresa.id,
      empresaCnpj: empresa.cnpj,
      empresaNome: empresa.razaoSocial,
    }));
  }, { generation: cacheEstoque.generation, signal, forcar: forcarAtualizacao });
}
