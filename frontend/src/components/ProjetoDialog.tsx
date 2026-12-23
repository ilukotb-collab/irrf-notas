import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiPatch, apiPost } from "@/lib/api";
import type { Projeto } from "@/lib/fiscal";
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

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null → create a new project; otherwise rename this one */
  projeto: Projeto | null;
  onCreated?: (projeto: Projeto) => void;
}

export default function ProjetoDialog({ open, onOpenChange, projeto, onCreated }: Props) {
  const queryClient = useQueryClient();
  const [nome, setNome] = useState("");
  const [key, setKey] = useState<string | null>(null);

  const targetKey = projeto ? `edit-${projeto.id}` : "create";
  if (open && key !== targetKey) {
    setKey(targetKey);
    setNome(projeto?.nome ?? "");
  }
  if (!open && key !== null) setKey(null);

  const mutation = useMutation({
    mutationFn: (body: { nome: string }) =>
      projeto ? apiPatch<Projeto>(`/projetos/${projeto.id}`, body) : apiPost<Projeto>("/projetos", body),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["projetos"] });
      toast.success(projeto ? "Projeto renomeado" : `Projeto "${saved.nome}" criado`);
      if (!projeto) onCreated?.(saved);
      onOpenChange(false);
    },
    onError: () => toast.error("Não foi possível salvar o projeto"),
  });

  const submit = () => {
    if (!nome.trim()) {
      toast.error("Dê um nome ao projeto");
      return;
    }
    mutation.mutate({ nome: nome.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="projeto-dialog" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{projeto ? "Renomear projeto" : "Novo projeto"}</DialogTitle>
          <DialogDescription>
            {projeto
              ? "O novo nome aparece no topo, na impressão e nos arquivos exportados."
              : "Começa em branco. Os projetos atuais continuam salvos — troque entre eles pelo seletor no topo."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 py-2">
          <Label htmlFor="projeto-nome">Nome do projeto</Label>
          <Input
            id="projeto-nome"
            data-testid="input-projeto-nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="Ex.: Fechamento Dezembro 2026"
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={mutation.isPending} data-testid="projeto-dialog-submit-button">
            {mutation.isPending ? "Salvando…" : projeto ? "Salvar" : "Criar projeto"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
