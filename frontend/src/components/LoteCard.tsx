import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  Check,
  Eraser,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, apiDelete, apiPatch, apiPost } from "@/lib/api";
import {
  fmtBRL,
  fmtDataBR,
  fmtPct,
  parseBRL,
  proximoNumero,
  totaisDe,
  type LoteComNotas,
  type NotaOut,
} from "@/lib/fiscal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import TotaisNotas from "@/components/TotaisNotas";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
  notasProjeto: NotaOut[];
}

type AcaoDuplicidade =
  | { tipo: "adicionar"; numero: string; numeroExistente: string }
  | { tipo: "editar"; notaId: string; numero: string; numeroExistente: string };

interface EditState {
  numero: string;
  data: string;
  valorStr: string;
  irrfStr: string;
}

interface NovaNota {
  numero: string;
  data: string;
  valor_bruto: number;
  irrf_manual: number | null;
}

function mensagemErroApi(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const body = error.body as { detail?: unknown } | null;
    if (typeof body?.detail === "string" && body.detail.trim()) {
      return `${fallback}: ${body.detail}`;
    }
    if (Array.isArray(body?.detail)) {
      const detalhes = body.detail
        .map((item) => {
          if (item && typeof item === "object" && "msg" in item) {
            return String((item as { msg: unknown }).msg);
          }
          return "";
        })
        .filter(Boolean);
      if (detalhes.length) return `${fallback}: ${detalhes.join("; ")}`;
    }
    return `${fallback} (HTTP ${error.status})`;
  }
  if (error instanceof Error && error.message) return `${fallback}: ${error.message}`;
  return fallback;
}

export default function LoteCard({ lote, onEdit, notasProjeto }: Props) {
  const queryClient = useQueryClient();
  const [numero, setNumero] = useState("");
  const [data, setData] = useState(lote.data);
  const [valorStr, setValorStr] = useState("");
  const semIRRF = lote.sem_irrf === true;
  const [irrfStr, setIrrfStr] = useState("");
  // Both unchecked by default (user's choice)
  const [herdarData, setHerdarData] = useState(false);
  const [sequencia, setSequencia] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit, setEdit] = useState<EditState>({ numero: "", data: "", valorStr: "", irrfStr: "" });

  const [confirmar, setConfirmar] = useState<null | "notas" | "lote">(null);
  const [confirmarDuplicidade, setConfirmarDuplicidade] = useState<AcaoDuplicidade | null>(null);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["lotes"] });
    queryClient.invalidateQueries({ queryKey: ["projetos"] });
  };
  const ultimaNota = lote.notas.at(-1);

  const addNota = useMutation({
    mutationFn: (body: NovaNota) => apiPost(`/lotes/${lote.id}/notas`, body),
    onSuccess: (_saved, sent) => {
      invalidate();
      // Prefill the next note from the one just added, per the two checkboxes
      setNumero(sequencia ? (proximoNumero(sent.numero) ?? "") : "");
      setData(herdarData ? sent.data : lote.data);
      setValorStr("");
      setIrrfStr("");
      toast.success("Nota fiscal adicionada");
    },
    onError: (error) => toast.error(mensagemErroApi(error, "Não foi possível adicionar a nota")),
  });

  const toggleHerdarData = (checked: boolean) => {
    setHerdarData(checked);
    setData(checked && ultimaNota ? ultimaNota.data : lote.data);
  };

  const toggleSequencia = (checked: boolean) => {
    setSequencia(checked);
    if (checked && ultimaNota && !numero.trim()) setNumero(proximoNumero(ultimaNota.numero) ?? "");
  };

  const updateNota = useMutation({
    mutationFn: ({
      notaId,
      body,
    }: {
      notaId: string;
      body: { numero?: string; data?: string; valor_bruto?: number; irrf_manual?: number | null };
    }) => apiPatch(`/notas/${notaId}`, body),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      toast.success("Nota atualizada");
    },
    onError: (error) => toast.error(mensagemErroApi(error, "Não foi possível atualizar a nota")),
  });

  const updateLote = useMutation({
    mutationFn: (body: { data: string }) => apiPatch(`/lotes/${lote.id}`, body),
    onSuccess: (_saved, sent) => {
      invalidate();
      if (!herdarData) setData(sent.data);
      toast.success("Data aplicada a todas as notas do lote");
    },
    onError: () => toast.error("Não foi possível aplicar a data"),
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
      setConfirmar(null);
      toast.success(`Lote "${lote.titulo}" apagado`);
    },
    onError: () => toast.error("Não foi possível apagar o lote"),
  });

  const clearNotas = useMutation({
    mutationFn: () => apiDelete(`/lotes/${lote.id}/notas`),
    onSuccess: () => {
      invalidate();
      setConfirmar(null);
      setEditingId(null);
      toast.success(`Todas as notas de "${lote.titulo}" foram apagadas`);
    },
    onError: () => toast.error("Não foi possível apagar as notas"),
  });

  const numeroDuplicado = (numeroInformado: string, notaAtualId?: string) => {
    const normalizar = (valor: string) =>
      valor.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR");
    const numeroNormalizado = normalizar(numeroInformado);
    if (!numeroNormalizado) return undefined;
    return notasProjeto.find(
      (nota) => nota.id !== notaAtualId && normalizar(nota.numero) === numeroNormalizado,
    );
  };

  const executarSubmitNota = (permitirDuplicada: boolean) => {
    const valor = parseBRL(valorStr);
    if (!numero.trim()) {
      toast.error("Informe o número da nota");
      return;
    }
    if (valor === null || valor <= 0) {
      toast.error("Informe um valor bruto válido (ex.: 400,40)");
      return;
    }
    const irrfManual = semIRRF ? null : irrfStr.trim() ? parseBRL(irrfStr) : null;
    if (!semIRRF && irrfStr.trim() && irrfManual === null) {
      toast.error("Valor de IRRF manual inválido");
      return;
    }
    if (!data) {
      toast.error("Informe a data da nota");
      return;
    }

    const duplicada = numeroDuplicado(numero);
    if (duplicada && !permitirDuplicada) {
      setConfirmarDuplicidade({
        tipo: "adicionar",
        numero: numero.trim(),
        numeroExistente: duplicada.numero,
      });
      return;
    }

    addNota.mutate({
      numero: numero.trim(),
      data,
      valor_bruto: valor,
      irrf_manual: irrfManual,
    });
  };

  // Handlers sem parâmetros para serem compatíveis com o onClick do Base UI.
  // A confirmação de duplicidade usa uma ação separada que libera o cadastro.
  const submitNota = () => executarSubmitNota(false);
  const submitNotaAposConfirmacao = () => executarSubmitNota(true);

  const startEdit = (notaId: string) => {
    const nota = lote.notas.find((n) => n.id === notaId);
    if (!nota) return;
    setEditingId(notaId);
    setEdit({
      numero: nota.numero,
      data: nota.data,
      valorStr: nota.valor_bruto.toFixed(2).replace(".", ","),
      irrfStr: nota.irrf_manual === null ? "" : nota.irrf_manual.toFixed(2).replace(".", ","),
    });
  };

  const executarSubmitEdit = (notaId: string, permitirDuplicada: boolean) => {
    const valor = parseBRL(edit.valorStr);
    if (!edit.numero.trim()) {
      toast.error("Informe o número da nota");
      return;
    }
    if (valor === null || valor <= 0) {
      toast.error("Informe um valor bruto válido (ex.: 400,40)");
      return;
    }
    const irrfManual = semIRRF ? null : edit.irrfStr.trim() ? parseBRL(edit.irrfStr) : null;
    if (!semIRRF && edit.irrfStr.trim() && irrfManual === null) {
      toast.error("Valor de IRRF manual inválido");
      return;
    }
    if (!edit.data) {
      toast.error("Informe a data da nota");
      return;
    }

    const duplicada = numeroDuplicado(edit.numero, notaId);
    if (duplicada && !permitirDuplicada) {
      setConfirmarDuplicidade({
        tipo: "editar",
        notaId,
        numero: edit.numero.trim(),
        numeroExistente: duplicada.numero,
      });
      return;
    }

    updateNota.mutate({
      notaId,
      body: {
        numero: edit.numero.trim(),
        data: edit.data,
        valor_bruto: valor,
        irrf_manual: irrfManual,
      },
    });
  };

  const submitEdit = (notaId: string) => executarSubmitEdit(notaId, false);
  const submitEditAposConfirmacao = (notaId: string) => executarSubmitEdit(notaId, true);

  const totais = totaisDe(lote.notas);

  // Live preview of the note being typed (same formula as the backend's compute_irrf).
  const previewValor = parseBRL(valorStr);
  const previewManual = irrfStr.trim() ? parseBRL(irrfStr) : null;
  const preview =
    previewValor !== null &&
    previewValor > 0 &&
    (semIRRF || !irrfStr.trim() || previewManual !== null)
      ? (() => {
          const irrf = semIRRF
            ? 0
            : previewManual ?? Math.round(previewValor * lote.aliquota) / 100;
          return { bruto: previewValor, irrf, liquido: Math.round((previewValor - irrf) * 100) / 100 };
        })()
      : null;

  return (
    <section
      className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.12)] print-block"
      data-testid="lote-card"
    >
      {/* Lote header — company title with an emerald accent rule */}
      <div className="relative flex flex-wrap items-center gap-3 border-b border-[#E2E8F0] bg-gradient-to-r from-[#ECFDF5] via-white to-white px-5 py-4">
        <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-[#059669]" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#047857]">
            Empenho
          </p>
          <h2
            className="truncate font-heading text-xl font-semibold tracking-tight text-[#0F172A]"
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
            Aplicar data a todas as notas
          </label>
          <Input
            id={`lote-data-${lote.id}`}
            data-testid={`input-lote-data-${lote.id}`}
            type="date"
            value={lote.data}
            onChange={(e) => e.target.value && updateLote.mutate({ data: e.target.value })}
            className="h-8 w-44 bg-white font-mono"
            title="Muda a data de todas as notas deste lote"
          />
        </div>
        <Badge
          className="bg-white font-mono text-[#065F46] ring-1 ring-[#A7F3D0]"
          data-testid="lote-aliquota-badge"
        >
          {semIRRF ? "Sem IRRF" : `IRRF ${fmtPct(lote.aliquota)}`}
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
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setConfirmar("notas")}
              disabled={lote.notas.length === 0}
              data-testid={`lote-clear-notas-button-${lote.id}`}
            >
              <Eraser className="size-4" /> Apagar todas as notas
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setConfirmar("lote")}
              data-testid={`lote-delete-button-${lote.id}`}
            >
              <Trash2 className="size-4" /> Apagar lote
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ConfirmDialog
        open={confirmar === "notas"}
        onOpenChange={(open) => !open && setConfirmar(null)}
        title={`Apagar todas as notas de "${lote.titulo}"?`}
        description={`As ${lote.notas.length} notas deste lote serão apagadas. O lote continua, vazio, pronto para novas notas.`}
        confirmLabel="Apagar notas"
        onConfirm={() => clearNotas.mutate()}
        pending={clearNotas.isPending}
        testId="confirm-apagar-notas"
      />
      <ConfirmDialog
        open={confirmarDuplicidade !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmarDuplicidade(null);
        }}
        title="Nota fiscal possivelmente duplicada"
        description={
          confirmarDuplicidade ? (
            <>
              O número <strong className="font-mono">{confirmarDuplicidade.numero}</strong> já
              consta no projeto como <strong className="font-mono">{confirmarDuplicidade.numeroExistente}</strong>.
              <br />
              <br />
              Deseja continuar mesmo assim? A nota será cadastrada normalmente se você confirmar.
            </>
          ) : null
        }
        confirmLabel={confirmarDuplicidade?.tipo === "editar" ? "Salvar mesmo assim" : "Adicionar mesmo assim"}
        onConfirm={() => {
          const acao = confirmarDuplicidade;
          setConfirmarDuplicidade(null);
          if (acao?.tipo === "adicionar") submitNotaAposConfirmacao();
          if (acao?.tipo === "editar") submitEditAposConfirmacao(acao.notaId);
        }}
        pending={addNota.isPending || updateNota.isPending}
        testId="confirm-nota-duplicada"
      />
      <ConfirmDialog
        open={confirmar === "lote"}
        onOpenChange={(open) => !open && setConfirmar(null)}
        title={`Apagar o lote "${lote.titulo}"?`}
        description={`O lote e suas ${lote.notas.length} notas serão apagados. Essa ação não pode ser desfeita.`}
        confirmLabel="Apagar lote"
        onConfirm={() => deleteLote.mutate()}
        pending={deleteLote.isPending}
        testId="confirm-apagar-lote"
      />

      {/* Prévia dos totais do lote — visible without scrolling to the bottom */}
      <div
        className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-[#E2E8F0] bg-white px-4 py-2.5"
        data-testid={`totais-preview-${lote.id}`}
      >
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
          Prévia dos totais · {totais.qtdNotas} {totais.qtdNotas === 1 ? "nota" : "notas"}
        </span>
        <span className="inline-flex items-baseline gap-2 text-sm">
          <span className="text-[#475569]">Bruto</span>
          <strong className="font-mono" data-testid={`preview-bruto-${lote.id}`}>
            {fmtBRL(totais.bruto)}
          </strong>
        </span>
        <span className="inline-flex items-baseline gap-2 text-sm">
          <span className="text-[#475569]">IRRF</span>
          <strong className="font-mono text-[#047857]" data-testid={`preview-irrf-${lote.id}`}>
            {fmtBRL(totais.irrf)}
          </strong>
        </span>
        <span className="inline-flex items-baseline gap-2 text-sm">
          <span className="text-[#475569]">Líquido</span>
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
            className="h-8 bg-white font-mono"
          />
        </div>
        <div className="flex w-40 flex-col gap-1">
          <label
            htmlFor={`nota-data-${lote.id}`}
            className="text-xs font-medium text-[#475569]"
          >
            Data da nota
          </label>
          <Input
            id={`nota-data-${lote.id}`}
            data-testid={`input-data-nota-${lote.id}`}
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitNota()}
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
            inputMode="decimal"
            className="h-8 bg-white text-right font-mono"
          />
        </div>
        {!semIRRF && (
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
        )}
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
        <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 pt-1">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-[#334155]">
            <Checkbox
              checked={herdarData}
              onCheckedChange={(checked) => toggleHerdarData(checked)}
              data-testid={`checkbox-herdar-data-${lote.id}`}
            />
            Herdar a data da última nota
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-[#334155]">
            <Checkbox
              checked={sequencia}
              onCheckedChange={(checked) => toggleSequencia(checked)}
              data-testid={`checkbox-sequencia-${lote.id}`}
            />
            Sequência de nota (próximo número automático)
          </label>
        </div>
      </div>

      {/* Spreadsheet table */}
      <div className="px-4 py-4">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-14 bg-[#0F172A] text-center text-[#F8FAFC]">
                Seq.
              </TableHead>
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
                  colSpan={7}
                  className="py-8 text-center text-sm text-[#94A3B8]"
                  data-testid={`lote-empty-${lote.id}`}
                >
                  Nenhuma nota neste lote — adicione a primeira acima.
                </TableCell>
              </TableRow>
            ) : (
              lote.notas.map((nota, index) =>
                editingId === nota.id ? (
                  <tr
                    key={nota.id}
                    className="border-b border-[#E2E8F0] bg-[#ECFDF5]"
                    data-testid={`nota-edit-row-${nota.id}`}
                  >
                    <TableCell className="py-2 text-center font-mono text-sm text-[#64748B]">
                      {index + 1}
                    </TableCell>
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
                    <TableCell className="py-2 text-center">
                      <Input
                        type="date"
                        value={edit.data}
                        onChange={(e) => setEdit({ ...edit, data: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && submitEdit(nota.id)}
                        className="mx-auto h-7 w-36 bg-white font-mono"
                        aria-label="Data da nota"
                        data-testid={`edit-data-${nota.id}`}
                      />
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
                      {semIRRF ? (
                        <span className="text-xs text-[#64748B]">Sem IRRF</span>
                      ) : (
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
                      )}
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
                    <TableCell className="py-2 text-center font-mono text-sm text-[#64748B]">
                      {index + 1}
                    </TableCell>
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
                      {fmtDataBR(nota.data)}
                    </TableCell>
                    <TableCell className="py-2 text-right font-mono text-sm tabular-nums">
                      {fmtBRL(nota.valor_bruto)}
                    </TableCell>
                    <TableCell className="py-2 text-right font-mono text-sm tabular-nums">
                      {fmtBRL(nota.irrf)}
                      {!semIRRF && nota.irrf_manual !== null && (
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
