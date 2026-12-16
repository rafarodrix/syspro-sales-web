"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { erroPeriodo } from "@/lib/periodo";
import { periodoUltimos7Dias, salvarPeriodoCookie, type Periodo } from "@/components/date-range-filter";
import { montarLinhasPedido, type PedidoSyspro } from "@/lib/pedidos";
function dataLocalIso(data = new Date()) {
  return `${data.getFullYear()}-${String(data.getMonth()+1).padStart(2,"0")}-${String(data.getDate()).padStart(2,"0")}`;
}
export function useConsultaPedidos(empresaId:string, visao:"separacao"|"entregas", periodoInicial360?:Periodo) {
  const [periodo, setPeriodo] = useState<Periodo>(() => periodoInicial360 ?? periodoUltimos7Dias());
  const [periodoConsultado, setPeriodoConsultado] = useState<Periodo | null>(null);
  const [pedidos, setPedidos] = useState<PedidoSyspro[]>([]);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [rotaNaoLiberada, setRotaNaoLiberada] = useState(false);
  const [agora, setAgora] = useState(() => new Date());
  const hoje = dataLocalIso(agora);
  const minuto = agora.getHours()*60+agora.getMinutes();
  const linhas = useMemo(()=>montarLinhasPedido(pedidos,{hoje,agoraMinutos:minuto}),[pedidos,hoje,minuto]);
  useEffect(()=>{
    if(visao!=="entregas") return;
    const timer = setInterval(()=>setAgora(new Date()),60_000);
    return ()=>clearInterval(timer);
  },[visao]);
  const consultaAtiva = useRef<AbortController | null>(null);
  const periodoInicial = useRef(periodo);

  const executarConsulta = useCallback(async (proximoPeriodo: Periodo, silenciosa = false) => {
    if (!empresaId) {
      toast.error("Selecione uma empresa.");
      return;
    }
    const erroDatas = erroPeriodo(proximoPeriodo);
    if (erroDatas) { toast.error(erroDatas); return; }
    consultaAtiva.current?.abort();
    const controller = new AbortController();
    consultaAtiva.current = controller;
    setLoading(true);
    setErro(null);
    setRotaNaoLiberada(false);
    try {
      const resposta = await fetch(`/api/pedidos?visao=${visao}`, {
        method: "POST",
        signal: controller.signal,
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresaId,
          dtInicial: proximoPeriodo.inicial,
          dtFinal: proximoPeriodo.final,
          forcarAtualizacao: !silenciosa,
        }),
      });
      const dados = (await resposta.json().catch(() => ({}))) as {
        pedidos?: PedidoSyspro[];
        error?: string;
        rotaNaoLiberada?: boolean;
      };
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      if (!resposta.ok) {
        setRotaNaoLiberada(Boolean(dados.rotaNaoLiberada));
        throw new Error(dados.error || "Erro ao consultar os pedidos.");
      }
      if (!Array.isArray(dados.pedidos)) throw new Error("Resposta inválida dos pedidos.");
      setPedidos(dados.pedidos);
      setPeriodoConsultado({ ...proximoPeriodo });
      setAgora(new Date());
      salvarPeriodoCookie(proximoPeriodo);
    } catch (causa) {
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setPeriodoConsultado(null);
      const mensagem = causa instanceof Error ? causa.message : "Erro ao consultar os pedidos.";
      setErro(mensagem);
      setPedidos([]);
      toast.error(mensagem);
    } finally {
      if (consultaAtiva.current === controller) { consultaAtiva.current = null; setLoading(false); }
    }
  }, [empresaId, visao]);

  useEffect(() => {
    // Schedule once per mounted company; Strict Mode cleanup cancels the initial scheduled call.
    const timer = setTimeout(() => { if (empresaId) void executarConsulta(periodoInicial.current, true); }, 0);
    return () => { clearTimeout(timer); consultaAtiva.current?.abort(); consultaAtiva.current = null; };
  }, [empresaId, executarConsulta]);

  function consultar(proximoPeriodo: Periodo = periodo) {
    return executarConsulta(proximoPeriodo);
  }

  return {periodo,setPeriodo,periodoConsultado,linhas,loading,erro,rotaNaoLiberada,hoje,consultar};
}
