import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Link } from "react-router-dom";
import { apiGet } from "@/lib/api";
import { fmtBRL, fmtDataBR, fmtPct, totaisDe, type LoteComNotas } from "@/lib/fiscal";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// Print-optimized view: all lotes stacked on the same page, no interactive chrome.
export default function Imprimir() {
  const { data: lotes, isPending } = useQuery({
    queryKey: ["lotes"],
    queryFn: () => apiGet<LoteComNotas[]>("/lotes"),
  });

  const lista = lotes ?? [];
  const totais = totaisDe(lista.flatMap((l) => l.notas));
  const emitidoEm = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

  return (
    <div className="min-h-svh bg-white text-black">
      <div className="mx-auto max-w-4xl px-6 py-6">
        <div className="mb-6 flex items-center justify-between no-print">
          <Link
            to="/"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
            data-testid="back-to-home-button"
          >
            <ArrowLeft className="size-4" /> Voltar
          </Link>
          <button
            onClick={() => window.print()}
            className={buttonVariants({ variant: "default", size: "sm" })}
            data-testid="print-now-button"
          >
            <Printer className="size-4" /> Imprimir agora
          </button>
        </div>

        <div className="mb-6 border-b-2 border-black pb-3 text-center">
          <h1 className="font-heading text-2xl font-bold tracking-tight">
            Relatório de Notas Fiscais — IRRF
          </h1>
          <p className="mt-1 text-xs text-[#333333]">Emitido em {emitidoEm}</p>
        </div>

        {isPending && (
          <p className="py-12 text-center text-sm text-[#333333]" data-testid="print-loading">
            Carregando lotes…
          </p>
        )}

        {!isPending && lista.length === 0 && (
          <p className="py-12 text-center text-sm text-[#333333]" data-testid="print-empty">
            Nenhum lote para imprimir.
          </p>
        )}

        <div className="flex flex-col gap-8">
          {lista.map((lote) => {
            const t = totaisDe(lote.notas);
            return (
              <section key={lote.id} className="print-block">
                <h2 className="mb-2 text-sm font-bold uppercase tracking-wide">
                  Titulo — {lote.titulo}{" "}
                  <span className="font-normal normal-case">
                    (alíquota IRRF {fmtPct(lote.aliquota)})
                  </span>
                </h2>
                <Table className="text-xs">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="border border-black bg-black text-center text-white">
                        Nota e Data
                      </TableHead>
                      <TableHead className="border border-black bg-black text-center text-white">
                        VALOR BRUTO
                      </TableHead>
                      <TableHead className="border border-black bg-black text-center text-white">
                        IRRF
                      </TableHead>
                      <TableHead className="border border-black bg-black text-center text-white">
                        VALOR LÍQUIDO
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lote.notas.map((nota) => (
                      <tr key={nota.id} className="border-b border-[#333333]">
                        <TableCell className="border border-[#333333] py-1.5 font-mono">
                          {nota.numero} | {fmtDataBR(nota.data)}
                        </TableCell>
                        <TableCell className="border border-[#333333] py-1.5 text-right font-mono tabular-nums">
                          {fmtBRL(nota.valor_bruto)}
                        </TableCell>
                        <TableCell className="border border-[#333333] py-1.5 text-right font-mono tabular-nums">
                          {fmtBRL(nota.irrf)}
                        </TableCell>
                        <TableCell className="border border-[#333333] py-1.5 text-right font-mono tabular-nums">
                          {fmtBRL(nota.valor_liquido)}
                        </TableCell>
                      </tr>
                    ))}
                    <tr className="bg-[#F1F5F9] font-bold">
                      <TableCell className="border border-black py-1.5">
                        Totais do lote
                      </TableCell>
                      <TableCell className="border border-black py-1.5 text-right font-mono tabular-nums">
                        {fmtBRL(t.bruto)}
                      </TableCell>
                      <TableCell className="border border-black py-1.5 text-right font-mono tabular-nums">
                        {fmtBRL(t.irrf)}
                      </TableCell>
                      <TableCell className="border border-black py-1.5 text-right font-mono tabular-nums">
                        {fmtBRL(t.liquido)}
                      </TableCell>
                    </tr>
                  </TableBody>
                </Table>
              </section>
            );
          })}
        </div>

        {lista.length > 0 && (
          <div className="mt-8 border-2 border-black bg-[#F1F5F9] p-3">
            <h2 className="mb-2 text-center text-sm font-bold uppercase tracking-wide">
              Totais Gerais
            </h2>
            <div className="grid grid-cols-3 gap-3 text-center font-mono text-sm font-bold tabular-nums">
              <div>
                <p className="text-[10px] font-normal uppercase text-[#333333]">
                  Valor Bruto Total
                </p>
                <p data-testid="print-grand-bruto">{fmtBRL(totais.bruto)}</p>
              </div>
              <div>
                <p className="text-[10px] font-normal uppercase text-[#333333]">
                  Valor do IRRF Total
                </p>
                <p data-testid="print-grand-irrf">{fmtBRL(totais.irrf)}</p>
              </div>
              <div>
                <p className="text-[10px] font-normal uppercase text-[#333333]">
                  Valor Líquido Total
                </p>
                <p data-testid="print-grand-liquido">{fmtBRL(totais.liquido)}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
