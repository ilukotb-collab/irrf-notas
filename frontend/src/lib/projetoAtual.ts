import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import type { ProjetoResumo } from "@/lib/fiscal";

const KEY = "notas-projeto-atual";

function lerSelecionado(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Projects list + the one currently open (remembered per browser; falls back to the first). */
export function useProjetoAtual() {
  const query = useQuery({
    queryKey: ["projetos"],
    queryFn: () => apiGet<ProjetoResumo[]>("/projetos"),
  });
  const [selecionadoId, setSelecionadoId] = useState<string | null>(lerSelecionado);

  const projetos = query.data ?? [];
  const atual = projetos.find((p) => p.id === selecionadoId) ?? projetos[0] ?? null;

  const selecionar = (id: string | null) => {
    try {
      if (id) localStorage.setItem(KEY, id);
      else localStorage.removeItem(KEY);
    } catch {
      // storage unavailable — selection still works for this visit
    }
    setSelecionadoId(id);
  };

  return {
    projetos,
    atual,
    selecionar,
    isPending: query.isPending,
    isError: query.isError,
  };
}
