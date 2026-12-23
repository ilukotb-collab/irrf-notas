import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  Check,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { apiDelete, apiPatch, apiPost } from "@/lib/api";
import {
  fmtBRL,
  fmtDataBR,
  fmtPct,
  parseBRL,
  totaisDe,
  type LoteComNotas,
} from "@/lib/fiscal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import TotaisNotas from "@/components/TotaisNotas";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Props {
  lote: LoteComNotas;
  onEdit: (lote: LoteComNotas) => void;
}

interface EditState {
  numero: string;
  valorStr: string;
  irrfStr: string;
}

export default function LoteCard({ lote, onEdit }: Props) {
  const queryClient = useQueryClient();
  const [numero, setNumero] = useState("");
  const [valorStr, setValorStr] = useState("");
  const [irrfStr, setIrrfStr] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit, setEdit] = useState<EditState>({ numero: "", valorStr: "", irrfStr: "" });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["lotes"] });

  const addNota = useMutation({
    mutationFn: (body: { numero: string; valor_bruto: number; irrf_manual: number | null }) =>
      apiPost(`/lotes/${lote.id}/notas`, body),
    onSuccess: () => {
      invalidate();
      setNumero("");
      setValorStr("");
      setIrrfStr("");
      toast.success("Nota fiscal adicionada");
    },
    onError: () => toast.error("Não foi possível adicionar a nota"),
  });

  const updateNota = useMutation({
    mutationFn: ({
      notaId,
      body,
    }: {
      notaId: string;
      body: { numero?: string; valor_bruto?: number; irrf_manual?: number | null };
    }) => apiPatch(`/notas/${notaId}`, body),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      toast.success("Nota atualizada");
    },
    onError: () => toast.error("Não foi possível atualizar a nota"),
  });

  const updateLote = useMutation({
    mutationFn: (body: { data: string }) => apiPatch(`/lotes/${lote.id}`, body),
    onSuccess: () => {
      invalidate();
      toast.success("Data do lote atualizada — todas as notas herdam a nova data");
    },
    onError: () => toast.error("Não foi possível atualizar a data do lote"),
  });

  const deleteNota = useMutation({
    mutationFn: (notaId: string) => apiDelete(`/notas/${notaId}`),
    onSuccess: () => {
      invalidate();
      toast.success("Nota removida");
    },
    onError: () => toast.error("Não foi possível remover a nota"),
  });

  const deleteLote = useMutation({
    mutationFn: () => apiDelete(`/lotes/${lote.id}`),
    onSuccess: () => {
      invalidate();
      toast.success(`Lote "${lote.titulo}" excluído`);
    },
    onError: () => toast.error("Não foi possível excluir o lote"),
  });

  const submitNota = () => {
    const valor = parseBRL(valorStr);
    if (!numero.trim()) {
      toast.error("Informe o número da nota");
      return;
    }
    if (valor === null || valor <= 0) {
      toast.error("Informe um valor bruto válido (ex.: 400,40)");
      return;
    }
    const irrfManual = irrfStr.trim() ? parseBRL(irrfStr) : null;
    if (irrfStr.trim() && irrfManual === null) {
      toast.error("Valor de IRRF manual inválido");
      return;
    }
    addNota.mutate({
      numero: numero.trim(),
      valor_bruto: valor,
      irrf_manual: irrfManual,
    });
  };

  const startEdit = (notaId: string) => {
    const nota = lote.notas.find((n) => n.id === notaId);
    if (!nota) return;
    setEditingId(notaId);
    setEdit({
      numero: nota.numero,
      valorStr: nota.valor_bruto.toFixed(2).replace(".", ","),
      irrfStr: nota.irrf_manual === null ? "" : nota.irrf_manual.toFixed(2).replace(".", ","),
    });
  };

  const submitEdit = (notaId: string) => {
    const valor = parseBRL(edit.valorStr);
    if (!edit.numero.trim()) {
      toast.error("Informe o número da nota");
      return;
    }
    if (valor === null || valor <= 0) {
      toast.error("Informe um valor bruto válido (ex.: 400,40)");
      return;
    }
    const irrfManual = edit.irrfStr.trim() ? parseBRL(edit.irrfStr) : null;
    if (edit.irrfStr.trim() && irrfManual === null) {
      toast.error("Valor de IRRF manual inválido");
      return;
    }
    updateNota.mutate({
      notaId,
      body: { numero: edit.numero.trim(), valor_bruto: valor, irrf_manual: irrfManual },
    });
  };

  const totais = totaisDe(lote.notas);

  // Live preview of the note being typed (same formula as the backend's compute_irrf).
  const previewValor = parseBRL(valorStr);
  const previewManual = irrfStr.trim() ? parseBRL(irrfStr) : null;
  const preview =
    previewValor !== null && previewValor > 0 && (!irrfStr.trim() || previewManual !== null)
      ? (() => {
          const irrf =
            previewManual ?? Math.round(previewValor * lote.aliquota) / 100;
          return { bruto: previewValor, irrf, liquido: Math.round((previewValor - irrf) * 100) / 100 };
        })()
      : null;

  return (
    <section
      className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm print-block"
      data-testid="lote-card"
    >
      {/* Lote header — the "Titulo" bar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-[#E2E8F0] bg-[#ECFDF5] px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#047857]">
            Titulo
          </p>
          <h2
            className="truncate font-heading text-lg font-semibold tracking-tight text-[#0F172A]"
            data-testid="lote-titulo"
          >
            {lote.titulo}
          </h2>
        </div>
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`lote-data-${lote.id}`}
            className="text-[11px] font-semibold uppercase tracking-wider text-[#047857]"
          >
            Data do lote
          </label>
          <Input
            id={`lote-data-${lote.id}`}
            data-testid={`input-lote-data-${lote.id}`}
            type="date"
            value={lote.data}
            onChange={(e) => e.target.value && updateLote.mutate({ data: e.target.value })}
            className="h-8 w-40 bg-white font-mono"
          />
        </div>
        <Badge
          className="bg-white font-mono text-[#065F46] ring-1 ring-[#A7F3D0]"
          data-testid="lote-aliquota-badge"
        >
          IRRF {fmtPct(lote.aliquota)}
        </Badge>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Ações do lote ${lote.titulo}`}
                data-testid={`lote-actions-button-${lote.id}`}
              />
            }
          >
            <MoreVertical className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => onEdit(lote)}
              data-testid={`lote-edit-button-${lote.id}`}
            >
              <Pencil className="size-4" /> Editar lote
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => deleteLote.mutate()}
              disabled={deleteLote.isPending}
              data-testid={`lote-delete-button-${lote.id}`}
            >
              <Trash2 className="size-4" /> Excluir lote
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Prévia dos totais do lote — visible without scrolling to the bottom */}
      <div
        className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-[#E2E8F0] bg-white px-4 py-2.5"
        data-testid={`totais-preview-${lote.id}`}
      >
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
          Prévia dos totais · {totais.qtdNotas} {totais.qtdNotas === 1 ? "nota" : "notas"}
        </span>
        <span className="text-sm">
          <span className="text-[#475569]">Bruto </span>
          <strong className="font-mono" data-testid={`preview-bruto-${lote.id}`}>
            {fmtBRL(totais.bruto)}
          </strong>
        </span>
        <span className="text-sm">
          <span className="text-[#475569]">IRRF </span>
          <strong className="font-mono text-[#047857]" data-testid={`preview-irrf-${lote.id}`}>
            {fmtBRL(totais.irrf)}
          </strong>
        </span>
        <span className="text-sm">
          <span className="text-[#475569]">Líquido </span>
          <strong className="font-mono" data-testid={`preview-liquido-${lote.id}`}>
            {fmtBRL(totais.liquido)}
          </strong>
        </span>
        {preview && (
          <span
            className="rounded-md bg-[#FEF3C7] px-2 py-0.5 text-xs text-[#92400E]"
            data-testid={`preview-com-nota-${lote.id}`}
          >
            Com a nota em digitação: bruto {fmtBRL(totais.bruto + preview.bruto)} · IRRF{" "}
            {fmtBRL(totais.irrf + preview.irrf)} · líquido{" "}
            {fmtBRL(totais.liquido + preview.liquido)}
          </span>
        )}
      </div>

      {/* Quick add row — notes inherit the lote date automatically */}
      <div className="flex flex-wrap items-end gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <div className="flex w-28 flex-col gap-1">
          <label
            htmlFor={`nota-numero-${lote.id}`}
            className="text-xs font-medium text-[#475569]"
          >
            Nº da nota
          </label>
          <Input
            id={`nota-numero-${lote.id}`}
            data-testid={`input-numero-nota-${lote.id}`}
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitNota()}
            placeholder="3125"
            className="h-8 bg-white font-mono"
          />
        </div>
        <div className="flex w-36 flex-col gap-1">
          <label
            htmlFor={`nota-valor-${lote.id}`}
            className="text-xs font-medium text-[#475569]"
          >
            Valor bruto (R$)
          </label>
          <Input
            id={`nota-valor-${lote.id}`}
            data-testid={`input-valor-bruto-${lote.id}`}
            value={valorStr}
            onChange={(e) => setValorStr(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitNota()}
            placeholder="400,40"
            inputMode="decimal"
            className="h-8 bg-white text-right font-mono"
          />
        </div>
        <div className="flex w-36 flex-col gap-1">
          <label
            htmlFor={`nota-irrf-${lote.id}`}
            className="text-xs font-medium text-[#475569]"
          >
            IRRF manual (opcional)
          </label>
          <Input
            id={`nota-irrf-${lote.id}`}
            data-testid={`input-irrf-manual-${lote.id}`}
            value={irrfStr}
            onChange={(e) => setIrrfStr(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitNota()}
            placeholder="automático"
            inputMode="decimal"
            className="h-8 bg-white text-right font-mono"
          />
        </div>
        <Button
          size="sm"
          onClick={submitNota}
          disabled={addNota.isPending}
          data-testid={`add-nota-button-${lote.id}`}
        >
          <Plus className="size-4" /> Adicionar nota
        </Button>
        {preview && (
          <p
            className="pb-1.5 font-mono text-xs text-[#475569]"
            data-testid={`nota-preview-${lote.id}`}
          >
            Prévia desta nota: IRRF {fmtBRL(preview.irrf)} · Líquido {fmtBRL(preview.liquido)}
          </p>
        )}
      </div>

      {/* Spreadsheet table */}
      <div className="px-4 py-4">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[14%] bg-[#0F172A] text-center text-[#F8FAFC]">
                Nº Nota
              </TableHead>
              <TableHead className="w-[14%] bg-[#0F172A] text-center text-[#F8FAFC]">
                Data
              </TableHead>
              <TableHead className="bg-[#0F172A] text-right text-[#F8FAFC]">
                VALOR BRUTO
              </TableHead>
              <TableHead className="bg-[#0F172A] text-right text-[#F8FAFC]">IRRF</TableHead>
              <TableHead className="bg-[#0F172A] text-right text-[#F8FAFC]">
                VALOR LÍQUIDO
              </TableHead>
              <TableHead className="w-20 bg-[#0F172A]" aria-label="Ações" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {lote.notas.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-8 text-center text-sm text-[#94A3B8]"
                  data-testid={`lote-empty-${lote.id}`}
                >
                  Nenhuma nota neste lote — adicione a primeira acima.
                </TableCell>
              </TableRow>
            ) : (
              lote.notas.map((nota) =>
                editingId === nota.id ? (
                  <tr
                    key={nota.id}
                    className="border-b border-[#E2E8F0] bg-[#ECFDF5]"
                    data-testid={`nota-edit-row-${nota.id}`}
                  >
                    <TableCell className="py-2 text-center">
                      <Input
                        value={edit.numero}
                        onChange={(e) => setEdit({ ...edit, numero: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && submitEdit(nota.id)}
                        className="mx-auto h-7 w-24 bg-white text-center font-mono"
                        aria-label="Número da nota"
                        data-testid={`edit-numero-${nota.id}`}
                      />
                    </TableCell>
                    <TableCell className="py-2 text-center font-mono text-sm text-[#475569]">
                      {fmtDataBR(lote.data)}
                    </TableCell>
                    <TableCell className="py-2 text-right">
                      <Input
                        value={edit.valorStr}
                        onChange={(e) => setEdit({ ...edit, valorStr: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && submitEdit(nota.id)}
                        className="ml-auto h-7 w-28 bg-white text-right font-mono"
                        inputMode="decimal"
                        aria-label="Valor bruto"
                        data-testid={`edit-valor-${nota.id}`}
                      />
                    </TableCell>
                    <TableCell className="py-2 text-right">
                      <Input
                        value={edit.irrfStr}
                        onChange={(e) => setEdit({ ...edit, irrfStr: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && submitEdit(nota.id)}
                        placeholder="automático"
                        className="ml-auto h-7 w-28 bg-white text-right font-mono"
                        inputMode="decimal"
                        aria-label="IRRF manual"
                        data-testid={`edit-irrf-${nota.id}`}
                      />
                    </TableCell>
                    <TableCell className="py-2 text-right font-mono text-sm text-[#94A3B8]">
                      —
                    </TableCell>
                    <TableCell className="py-2 pr-3 text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Salvar nota"
                          onClick={() => submitEdit(nota.id)}
                          disabled={updateNota.isPending}
                          data-testid={`save-nota-button-${nota.id}`}
                          className="text-[#059669]"
                        >
                          <Check className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Cancelar edição"
                          onClick={() => setEditingId(null)}
                          data-testid={`cancel-nota-button-${nota.id}`}
                          className="text-[#94A3B8]"
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </tr>
                ) : (
                  <motion.tr
                    key={nota.id}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="border-b border-[#E2E8F0] hover:bg-[#F8FAFC]"
                    data-testid={`nota-row-${nota.id}`}
                  >
                    <TableCell
                      className="py-2 text-center font-mono text-sm"
                      data-testid={`nota-numero-${nota.id}`}
                    >
                      {nota.numero}
                    </TableCell>
                    <TableCell
                      className="py-2 text-center font-mono text-sm text-[#475569]"
                      data-testid={`nota-data-${nota.id}`}
                    >
                      {fmtDataBR(lote.data)}
                    </TableCell>
                    <TableCell className="py-2 text-right font-mono text-sm tabular-nums">
                      {fmtBRL(nota.valor_bruto)}
                    </TableCell>
                    <TableCell className="py-2 text-right font-mono text-sm tabular-nums">
                      {fmtBRL(nota.irrf)}
                      {nota.irrf_manual !== null && (
                        <Badge className="ml-2 bg-[#FEF3C7] text-[10px] text-[#92400E]">
                          manual
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="py-2 text-right font-mono text-sm tabular-nums">
                      {fmtBRL(nota.valor_liquido)}
                    </TableCell>
                    <TableCell className="py-2 pr-3 text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Editar nota ${nota.numero}`}
                          onClick={() => startEdit(nota.id)}
                          data-testid={`edit-nota-button-${nota.id}`}
                          className="text-[#94A3B8] hover:text-[#059669]"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Excluir nota ${nota.numero}`}
                          onClick={() => deleteNota.mutate(nota.id)}
                          disabled={deleteNota.isPending}
                          data-testid={`delete-nota-button-${nota.id}`}
                          className="text-[#94A3B8] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </motion.tr>
                )
              )
            )}
          </TableBody>
        </Table>
        <div className="mt-5">
          <TotaisNotas totais={totais} loteId={lote.id} />
        </div>
      </div>
    </section>
  );
}
