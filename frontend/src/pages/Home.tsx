import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { FileSpreadsheet, FileText, Plus, Printer, Receipt, Sparkles } from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import { totaisDe, type LoteComNotas } from "@/lib/fiscal";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import GrandSummaryBar from "@/components/GrandSummaryBar";
import LoteCard from "@/components/LoteCard";
import LoteDialog from "@/components/LoteDialog";

export default function Home() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LoteComNotas | null>(null);

  const {
    data: lotes,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["lotes"],
    queryFn: () => apiGet<LoteComNotas[]>("/lotes"),
  });

  const exemplo = useMutation({
    mutationFn: () => apiPost<LoteComNotas>("/lotes/exemplo"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lotes"] });
      toast.success("Lote de exemplo carregado");
    },
    onError: () => toast.error("Não foi possível carregar o exemplo"),
  });

  const lista = lotes ?? [];
  const totais = totaisDe(lista.flatMap((l) => l.notas));
  const vazio = !isPending && !isError && lista.length === 0;

  const openNovoLote = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEditarLote = (lote: LoteComNotas) => {
    setEditing(lote);
    setDialogOpen(true);
  };

  return (
    <div className="min-h-svh bg-[#F8FAFC] text-[#0F172A]">
      {/* Command bar */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white/95 backdrop-blur no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-[#0F172A] text-[#34D399]">
              <Receipt className="size-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-heading text-lg font-bold tracking-tight">
                Calculadora de Notas Fiscais
              </h1>
              <p className="text-xs text-[#475569]">
                IRRF sobre notas · valores em reais (R$)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {vazio && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => exemplo.mutate()}
                disabled={exemplo.isPending}
                data-testid="load-example-button"
              >
                <Sparkles className="size-4" /> Carregar exemplo
              </Button>
            )}
            <a
              href="/api/export/excel"
              className={buttonVariants({ variant: "outline", size: "sm" })}
              data-testid="export-excel-button"
            >
              <FileSpreadsheet className="size-4" /> Excel (.xlsx)
            </a>
            <a
              href="/api/export/pdf"
              className={buttonVariants({ variant: "outline", size: "sm" })}
              data-testid="export-pdf-button"
            >
              <FileText className="size-4" /> Exportar PDF
            </a>
            <Link
              to="/impressao"
              className={buttonVariants({ variant: "outline", size: "sm" })}
              data-testid="print-link-button"
            >
              <Printer className="size-4" /> Imprimir
            </Link>
            <Button size="sm" onClick={openNovoLote} data-testid="add-batch-button">
              <Plus className="size-4" /> Novo lote
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
        <GrandSummaryBar totais={totais} qtdLotes={lista.length} />

        {isError && (
          <div
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
            data-testid="lotes-error-banner"
          >
            Não foi possível carregar os lotes. Verifique a conexão e recarregue a página.
          </div>
        )}

        {isPending && (
          <div className="grid gap-4" data-testid="lotes-loading">
            {[0, 1].map((i) => (
              <div key={i} className="h-48 animate-pulse rounded-xl border border-[#E2E8F0] bg-white" />
            ))}
          </div>
        )}

        {vazio && (
          <div
            className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-14 text-center"
            data-testid="empty-state"
          >
            <div className="flex size-14 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
              <Receipt className="size-7" />
            </div>
            <div>
              <h2 className="font-heading text-xl font-semibold tracking-tight">
                Nenhum lote de notas ainda
              </h2>
              <p className="mt-1 max-w-md text-sm text-[#475569]">
                Crie um lote com o nome da empresa e a alíquota de IRRF, depois cadastre as notas.
                Ao final, exporte tudo em Excel ou PDF.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={openNovoLote} data-testid="empty-state-new-batch-button">
                <Plus className="size-4" /> Criar primeiro lote
              </Button>
              <Button
                variant="outline"
                onClick={() => exemplo.mutate()}
                disabled={exemplo.isPending}
                data-testid="empty-state-example-button"
              >
                <Sparkles className="size-4" /> Carregar exemplo
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-6">
          {lista.map((lote) => (
            <LoteCard key={lote.id} lote={lote} onEdit={openEditarLote} />
          ))}
        </div>
      </main>

      <LoteDialog open={dialogOpen} onOpenChange={setDialogOpen} lote={editing} />
    </div>
  );
}
