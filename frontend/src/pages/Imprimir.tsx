import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer, Receipt } from "lucide-react";
import { Link } from "react-router-dom";
import { apiGet } from "@/lib/api";
import { fmtBRL, fmtDataBR, fmtPct, totaisDe, type LoteComNotas } from "@/lib/fiscal";
import { useProjetoAtual } from "@/lib/projetoAtual";
import { buttonVariants } from "@/components/ui/button";
import TotaisNotas from "@/components/TotaisNotas";
import { Checkbox } from "@/components/ui/checkbox";

// Print-optimized report of the open project with selectable lotes.
export default function Imprimir() {
  const { atual, isPending: projetosPending } = useProjetoAtual();
  const projetoId = atual?.id ?? null;
  const { data: lotes, isPending: lotesPending } = useQuery({
    queryKey: ["lotes", projetoId],
    queryFn: () => apiGet<LoteComNotas[]>(`/lotes?projeto_id=${projetoId}`),
    enabled: projetoId !== null,
  });

  const lista = lotes ?? [];
  const [lotesSelecionados, setLotesSelecionados] = useState<Set<string>>(() => new Set());

  // Ao carregar/trocar o projeto, todos os lotes começam selecionados.
  useEffect(() => {
    setLotesSelecionados(new Set((lotes ?? []).map((lote) => lote.id)));
  }, [lotes]);

  const listaSelecionada = lista.filter((lote) => lotesSelecionados.has(lote.id));
  const todosSelecionados = lista.length > 0 && listaSelecionada.length === lista.length;
  const isPending = projetosPending || (projetoId !== null && lotesPending);
  const emitidoEm = new Date().toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" });
  const qtdNotas = listaSelecionada.reduce((acc, l) => acc + l.notas.length, 0);

  return (
    <div className="min-h-svh bg-[#E9EDF1] text-black print:bg-white">
      {/* Toolbar (screen only) */}
      <div className="sticky top-0 z-10 border-b border-[#CBD5E1] bg-white/90 backdrop-blur no-print">
        <div className="mx-auto flex max-w-[210mm] items-center justify-between px-4 py-3">
          <Link
            to="/"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
            data-testid="back-to-home-button"
          >
            <ArrowLeft className="size-4" /> Voltar
          </Link>
          <p className="text-xs text-[#475569]">Prévia de impressão · A4</p>
          <button
            onClick={() => window.print()}
            disabled={isPending || listaSelecionada.length === 0}
            className={buttonVariants({ variant: "default", size: "sm" })}
            data-testid="print-now-button"
          >
            <Printer className="size-4" /> Imprimir agora
          </button>
        </div>
      </div>

      {/* Lote selection (screen only) */}
      {!isPending && lista.length > 0 && (
        <section
          className="no-print mx-auto mt-6 w-full max-w-[210mm] rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-sm"
          aria-label="Selecionar lotes para impressão"
          data-testid="print-lote-selection"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Lotes para imprimir</h2>
              <p className="mt-0.5 text-xs text-[#64748B]" aria-live="polite">
                {listaSelecionada.length} de {lista.length}{" "}
                {lista.length === 1 ? "lote selecionado" : "lotes selecionados"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setLotesSelecionados(new Set(lista.map((lote) => lote.id)))}
                disabled={todosSelecionados}
                className={buttonVariants({ variant: "outline", size: "sm" })}
                data-testid="select-all-print-lotes"
              >
                Selecionar todos
              </button>
              <button
                type="button"
                onClick={() => setLotesSelecionados(new Set())}
                disabled={listaSelecionada.length === 0}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
                data-testid="deselect-all-print-lotes"
              >
                Desmarcar todos
              </button>
            </div>
          </div>
          <div className="mt-3 grid gap-2 border-t border-[#E2E8F0] pt-3 sm:grid-cols-2">
            {lista.map((lote) => (
              <label
                key={lote.id}
                className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-[#334155] hover:bg-[#F8FAFC]"
              >
                <Checkbox
                  checked={lotesSelecionados.has(lote.id)}
                  onCheckedChange={(checked) => {
                    setLotesSelecionados((atual) => {
                      const proximo = new Set(atual);
                      if (checked === true) proximo.add(lote.id);
                      else proximo.delete(lote.id);
                      return proximo;
                    });
                  }}
                  data-testid={`checkbox-print-lote-${lote.id}`}
                />
                <span className="min-w-0 flex-1 truncate" title={lote.titulo}>
                  {lote.titulo}
                </span>
                <span className="shrink-0 text-xs text-[#64748B]">
                  {lote.notas.length} {lote.notas.length === 1 ? "nota" : "notas"}
                </span>
              </label>
            ))}
          </div>
        </section>
      )}

      {/* A4 sheet */}
      <article
        className="print-sheet mx-auto my-8 max-w-[210mm] bg-white shadow-[0_10px_40px_-12px_rgba(15,23,42,0.35)] print:my-0 print:max-w-none print:shadow-none"
        data-testid="print-sheet"
      >
        {/* Letterhead */}
        <div className="h-2 bg-[#0F172A]" />
        <div className="h-1 bg-[#059669]" />
        <header className="flex items-start justify-between gap-6 px-10 pb-5 pt-7">
          <div className="flex items-start gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-[#0F172A] text-[#34D399]">
              <Receipt className="size-5" />
            </div>
            <div>
              <h1 className="font-heading text-xl font-bold tracking-tight">
                Relatório de Notas Fiscais — IRRF
              </h1>
              <p className="mt-0.5 text-sm text-[#334155]" data-testid="print-projeto-nome">
                Projeto: <strong>{atual?.nome ?? "—"}</strong>
              </p>
            </div>
          </div>
          <div className="text-right text-xs leading-relaxed text-[#475569]">
            <p>Emitido em</p>
            <p className="font-semibold text-[#0F172A]">{emitidoEm}</p>
            <p className="mt-1">
              {listaSelecionada.length} {listaSelecionada.length === 1 ? "lote" : "lotes"} · {qtdNotas}{" "}
              {qtdNotas === 1 ? "nota" : "notas"}
            </p>
          </div>
        </header>
        <div className="mx-10 border-t border-[#CBD5E1]" />

        <div className="flex flex-col gap-10 px-10 py-8">
          {isPending && (
            <p className="py-12 text-center text-sm text-[#475569]" data-testid="print-loading">
              Carregando lotes…
            </p>
          )}

          {!isPending && lista.length === 0 && (
            <p className="py-12 text-center text-sm text-[#475569]" data-testid="print-empty">
              Nenhum lote para imprimir neste projeto.
            </p>
          )}

          {!isPending && lista.length > 0 && listaSelecionada.length === 0 && (
            <p className="py-12 text-center text-sm text-[#475569]" data-testid="print-none-selected">
              Nenhum lote selecionado. Marque ao menos um lote na área de seleção para incluí-lo na
              impressão.
            </p>
          )}

          {listaSelecionada.map((lote) => {
            const t = totaisDe(lote.notas);
            return (
              <section key={lote.id} className="print-block" data-testid={`print-lote-${lote.id}`}>
                <div className="mb-3 flex items-end justify-between gap-4 border-b-2 border-[#059669] pb-1.5">
                  <h2 className="font-heading text-base font-bold tracking-tight">{lote.titulo}</h2>
                  <p className="text-xs text-[#047857]">
                    {lote.sem_irrf ? (
                      <strong>Sem retenção de IRRF</strong>
                    ) : (
                      <>Alíquota IRRF <strong>{fmtPct(lote.aliquota)}</strong></>
                    )}
                  </p>
                </div>
                <table className="w-full border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-[#0F172A] text-white">
                      <th className="px-2 py-2 text-center font-semibold">Seq.</th>
                      <th className="px-3 py-2 text-center font-semibold">Nº Nota</th>
                      <th className="px-3 py-2 text-center font-semibold">Data</th>
                      <th className="px-3 py-2 text-right font-semibold">Valor Bruto</th>
                      <th className="px-3 py-2 text-right font-semibold">IRRF</th>
                      <th className="px-3 py-2 text-right font-semibold">Valor Líquido</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lote.notas.map((nota, i) => (
                      <tr
                        key={nota.id}
                        className={`border-b border-[#E2E8F0] ${i % 2 ? "bg-[#F8FAFC]" : "bg-white"}`}
                      >
                        <td className="px-2 py-1.5 text-center font-mono text-[#64748B]">{i + 1}</td>
                        <td className="px-3 py-1.5 text-center font-mono">{nota.numero}</td>
                        <td className="px-3 py-1.5 text-center font-mono">{fmtDataBR(nota.data)}</td>
                        <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                          {fmtBRL(nota.valor_bruto)}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                          {fmtBRL(nota.irrf)}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                          {fmtBRL(nota.valor_liquido)}
                        </td>
                      </tr>
                    ))}
                    {lote.notas.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-4 text-center text-[#475569]">
                          Sem notas neste lote.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                <TotaisNotas totais={t} loteId={lote.id} variant="print" />
              </section>
            );
          })}
        </div>

        <footer className="mx-10 flex justify-between border-t border-[#CBD5E1] py-4 text-[10px] text-[#475569]">
          <span>Calculadora de Notas Fiscais</span>
          <span>{atual?.nome}</span>
        </footer>
      </article>
    </div>
  );
}
