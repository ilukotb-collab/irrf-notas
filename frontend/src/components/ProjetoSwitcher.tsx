import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ChevronsUpDown, FolderOpen, FolderPlus, Pencil, Trash2 } from "lucide-react";
import { apiDelete } from "@/lib/api";
import type { ProjetoResumo } from "@/lib/fiscal";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ConfirmDialog from "@/components/ConfirmDialog";
import ProjetoDialog from "@/components/ProjetoDialog";

interface Props {
  projetos: ProjetoResumo[];
  atual: ProjetoResumo | null;
  selecionar: (id: string | null) => void;
  /** Lets other buttons (empty state) open the "Novo projeto" dialog */
  novoAberto: boolean;
  setNovoAberto: (open: boolean) => void;
}

function contagem(p: ProjetoResumo): string {
  return `${p.qtd_lotes} ${p.qtd_lotes === 1 ? "lote" : "lotes"} · ${p.qtd_notas} ${p.qtd_notas === 1 ? "nota" : "notas"}`;
}

export default function ProjetoSwitcher({ projetos, atual, selecionar, novoAberto, setNovoAberto }: Props) {
  const queryClient = useQueryClient();
  const [renomearAberto, setRenomearAberto] = useState(false);
  const [apagarAberto, setApagarAberto] = useState(false);

  const apagar = useMutation({
    mutationFn: (id: string) => apiDelete(`/projetos/${id}`),
    onSuccess: (_r, id) => {
      const restante = projetos.find((p) => p.id !== id) ?? null;
      selecionar(restante?.id ?? null);
      queryClient.invalidateQueries({ queryKey: ["projetos"] });
      queryClient.removeQueries({ queryKey: ["lotes", id] });
      setApagarAberto(false);
      toast.success("Projeto apagado");
    },
    onError: () => toast.error("Não foi possível apagar o projeto"),
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              className="h-auto min-w-0 max-w-72 justify-between gap-3 rounded-xl border-[#CBD5E1] bg-white px-3 py-1.5 text-left shadow-xs transition-[border-color,box-shadow] duration-150 hover:border-[#059669] hover:shadow-sm"
              data-testid="projeto-switcher-button"
            />
          }
        >
          <span className="flex min-w-0 flex-col">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#047857]">
              Projeto
            </span>
            <span className="truncate text-sm font-semibold text-[#0F172A]" data-testid="projeto-atual-nome">
              {atual?.nome ?? "Nenhum projeto"}
            </span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-[#94A3B8]" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          {projetos.length > 0 && (
            <DropdownMenuGroup>
              <DropdownMenuLabel>Abrir projeto</DropdownMenuLabel>
              {projetos.map((p) => (
                <DropdownMenuItem
                  key={p.id}
                  onClick={() => selecionar(p.id)}
                  data-testid={`projeto-option-${p.id}`}
                >
                  <FolderOpen className="size-4" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{p.nome}</span>
                    <span className="text-xs text-muted-foreground">{contagem(p)}</span>
                  </span>
                  {atual?.id === p.id && <Check className="size-4 text-[#059669]" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setNovoAberto(true)} data-testid="novo-projeto-button">
            <FolderPlus className="size-4" /> Novo projeto
          </DropdownMenuItem>
          {atual && (
            <>
              <DropdownMenuItem onClick={() => setRenomearAberto(true)} data-testid="renomear-projeto-button">
                <Pencil className="size-4" /> Renomear projeto
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setApagarAberto(true)}
                data-testid="apagar-projeto-button"
              >
                <Trash2 className="size-4" /> Apagar projeto
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ProjetoDialog
        open={novoAberto}
        onOpenChange={setNovoAberto}
        projeto={null}
        onCreated={(p) => selecionar(p.id)}
      />
      <ProjetoDialog open={renomearAberto} onOpenChange={setRenomearAberto} projeto={atual} />
      {atual && (
        <ConfirmDialog
          open={apagarAberto}
          onOpenChange={setApagarAberto}
          title={`Apagar o projeto "${atual.nome}"?`}
          description={
            <>
              Isso apaga o projeto e tudo dentro dele: <strong>{contagem(atual)}</strong>. Os outros
              projetos não são afetados. Essa ação não pode ser desfeita.
            </>
          }
          confirmLabel="Apagar projeto"
          onConfirm={() => apagar.mutate(atual.id)}
          pending={apagar.isPending}
          testId="confirm-apagar-projeto"
        />
      )}
    </>
  );
}
