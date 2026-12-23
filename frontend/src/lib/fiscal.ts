// Types mirroring backend/models/fiscal.py + pt-BR formatting helpers.
// Keep these interfaces in sync with the Pydantic models — nothing infers across the boundary.

export interface Nota {
  id: string;
  lote_id: string;
  numero: string;
  data: string | null; // ISO "YYYY-MM-DD"
  valor_bruto: number;
  irrf_manual: number | null;
  criado_em: string;
}

export interface NotaOut extends Nota {
  data: string; // resolved: the note's own date (falls back to the lote date)
  aliquota: number;
  irrf: number;
  valor_liquido: number;
}

export interface Projeto {
  id: string;
  nome: string;
  criado_em: string;
}

export interface ProjetoResumo extends Projeto {
  qtd_lotes: number;
  qtd_notas: number;
}

export interface Lote {
  id: string;
  projeto_id: string;
  titulo: string;
  aliquota: number;
  sem_irrf: boolean;
  data: string; // ISO "YYYY-MM-DD" — default for new notes; PATCH applies it to every note
  criado_em: string;
}

export interface LoteComNotas extends Lote {
  notas: NotaOut[];
}

export interface Totais {
  bruto: number;
  irrf: number;
  liquido: number;
  qtdNotas: number;
}

export function totaisDe(notas: NotaOut[]): Totais {
  const round = (v: number) => Math.round(v * 100) / 100;
  return {
    bruto: round(notas.reduce((acc, n) => acc + n.valor_bruto, 0)),
    irrf: round(notas.reduce((acc, n) => acc + n.irrf, 0)),
    liquido: round(notas.reduce((acc, n) => acc + n.valor_liquido, 0)),
    qtdNotas: notas.length,
  };
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function fmtBRL(value: number): string {
  return brl.format(value);
}

export function fmtPct(value: number): string {
  return `${value.toFixed(2).replace(".", ",")}%`;
}

export function fmtDataBR(iso: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

/** Parses Brazilian Real input: "R$ 1.234,56" | "1.234,56" | "1234.56" → number */
export function parseBRL(input: string): number | null {
  const cleaned = input.replace(/[R$\s]/g, "").trim();
  if (!cleaned) return null;
  let normalized: string;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (cleaned.includes(",")) {
    normalized = cleaned.replace(",", ".");
  } else {
    normalized = cleaned;
  }
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** Parses a percentage input like "0,24" or "1.5" → number */
export function parsePct(input: string): number | null {
  return parseBRL(input);
}

/** Next note number in sequence: "3125" → "3126", "NF-0099" → "NF-0100". Null when there are no digits. */
export function proximoNumero(numero: string): string | null {
  const m = numero.match(/^(.*?)(\d+)(\D*)$/);
  if (!m) return null;
  const [, prefix, digits, suffix] = m;
  const next = String(BigInt(digits) + 1n).padStart(digits.length, "0");
  return `${prefix}${next}${suffix}`;
}
