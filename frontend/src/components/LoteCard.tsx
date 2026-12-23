import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { apiDelete, apiPost } from "@/lib/api";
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

export default function LoteCard({ lote, onEdit }: Props) {
  const queryClient = useQueryClient();
  const [numero, setNumero] = useState("");
  const [data, setData] = useState(() => new Date().toISOString().slice(0, 10));
  const [valorStr, setValorStr] = useState("");
  const [irrfStr, setIrrfStr] = useState("");

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["lotes"] });

  const addNota = useMutation({
    mutationFn: (body: {
      numero: string;
      data: string;
      valor_bruto: number;
      irrf_manual: number | null;
    }) => apiPost(`/lotes/${lote.id}/notas`, body),
    onSuccess: () => {
      invalidate();
      setNumero("");
      setValorStr("");
      setIrrfStr("");
      toast.success("Nota fiscal adicionada");
    },
    onError: () => toast.error("Não foi possível adicionar a nota"),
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
    if (!data) {
      toast.error("Informe a data da nota");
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
      data,
      valor_bruto: valor,
      irrf_manual: irrfManual,
    });
  };

  const totais = totaisDe(lote.notas);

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

      {/* Quick add row */}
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
        <div className="flex w-40 flex-col gap-1">
          <label
            htmlFor={`nota-data-${lote.id}`}
            className="text-xs font-medium text-[#475569]"
          >
            Data
          </label>
          <Input
            id={`nota-data-${lote.id}`}
            data-testid={`input-data-nota-${lote.id}`}
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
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
      </div>

      {/* Spreadsheet table */}
      <div className="px-4 py-4">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[26%] bg-[#0F172A] text-[#F8FAFC]">
                Nota e Data
              </TableHead>
              <TableHead className="bg-[#0F172A] text-right text-[#F8FAFC]">
                VALOR BRUTO
              </TableHead>
              <TableHead className="bg-[#0F172A] text-right text-[#F8FAFC]">IRRF</TableHead>
              <TableHead className="bg-[#0F172A] text-right text-[#F8FAFC]">
                VALOR LÍQUIDO
              </TableHead>
              <TableHead className="w-12 bg-[#0F172A]" aria-label="Ações" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {lote.notas.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-8 text-center text-sm text-[#94A3B8]"
                  data-testid={`lote-empty-${lote.id}`}
                >
                  Nenhuma nota neste lote — adicione a primeira acima.
                </TableCell>
              </TableRow>
            ) : (
              lote.notas.map((nota) => (
                <motion.tr
                  key={nota.id}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className="border-b border-[#E2E8F0] hover:bg-[#F8FAFC]"
                  data-testid={`nota-row-${nota.id}`}
                >
                  <TableCell className="py-2 pl-3 font-mono text-sm">
                    {nota.numero}{" "}
                    <span className="text-[#94A3B8]">| {fmtDataBR(nota.data)}</span>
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
                  </TableCell>
                </motion.tr>
              ))
            )}
            {/* Totals footer */}
            <TableRow className="bg-[#F1F5F9] font-semibold hover:bg-[#F1F5F9]">
              <TableCell className="py-2.5 pl-3 text-sm text-[#334155]">
                Totais do lote ({totais.qtdNotas} {totais.qtdNotas === 1 ? "nota" : "notas"})
              </TableCell>
              <TableCell
                className="py-2.5 text-right font-mono text-sm tabular-nums"
                data-testid={`total-bruto-${lote.id}`}
              >
                {fmtBRL(totais.bruto)}
              </TableCell>
              <TableCell
                className="py-2.5 text-right font-mono text-sm tabular-nums"
                data-testid={`total-irrf-${lote.id}`}
              >
                {fmtBRL(totais.irrf)}
              </TableCell>
              <TableCell
                className="py-2.5 text-right font-mono text-sm tabular-nums"
                data-testid={`total-liquido-${lote.id}`}
              >
                {fmtBRL(totais.liquido)}
              </TableCell>
              <TableCell />
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
