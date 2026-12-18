import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useClientReady } from "@/hooks/use-client-ready";
import { cn } from "@/lib/utils";

export function FiltroRelatorio({
  rotulo,
  valor,
  opcoes,
  onChange,
  largura = "w-full sm:w-40",
  className,
  pronto = true,
}: {
  rotulo: string;
  valor: string;
  opcoes: { valor: string; rotulo: string; disabled?: boolean }[];
  onChange: (valor: string) => void;
  /** Largura do gatilho; largura fixa evita quebrar a barra em duas linhas. */
  largura?: string;
  className?: string;
  pronto?: boolean;
}) {
  const hidratado = useClientReady();
  return (
    <Select disabled={!hidratado || !pronto} value={valor} items={opcoes.map(opcao => ({ value: opcao.valor, label: opcao.rotulo }))} onValueChange={onChange}>
      <SelectTrigger aria-label={rotulo} title={rotulo} className={cn("min-h-11 min-w-0 max-w-full sm:min-h-9 sm:h-9 md:text-xs", largura, className)}>
        <SelectValue>{opcoes.find((opcao) => opcao.valor === valor)?.rotulo}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {opcoes.map((opcao) => (
            <SelectItem
              key={opcao.valor}
              value={opcao.valor}
              disabled={opcao.disabled}
            >
              {opcao.rotulo}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
