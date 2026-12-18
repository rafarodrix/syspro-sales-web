"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { buscarPedidosApi, ErroRelatorioApi, mesmoPeriodo } from "@/lib/relatorios-client";
import { toast } from "sonner";
import { erroPeriodo } from "@/lib/periodo";
import { periodoUltimos7Dias, salvarPeriodoCookie, type Periodo } from "@/components/date-range-filter";
import { montarLinhasPedido, type PedidoSyspro } from "@/lib/pedidos";
function dataLocalIso(data = new Date()) {
  return `${data.getFullYear()}-${String(data.getMonth()+1).padStart(2,"0")}-${String(data.getDate()).padStart(2,"0")}`;
}
export function useConsultaPedidos(empresaId:string, visao:"separacao"|"entregas", periodoInicial360?:Periodo) {
  const queryClient = useQueryClient();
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
  const ultimoRecorte = useRef<Periodo | null>(null);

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
      const resultado = await buscarPedidosApi(empresaId,proximoPeriodo,visao,{queryClient,signal:controller.signal,forcarAtualizacao:!silenciosa && mesmoPeriodo(ultimoRecorte.current,proximoPeriodo)});
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setPedidos(resultado);
      setPeriodoConsultado({ ...proximoPeriodo });
      ultimoRecorte.current = {...proximoPeriodo};
      setAgora(new Date());
      salvarPeriodoCookie(proximoPeriodo);
    } catch (causa) {
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setRotaNaoLiberada(causa instanceof ErroRelatorioApi && causa.rotaNaoLiberada);
      setPeriodoConsultado(null);
      ultimoRecorte.current = null;
      const mensagem = causa instanceof Error ? causa.message : "Erro ao consultar os pedidos.";
      setErro(mensagem);
      setPedidos([]);
      toast.error(mensagem);
    } finally {
      if (consultaAtiva.current === controller) { consultaAtiva.current = null; setLoading(false); }
    }
  }, [empresaId, visao, queryClient]);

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
