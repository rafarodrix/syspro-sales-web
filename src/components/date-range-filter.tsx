"use client";

import { useId } from "react";
import { useClientReady } from "@/hooks/use-client-ready";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { diasPeriodoInclusivo, erroPeriodo, erroPeriodoSemLimite, type Periodo } from "@/lib/periodo";

export type { Periodo } from "@/lib/periodo";

function paraInput(data: Date) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

export function periodoHoje(): Periodo {
  const data = paraInput(new Date());
  return { inicial: data, final: data };
}

export function periodoOntem(): Periodo {
  const ontem = new Date();
  ontem.setDate(ontem.getDate() - 1);
  const data = paraInput(ontem);
  return { inicial: data, final: data };
}

export function periodoUltimos7Dias(): Periodo {
  const hoje = new Date();
  const seteAtras = new Date();
  seteAtras.setDate(hoje.getDate() - 6);
  return { inicial: paraInput(seteAtras), final: paraInput(hoje) };
}

export function periodoUltimos30Dias(): Periodo {
  const hoje = new Date();
  const trintaAtras = new Date();
  trintaAtras.setDate(hoje.getDate() - 29);
  return { inicial: paraInput(trintaAtras), final: paraInput(hoje) };
}

export function periodoUltimos90Dias(): Periodo {
  const hoje = new Date();
  const noventaAtras = new Date();
  noventaAtras.setDate(hoje.getDate() - 89);
  return { inicial: paraInput(noventaAtras), final: paraInput(hoje) };
}

export function periodoMesAtual(): Periodo {
  const hoje = new Date();
  return {
    inicial: paraInput(new Date(hoje.getFullYear(), hoje.getMonth(), 1)),
    final: paraInput(hoje),
  };
}

export function periodoMesAnterior(): Periodo {
  const hoje = new Date();
  return {
    inicial: paraInput(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)),
    final: paraInput(new Date(hoje.getFullYear(), hoje.getMonth(), 0)),
  };
}

export function salvarPeriodoCookie(p: Periodo) {
  if (typeof document !== "undefined" && p.inicial && p.final) {
    document.cookie = `syspro_periodo_inicial=${encodeURIComponent(p.inicial)}; path=/; max-age=2592000; SameSite=Lax`;
    document.cookie = `syspro_periodo_final=${encodeURIComponent(p.final)}; path=/; max-age=2592000; SameSite=Lax`;
  }
}

export function DateRangeFilter({
  value,
  onChange,
  onConsultar,
  loading = false,
  compact = false,
  persistirCookie = true,
  maximoDias,
  semLimiteDias = false,
  consultaDesabilitada = false,
  presetsExtras = [],
}: {
  value: Periodo;
  onChange: (periodo: Periodo) => void;
  onConsultar?: (periodo: Periodo) => void;
  loading?: boolean;
  /** Oculta somente o botão interno quando a barra pai possui ação de consulta. */
  compact?: boolean;
  persistirCookie?: boolean;
  maximoDias?: number;
  semLimiteDias?: boolean;
  consultaDesabilitada?: boolean;
  /** Períodos próprios de um domínio, preservando o mesmo seletor e UX do Core. */
  presetsExtras?: readonly { label: string; value: Periodo }[];
}) {
  const id = useId();
  const pronto = useClientReady();
  const erroBase = semLimiteDias ? erroPeriodoSemLimite(value) : erroPeriodo(value);
  const diasPeriodo = diasPeriodoInclusivo(value);
  const erro = erroBase ?? (maximoDias !== undefined && diasPeriodo > maximoDias ? `O período máximo é de ${maximoDias} dias.` : null);
  const presets: { label: string; value: Periodo }[] = [
    ...presetsExtras,
    { label: "Hoje", value: periodoHoje() },
    { label: "Ontem", value: periodoOntem() },
    { label: "7 dias", value: periodoUltimos7Dias() },
    { label: "Este mês", value: periodoMesAtual() },
    { label: "Mês ant.", value: periodoMesAnterior() },
    { label: "30 dias", value: periodoUltimos30Dias() },
    { label: "90 dias", value: periodoUltimos90Dias() },
  ].filter((preset) => {
    return maximoDias === undefined || diasPeriodoInclusivo(preset.value) <= maximoDias;
  });

  function consultar(periodo: Periodo) {
    if (persistirCookie) salvarPeriodoCookie(periodo);
    onConsultar?.(periodo);
  }

  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-3">
      <Select
        value={presets.find(p => p.value.inicial === value.inicial && p.value.final === value.final)?.label ?? null}
        items={presets.map(p => ({ value: p.label, label: p.label }))}
        onValueChange={label => {
          const preset = presets.find(p => p.label === label);
          if (!preset) return;
          if (persistirCookie) salvarPeriodoCookie(preset.value);
          onChange(preset.value);
          if (!consultaDesabilitada && !(semLimiteDias ? erroPeriodoSemLimite(preset.value) : erroPeriodo(preset.value))) onConsultar?.(preset.value);
        }}
      >
        <SelectTrigger aria-label="Atalhos de período" className="w-32 text-base sm:text-xs any-pointer-coarse:text-base" disabled={!pronto || loading}>
          <SelectValue placeholder="Personalizado" />
        </SelectTrigger>
        <SelectContent position="popper" align="start">
          {presets.map(preset => <SelectItem key={preset.label} value={preset.label}>{preset.label}</SelectItem>)}
        </SelectContent>
      </Select>
      <div role="group" aria-label="Intervalo de datas" className="grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 min-[420px]:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] sm:flex sm:w-auto">
        <label htmlFor={id + "-inicio"} className="shrink-0 text-xs text-muted-foreground">De</label>
        <Input
          id={id + "-inicio"}
          type="date"
          disabled={!pronto}
          aria-label="Data inicial"
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? id + "-erro" : undefined}
          value={value.inicial}
          onChange={event => onChange({ ...value, inicial: event.target.value })}
          className="w-full min-w-0 max-w-full text-base tabular-nums sm:w-[138px] any-pointer-coarse:sm:w-[160px] sm:flex-none sm:text-xs any-pointer-coarse:text-base"
          onKeyDown={event => {
            if (event.key === "Enter" && onConsultar && !erro && !loading && !consultaDesabilitada) consultar(value);
          }}
        />
        <label htmlFor={id + "-fim"} className="shrink-0 text-xs text-muted-foreground">Até</label>
        <Input
          id={id + "-fim"}
          type="date"
          disabled={!pronto}
          aria-label="Data final"
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? id + "-erro" : undefined}
          value={value.final}
          onChange={event => onChange({ ...value, final: event.target.value })}
          className="w-full min-w-0 max-w-full text-base tabular-nums sm:w-[138px] any-pointer-coarse:sm:w-[160px] sm:flex-none sm:text-xs any-pointer-coarse:text-base"
          onKeyDown={event => {
            if (event.key === "Enter" && onConsultar && !erro && !loading && !consultaDesabilitada) consultar(value);
          }}
        />
      </div>
      {!erro && <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground" title="Dias do intervalo, inclusive">{diasPeriodo} {diasPeriodo === 1 ? "dia" : "dias"}</span>}
      {!compact && onConsultar && (
        <Button type="button" disabled={!pronto || loading || !!erro || consultaDesabilitada} size="sm" className="h-11 gap-1.5 px-3 sm:h-9" onClick={() => consultar(value)}>
          <SearchIcon className="size-3.5" aria-hidden />
          {loading ? "Consultando..." : "Consultar"}
        </Button>
      )}
      {erro && <p id={id + "-erro"} className="w-full text-xs text-destructive" role="alert">{erro}</p>}
    </div>
  );
}
