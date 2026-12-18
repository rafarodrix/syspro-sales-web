"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FileShareDialog } from "@/components/file-share-dialog";
import { Download, FileText, Printer, ChevronDown, Table, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type ExportExtraBase = {
  id: string;
  titulo: string;
  descricao: string;
  /** Ícone lucide (já renderizado com o tamanho do menu). */
  icone?: React.ElementType;
  disabled?: boolean;
};
export type ExportExtra = ExportExtraBase & ({onSelect:()=>void;prepararArquivo?:never}|{prepararArquivo:()=>Promise<File|void>;onSelect?:never});

export interface ExportDropdownProps {
  /**
   * Saídas específicas da tela (ex.: "Itens por cliente", "Cadastro de
   * clientes"). Ficam dentro do menu para não poluir a barra com botões.
   */
  extras?: ExportExtra[];

  prepararPdf?: () => Promise<File | void>;
  prepararCsv?: () => Promise<File | void>;
  prepararExcel?: () => Promise<File | void>;
  chaveExportacao?: string;
  /** Identidade referencial do resultado aplicado; não serializa registros no React key. */
  snapshotExportacao?: unknown;

  onImprimir?: () => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
  /** Nome específico do PDF quando coexistem documentos diferentes. */
  pdfLabel?: string;
  csvLabel?: string;
  excelLabel?: string;
  tabularDisabled?: boolean;
  pdfDisabled?: boolean;
  printDisabled?: boolean;
  iconOnly?: boolean;
}

export function ExportDropdown(props: ExportDropdownProps) {
  return <ExportDropdownSession key={JSON.stringify([props.chaveExportacao,Boolean(props.disabled),Boolean(props.loading)])} {...props}/>;
}

function ExportDropdownSession({
  extras = [],

  prepararPdf,
  prepararExcel,
  prepararCsv,
  chaveExportacao,
  snapshotExportacao,

  onImprimir = () => window.print(),
  loading = false,
  disabled = false,
  label = "Exportar",
  pdfLabel = "PDF",
  csvLabel = "CSV",
  excelLabel = "Excel (.xlsx)",
  tabularDisabled = false,
  pdfDisabled = false,
  printDisabled = false,
  iconOnly = false,
}: ExportDropdownProps) {
  const [arquivo,setArquivo]=useState<{file:File;chave:string|undefined;snapshot:unknown}|null>(null);
  const [gerando,setGerando]=useState(false);
  const emGeracao=useRef(false);
  const ativo=useRef(true);
  useEffect(()=>{ativo.current=true;return()=>{ativo.current=false};},[]);
  async function preparar(gerar: (()=>Promise<File | void>) | undefined){if(!gerar||emGeracao.current)return;emGeracao.current=true;setArquivo(null);setGerando(true);try{const file=await gerar();if(ativo.current&&file)setArquivo({file,chave:chaveExportacao,snapshot:snapshotExportacao});}catch{if(ativo.current)toast.error("Não foi possível preparar o arquivo.");}finally{emGeracao.current=false;if(ativo.current)setGerando(false);}}
  return (<>
    {arquivo&&arquivo.chave===chaveExportacao&&arquivo.snapshot===snapshotExportacao&&!disabled&&<FileShareDialog arquivo={arquivo.file} onClose={()=>setArquivo(null)}/>}
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || loading || gerando}
          aria-label={gerando || loading ? "Gerando arquivo..." : label}
          aria-busy={gerando || loading}
          title={label}
          className="min-h-11 min-w-11 gap-1.5 text-xs font-medium sm:min-h-9 sm:min-w-9"
        >
          {gerando || loading ? <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden/> : <Download className="size-3.5 text-muted-foreground" aria-hidden/>}
          <span className={iconOnly ? "sr-only" : gerando ? "inline" : "hidden sm:inline"}>{gerando ? "Gerando arquivo..." : label}</span>
          <ChevronDown aria-hidden className={iconOnly ? "hidden" : "hidden size-3 text-muted-foreground opacity-70 ml-0.5 sm:inline"} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 max-w-[calc(100vw_-_2rem)]">

        {prepararExcel && <DropdownMenuItem disabled={tabularDisabled} onSelect={()=>void preparar(prepararExcel)} className="min-h-11 gap-2 px-2 py-2 text-sm sm:min-h-9"><Table className="size-3.5" aria-hidden />{excelLabel}</DropdownMenuItem>}
        {extras.map((extra) => {
          const Icone = extra.icone ?? Table;
          return (
            <DropdownMenuItem
              key={extra.id}
              onSelect={extra.prepararArquivo?()=>void preparar(extra.prepararArquivo):extra.onSelect}
              disabled={extra.disabled}
              className="min-h-11 gap-2 px-2 py-2 text-sm sm:min-h-9"
            >
              <Icone className="size-3.5" aria-hidden />
              <div className="flex flex-col text-left min-w-0">
                <span className="font-medium leading-snug">{extra.titulo}</span>
                <span className="text-[length:var(--texto-xs)] text-muted-foreground">{extra.descricao}</span>
              </div>
            </DropdownMenuItem>
          );
        })}

        {extras.length > 0 ? (
          <DropdownMenuSeparator className="my-1 border-border/50" />
        ) : null}

        {prepararPdf && (
          <DropdownMenuItem
            disabled={pdfDisabled}
            onSelect={()=>void preparar(prepararPdf)}
            className="min-h-11 gap-2 px-2 py-2 text-sm sm:min-h-9"
          >
            <FileText className="size-3.5" />
            <div className="flex flex-col text-left min-w-0">
              <span className="font-medium leading-snug">{pdfLabel}</span>
            </div>
          </DropdownMenuItem>
        )}

        {prepararCsv && (
          <DropdownMenuItem
            disabled={tabularDisabled}
            onSelect={()=>void preparar(prepararCsv)}
            className="min-h-11 gap-2 px-2 py-2 text-sm sm:min-h-9"
          >
            <Table className="size-3.5" />
            <div className="flex flex-col text-left min-w-0">
              <span className="font-medium leading-snug">{csvLabel}</span>
            </div>
          </DropdownMenuItem>
        )}

        {onImprimir && (
          <>
            {(prepararPdf || prepararCsv || prepararExcel) && <DropdownMenuSeparator />}
            <DropdownMenuItem
              disabled={printDisabled}
              onSelect={onImprimir}
              className="min-h-11 gap-2 px-2 py-2 text-sm sm:min-h-9"
            >
              <Printer className="size-3.5" />
              <div className="flex flex-col text-left min-w-0">
                <span className="font-medium leading-snug">Imprimir</span>
              </div>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  </>);
}
