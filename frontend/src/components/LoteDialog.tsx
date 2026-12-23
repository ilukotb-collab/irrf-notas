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
  const [key, setKey] = useState<string | null>(null);

  // Re-seed local state each time the dialog opens for a different target.
  const targetKey = lote ? `edit-${lote.id}` : "create";
  if (open && key !== targetKey) {
    setKey(targetKey);
    setTitulo(lote?.titulo ?? "");
    setAliquotaStr(lote ? fmtPctLabel(lote.aliquota).replace("%", "") : "");
  }
  if (!open && key !== null) setKey(null);

  const mutation = useMutation({
    mutationFn: async (payload: { titulo: string; aliquota: number }) => {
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
    const aliquota = parsePct(aliquotaStr);
    if (!titulo.trim()) {
      toast.error("Informe o nome da empresa (título do lote)");
      return;
    }
    if (aliquota === null || aliquota < 0 || aliquota > 100) {
      toast.error("Informe uma alíquota válida (ex.: 0,24)");
      return;
    }
    mutation.mutate({ titulo: titulo.trim(), aliquota });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="lote-dialog">
        <DialogHeader>
          <DialogTitle>{lote ? "Editar lote" : "Novo lote de notas"}</DialogTitle>
          <DialogDescription>
            O título do lote é o nome da empresa. A alíquota padrão do IRRF se aplica a todas as
            notas — você pode definir um valor específico por nota depois.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="lote-titulo">Empresa (título)</Label>
            <Input
              id="lote-titulo"
              data-testid="input-lote-titulo"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Empresa Alpha Ltda"
              autoFocus
            />
          </div>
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
