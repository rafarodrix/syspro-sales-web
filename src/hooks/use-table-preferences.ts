"use client";

import { useEffect, useRef, useState } from "react";
import { carregarPreferenciaTabela, salvarPreferenciaTabela } from "@/app/actions/table-preferences";
import { reconciliarPreferencias } from "@/lib/table-engine";
import type { ConfiguracaoTabela } from "@/lib/preferencias-tabela";
import { PreferenceQueue } from "@/lib/preference-queue";

import type { ReportValueColumn } from "@/lib/report-table-model";

const fila = new PreferenceQueue();
type Status = "carregando" | "local" | "pronto" | "salvando" | "erro-leitura" | "erro-gravacao";
type Estado = ReturnType<typeof reconciliarPreferencias>;

export function useTablePreferences<T>({ usuarioId, preferenceKey, legacyPreferenceKey, identidade, columns, hiddenColumnIds, ordenacaoInicial }: {
  usuarioId?: string;
  preferenceKey: string | null;
  legacyPreferenceKey: string | null;
  identidade: string;
  columns: readonly ReportValueColumn<T>[];
  hiddenColumnIds: readonly string[];
  ordenacaoInicial: ConfiguracaoTabela["sort"];
}) {
  const [estado, setEstado] = useState<Estado>(() => reconciliarPreferencias(columns, hiddenColumnIds, ordenacaoInicial, null));
  const [chaveCarregada, setChaveCarregada] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("carregando");
  const [tentativa, setTentativa] = useState(0);
  const ultimoEstado = useRef<{ identidade: string; json: string | null } | null>(null);
  const chaveFila = usuarioId && preferenceKey ? JSON.stringify([usuarioId, preferenceKey]) : null;
  const ativo = useRef<{ identidade: string; token: symbol } | null>(null);
  const gravacaoAtual = useRef<symbol | null>(null);
  const pronto = chaveCarregada === identidade;
  const persistir = status === "pronto" || status === "salvando" || status === "erro-gravacao";

  useEffect(() => {
    let vigente = true;
    const contexto = { identidade, token: Symbol() };
    ativo.current = contexto;
    gravacaoAtual.current = null;
    async function carregar() {
      let resultado: ConfiguracaoTabela | null = null;
      let proximo: Status = "local";
      try {
        if (chaveFila && usuarioId && preferenceKey) {
          const resposta = await fila.executar(chaveFila, () => carregarPreferenciaTabela(usuarioId, preferenceKey, legacyPreferenceKey ?? undefined));
          if (resposta.ok) { resultado = resposta.configuracao; proximo = "pronto"; }
          else proximo = "erro-leitura";
        }
      } catch { proximo = "erro-leitura"; }
      if (!vigente) return;
      ultimoEstado.current = { identidade, json: null };
      setEstado(reconciliarPreferencias(columns, hiddenColumnIds, ordenacaoInicial, resultado));
      setStatus(proximo);
      setChaveCarregada(identidade);
    }
    void Promise.resolve().then(carregar);
    return () => { vigente = false; if (ativo.current === contexto) { ativo.current = null; gravacaoAtual.current = null; } };
    // A identidade inclui a estrutura relevante, sem depender das funções de coluna recriadas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identidade, chaveFila, usuarioId, preferenceKey, legacyPreferenceKey, tentativa]);

  const { sort, size, modoVisualizacao, density, ordemColunas, larguras, visibleColumnIds } = estado;
  const ids = JSON.stringify(columns.map(c => c.id));
  useEffect(() => {
    const contexto = ativo.current;
    if (!pronto || !persistir || !chaveFila || !usuarioId || !preferenceKey || contexto?.identidade !== identidade) return;
    const configuracao: ConfiguracaoTabela = {
      sort, size, modoVisualizacao, density, ordemColunas, larguras,
      hiddenColumnIds: (JSON.parse(ids) as string[]).filter(id => !visibleColumnIds.includes(id)),
    };
    const json = JSON.stringify(configuracao);
    const anterior = ultimoEstado.current;
    if (anterior?.identidade !== identidade || anterior.json === null) {
      ultimoEstado.current = { identidade, json };
      return;
    }
    if (anterior.json === json) return;
    ultimoEstado.current = { identidade, json };
    const gravacao = Symbol();
    gravacaoAtual.current = gravacao;
    void fila.executar(chaveFila, async () => {
      if (ativo.current === contexto && gravacaoAtual.current === gravacao) setStatus("salvando");
      let sucesso = false;
      try { sucesso = await salvarPreferenciaTabela(usuarioId, preferenceKey, configuracao); } catch { /* reported below */ }
      if (ativo.current === contexto && gravacaoAtual.current === gravacao && ultimoEstado.current?.json === json) {
        setStatus(sucesso ? "pronto" : "erro-gravacao");
      }
    });
  }, [pronto, persistir, chaveFila, usuarioId, preferenceKey, identidade, sort, size, modoVisualizacao, density, ordemColunas, larguras, ids, visibleColumnIds]);

  function atualizar<K extends keyof Estado>(campo: K, valor: Estado[K] | ((anterior: Estado[K]) => Estado[K])) {
    if (!pronto) return;
    setEstado(anterior => ({ ...anterior, [campo]: typeof valor === "function" ? (valor as (v: Estado[K]) => Estado[K])(anterior[campo]) : valor }));
  }

  function tentarNovamente() {
    if (status === "erro-leitura") {
      setChaveCarregada(null);
      setStatus("carregando");
      setTentativa(n => n + 1);
    } else if (status === "erro-gravacao" && chaveFila && usuarioId && preferenceKey) {
      const contexto = ativo.current;
      if (contexto?.identidade !== identidade) return;
      const gravacao = Symbol();
      gravacaoAtual.current = gravacao;
      const configuracao: ConfiguracaoTabela = { sort, size, modoVisualizacao, density, ordemColunas, larguras, hiddenColumnIds: (JSON.parse(ids) as string[]).filter(id => !visibleColumnIds.includes(id)) };
      const json = JSON.stringify(configuracao);
      setStatus("salvando");
      void fila.executar(chaveFila, async () => {
        let sucesso = false;
        try { sucesso = await salvarPreferenciaTabela(usuarioId, preferenceKey, configuracao); } catch { /* reported below */ }
        if (ativo.current === contexto && gravacaoAtual.current === gravacao && ultimoEstado.current?.json === json) setStatus(sucesso ? "pronto" : "erro-gravacao");
      });
    }
  }
  function aplicarVisualizacao(valor: Pick<Estado, "density" | "ordemColunas" | "visibleColumnIds" | "larguras">) {
    if (!pronto) return;
    setEstado(anterior => ({ ...anterior, ...valor }));
  }

  function restaurarPadrao() {
    if (!pronto) return;
    setEstado(reconciliarPreferencias(columns, hiddenColumnIds, ordenacaoInicial, null));
  }

  return { estado: pronto ? estado : reconciliarPreferencias(columns, hiddenColumnIds, ordenacaoInicial, null), atualizar, aplicarVisualizacao, restaurarPadrao, pronto, chaveCarregada, status: pronto ? status : "carregando" as const, tentarNovamente };
}
