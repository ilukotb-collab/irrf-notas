import { fmtBRL, type Totais } from "@/lib/fiscal";
import { cn } from "@/lib/utils";

interface Props {
  totais: Totais;
  loteId: string;
  variant?: "screen" | "print";
}

const ITEMS = [
  { key: "bruto", label: "Valor Bruto Total" },
  { key: "irrf", label: "Valor do IRRF Total" },
  { key: "liquido", label: "Valor Líquido Total" },
] as const;

// Stand-alone totals block shown below each lote's table — "Valores Totais das Notas".
export default function TotaisNotas({ totais, loteId, variant = "screen" }: Props) {
  const print = variant === "print";
  return (
    <div
      className={cn(
        "print-block",
        print ? "mt-3 border-2 border-black" : "rounded-xl border-2 border-[#0F172A] bg-white"
      )}
      data-testid={`totais-notas-${loteId}`}
    >
      <div
        className={cn(
          "flex flex-wrap items-baseline justify-between gap-2 px-4 py-2",
          print ? "border-b-2 border-black bg-[#F1F5F9]" : "rounded-t-[10px] bg-[#0F172A] text-[#F8FAFC]"
        )}
      >
        <h3 className="font-heading text-sm font-bold uppercase tracking-wide">
          Valores Totais das Notas
        </h3>
        <span
          className={cn("text-xs", print ? "text-[#333333]" : "text-[#94A3B8]")}
          data-testid={`totais-qtd-${loteId}`}
        >
          {totais.qtdNotas} {totais.qtdNotas === 1 ? "nota" : "notas"}
        </span>
      </div>
      <div className={cn("grid grid-cols-3", print ? "divide-x-2 divide-black" : "divide-x divide-[#E2E8F0]")}>
        {ITEMS.map((item) => (
          <div key={item.key} className="px-4 py-3 text-center">
            <p
              className={cn(
                "text-xs font-semibold uppercase tracking-wide",
                print ? "text-[#333333]" : "text-[#475569]"
              )}
            >
              {item.label}
            </p>
            <p
              className={cn(
                "mt-1 font-mono font-bold tabular-nums",
                print ? "text-base" : "text-lg text-[#0F172A]",
                !print && item.key === "irrf" && "text-[#047857]"
              )}
              data-testid={`total-${item.key}-${loteId}`}
            >
              {fmtBRL(totais[item.key])}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
