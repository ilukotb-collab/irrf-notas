import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiPost, apiPatch } from "@/lib/api";
import { parsePct, type Lote } from "@/lib/fiscal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

const PRESETS = [0.24, 1.0, 1.2, 1.5, 4.8];

function fmtPctLabel(v: number): string {
  return `${v.toFixed(2).replace(".", ",")}%`;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lote?: Lote | null;
  projetoId: string;
}

// Creates a new lote when `lote` is null, edits metadata otherwise.
export default function LoteDialog({ open, onOpenChange, lote, projetoId }: Props) {
  const queryClient = useQueryClient();
  const [titulo, setTitulo] = useState("");
  const [aliquotaStr, setAliquotaStr] = useState("");
  const [semIRRF, setSemIRRF] = useState(false);
  const [key, setKey] = useState<string | null>(null);

  // Re-seed local state each time the dialog opens for a different target.
  const targetKey = lote ? `edit-${lote.id}` : "create";
  if (open && key !== targetKey) {
    setKey(targetKey);
    setTitulo(lote?.titulo ?? "");
    setAliquotaStr(lote ? fmtPctLabel(lote.aliquota).replace("%", "") : "");
    setSemIRRF(lote?.sem_irrf ?? false);
  }
  if (!open && key !== null) setKey(null);

  const mutation = useMutation({
    mutationFn: async (payload: { titulo: string; aliquota: number; sem_irrf: boolean }) => {
      if (lote) return apiPatch<Lote>(`/lotes/${lote.id}`, payload);
      return apiPost<Lote>("/lotes", { ...payload, projeto_id: projetoId });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["lotes"] });
      queryClient.invalidateQueries({ queryKey: ["projetos"] });
      toast.success(lote ? "Lote atualizado" : `Lote "${saved.titulo}" criado com sucesso`);
      onOpenChange(false);
    },
    onError: () => toast.error("Não foi possível salvar o lote"),
  });

  const submit = () => {
    const aliquota = semIRRF ? (lote?.aliquota ?? 0) : parsePct(aliquotaStr);
    if (!titulo.trim()) {
      toast.error("Informe o empenho");
      return;
    }
    if (aliquota === null || aliquota < 0 || aliquota > 100) {
      toast.error("Informe uma alíquota válida (ex.: 0,24)");
      return;
    }
    mutation.mutate({ titulo: titulo.trim(), aliquota, sem_irrf: semIRRF });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="lote-dialog">
        <DialogHeader>
          <DialogTitle>{lote ? "Editar lote" : "Novo lote de notas"}</DialogTitle>
          <DialogDescription>
            Informe o empenho relacionado ao lote e escolha como o IRRF será aplicado às notas.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="lote-titulo">Empenho</Label>
            <Input
              id="lote-titulo"
              data-testid="input-lote-titulo"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Empenho 001/2026"
              autoFocus
            />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#D1FAE5] bg-[#F0FDF4] p-3 text-sm text-[#14532D]">
            <Checkbox
              checked={semIRRF}
              onCheckedChange={(checked) => setSemIRRF(checked === true)}
              data-testid="checkbox-lote-sem-irrf"
              className="mt-0.5"
            />
            <span className="grid gap-0.5">
              <span className="font-semibold">Nota sem Imposto de Renda (IRRF)</span>
              <span className="text-xs leading-relaxed text-[#166534]">
                Ao marcar, todas as notas deste lote ficarão sem retenção de IRRF, mesmo que seja
                informado um valor manual.
              </span>
            </span>
          </label>
          {!semIRRF && (
            <div className="grid gap-2">
              <Label htmlFor="lote-aliquota">Alíquota IRRF padrão (%)</Label>
              <Input
                id="lote-aliquota"
                data-testid="input-lote-aliquota"
                value={aliquotaStr}
                onChange={(e) => setAliquotaStr(e.target.value)}
                placeholder="0,24"
                inputMode="decimal"
                className="font-mono"
              />
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <Button
                    key={p}
                    type="button"
                    variant="outline"
                    size="xs"
                    data-testid={`preset-aliquota-${p}`}
                    onClick={() => setAliquotaStr(p.toFixed(2).replace(".", ","))}
                  >
                    {fmtPctLabel(p)}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={submit}
            disabled={mutation.isPending}
            data-testid="lote-dialog-submit-button"
          >
            {mutation.isPending ? "Salvando…" : lote ? "Salvar" : "Criar lote"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
