import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  FileSpreadsheet,
  FileText,
  FolderPlus,
  Plus,
  Printer,
  Receipt,
  Sparkles,
  Trash2,
} from "lucide-react";
import { apiDelete, apiGet, apiPost } from "@/lib/api";
import type { LoteComNotas } from "@/lib/fiscal";
import { useProjetoAtual } from "@/lib/projetoAtual";
import { Button, buttonVariants } from "@/components/ui/button";
import LoteCard from "@/components/LoteCard";
import LoteDialog from "@/components/LoteDialog";
import ProjetoSwitcher from "@/components/ProjetoSwitcher";
import ReadingPrefsMenu from "@/components/ReadingPrefsMenu";
import ConfirmDialog from "@/components/ConfirmDialog";

export default function Home() {
  const queryClient = useQueryClient();
  const { projetos, atual, selecionar, isPending: projetosPending, isError: projetosError } =
    useProjetoAtual();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LoteComNotas | null>(null);
  const [novoProjetoAberto, setNovoProjetoAberto] = useState(false);
  const [confirmarLimparLotes, setConfirmarLimparLotes] = useState(false);

  const projetoId = atual?.id ?? null;
  const {
    data: lotes,
    isPending: lotesPending,
    isError: lotesError,
  } = useQuery({
    queryKey: ["lotes", projetoId],
    queryFn: () => apiGet<LoteComNotas[]>(`/lotes?projeto_id=${projetoId}`),
    enabled: projetoId !== null,
  });

  const limparTodosLotes = useMutation({
    mutationFn: (id: string) => apiDelete(`/projetos/${id}/lotes`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lotes"] });
      queryClient.invalidateQueries({ queryKey: ["projetos"] });
      setConfirmarLimparLotes(false);
      toast.success("Todos os lotes do projeto foram apagados");
    },
    onError: () => toast.error("Não foi possível limpar os lotes"),
  });

  const exemplo = useMutation({
    mutationFn: () => apiPost<LoteComNotas>(`/lotes/exemplo?projeto_id=${projetoId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lotes"] });
      queryClient.invalidateQueries({ queryKey: ["projetos"] });
      toast.success("Lote de exemplo carregado");
    },
    onError: () => toast.error("Não foi possível carregar o exemplo"),
  });

  const lista = lotes ?? [];
  const semProjeto = !projetosPending && !projetosError && projetos.length === 0;
  const carregando = projetosPending || (projetoId !== null && lotesPending);
  const vazio = projetoId !== null && !lotesPending && !lotesError && lista.length === 0;
  const qtdNotas = lista.reduce((acc, l) => acc + l.notas.length, 0);
  const notasProjeto = lista.flatMap((lote) => lote.notas);

  const openNovoLote = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEditarLote = (lote: LoteComNotas) => {
    setEditing(lote);
    setDialogOpen(true);
  };

  const exportDisabled = projetoId === null;

  return (
    <div className="min-h-svh bg-[#F4F6F8] text-[#0F172A]">
      {/* Command bar */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-3 pr-2">
            <div className="flex size-10 items-center justify-center rounded-xl bg-[#0F172A] text-[#34D399] shadow-sm">
              <Receipt className="size-5" />
            </div>
            <div className="hidden leading-tight sm:block">
              <p className="font-heading text-base font-bold tracking-tight">Calculadora de Notas</p>
              <p className="text-[11px] text-[#475569]">IRRF · valores em R$</p>
            </div>
          </div>

          <ProjetoSwitcher
            projetos={projetos}
            atual={atual}
            selecionar={selecionar}
            novoAberto={novoProjetoAberto}
            setNovoAberto={setNovoProjetoAberto}
          />

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ReadingPrefsMenu />
            <div className="flex items-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
              <a
                href={exportDisabled ? undefined : `/api/export/excel?projeto_id=${projetoId}`}
                aria-disabled={exportDisabled}
                className={`${buttonVariants({ variant: "ghost", size: "sm" })} rounded-none`}
                data-testid="export-excel-button"
              >
                <FileSpreadsheet className="size-4 text-[#047857]" /> Excel
              </a>
              <span className="h-5 w-px bg-[#E2E8F0]" aria-hidden />
              <a
                href={exportDisabled ? undefined : `/api/export/pdf?projeto_id=${projetoId}`}
                aria-disabled={exportDisabled}
                className={`${buttonVariants({ variant: "ghost", size: "sm" })} rounded-none`}
                data-testid="export-pdf-button"
              >
                <FileText className="size-4 text-[#B91C1C]" /> PDF
              </a>
              <span className="h-5 w-px bg-[#E2E8F0]" aria-hidden />
              <Link
                to="/impressao"
                className={`${buttonVariants({ variant: "ghost", size: "sm" })} rounded-none`}
                data-testid="print-link-button"
              >
                <Printer className="size-4" /> Imprimir
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
        {/* Project hero */}
        {atual && (
          <section className="flex flex-wrap items-end justify-between gap-4" data-testid="projeto-hero">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#047857]">
                Projeto
              </p>
              <h1
                className="mt-1 truncate font-heading text-3xl font-bold tracking-tight sm:text-4xl"
                data-testid="projeto-hero-nome"
              >
                {atual.nome}
              </h1>
              <p className="mt-1.5 text-sm text-[#475569]" data-testid="projeto-hero-contagem">
                {lista.length} {lista.length === 1 ? "lote" : "lotes"} · {qtdNotas}{" "}
                {qtdNotas === 1 ? "nota fiscal" : "notas fiscais"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {lista.length > 0 && (
                <Button
                  variant="destructive"
                  onClick={() => setConfirmarLimparLotes(true)}
                  disabled={limparTodosLotes.isPending}
                  data-testid="clear-all-lotes-button"
                >
                  <Trash2 className="size-4" /> Limpar todos os lotes
                </Button>
              )}
              {vazio && (
                <Button
                  variant="outline"
                  onClick={() => exemplo.mutate()}
                  disabled={exemplo.isPending}
                  data-testid="load-example-button"
                >
                  <Sparkles className="size-4" /> Carregar exemplo
                </Button>
              )}
              <Button
                onClick={openNovoLote}
                className="shadow-sm transition-transform duration-150 active:scale-[0.98]"
                data-testid="add-batch-button"
              >
                <Plus className="size-4" /> Novo lote
              </Button>
            </div>
          </section>
        )}

        {(projetosError || lotesError) && (
          <div
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
            data-testid="lotes-error-banner"
          >
            Não foi possível carregar os dados. Verifique a conexão e recarregue a página.
          </div>
        )}

        {carregando && (
          <div className="grid gap-4" data-testid="lotes-loading">
            {[0, 1].map((i) => (
              <div key={i} className="h-48 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
            ))}
          </div>
        )}

        {semProjeto && (
          <EmptyState
            testId="empty-projetos"
            title="Nenhum projeto ainda"
            text="Crie um projeto para começar. Cada projeto guarda seus próprios lotes e notas — você pode ter vários e alternar entre eles."
          >
            <Button onClick={() => setNovoProjetoAberto(true)} data-testid="empty-new-project-button">
              <FolderPlus className="size-4" /> Criar projeto
            </Button>
          </EmptyState>
        )}

        {vazio && (
          <EmptyState
            testId="empty-state"
            title="Nenhum lote neste projeto"
            text="Crie um lote com o empenho e escolha se haverá retenção de IRRF. Depois, cadastre as notas e exporte em Excel ou PDF, ou imprima."
          >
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
          </EmptyState>
        )}

        <div className="flex flex-col gap-8">
          {lista.map((lote) => (
            <LoteCard key={lote.id} lote={lote} onEdit={openEditarLote} notasProjeto={notasProjeto} />
          ))}
        </div>

        {lista.length > 0 && (
          <div className="flex justify-center pt-2 no-print">
            <Button variant="outline" size="sm" onClick={openNovoLote} data-testid="add-batch-bottom-button">
              <Plus className="size-4" /> Adicionar outro lote
            </Button>
          </div>
        )}
      </main>

      {projetoId && (
        <LoteDialog open={dialogOpen} onOpenChange={setDialogOpen} lote={editing} projetoId={projetoId} />
      )}

      <ConfirmDialog
        open={confirmarLimparLotes}
        onOpenChange={setConfirmarLimparLotes}
        title="Limpar todos os lotes deste projeto?"
        description={
          <>
            Esta ação apagará permanentemente os <strong>{lista.length} lotes</strong> e as{" "}
            <strong>{qtdNotas} notas fiscais</strong> do projeto "{atual?.nome}". O projeto será
            mantido, mas não será possível recuperar os dados apagados.
          </>
        }
        confirmLabel="Sim, limpar todos os lotes"
        onConfirm={() => projetoId && limparTodosLotes.mutate(projetoId)}
        pending={limparTodosLotes.isPending}
        testId="confirm-limpar-todos-lotes"
      />
    </div>
  );
}

function EmptyState({
  testId,
  title,
  text,
  children,
}: {
  testId: string;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-16 text-center"
      data-testid={testId}
    >
      <div className="flex size-14 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
        <Receipt className="size-7" />
      </div>
      <div>
        <h2 className="font-heading text-xl font-semibold tracking-tight">{title}</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-[#475569]">{text}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}
