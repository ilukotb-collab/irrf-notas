import { fmtBRL, type Totais } from "@/lib/fiscal";

interface Props {
  totais: Totais;
  qtdLotes: number;
}

function Metric({
  label,
  value,
  mono = true,
  testid,
}: {
  label: string;
  value: string;
  mono?: boolean;
  testid: string;
}) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">{label}</p>
      <p
        className={`mt-0.5 text-xl font-semibold tracking-tight text-[#0F172A] ${mono ? "font-mono tabular-nums" : "font-heading"}`}
        data-testid={testid}
      >
        {value}
      </p>
    </div>
  );
}

export default function GrandSummaryBar({ totais, qtdLotes }: Props) {
  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
      data-testid="grand-summary-bar"
    >
      <Metric label="Lotes" value={String(qtdLotes)} mono={false} testid="summary-lotes" />
      <Metric
        label="Notas fiscais"
        value={String(totais.qtdNotas)}
        mono={false}
        testid="summary-notas"
      />
      <Metric label="Valor bruto total" value={fmtBRL(totais.bruto)} testid="summary-bruto" />
      <Metric label="IRRF total" value={fmtBRL(totais.irrf)} testid="summary-irrf" />
      <Metric
        label="Valor líquido total"
        value={fmtBRL(totais.liquido)}
        testid="summary-liquido"
      />
    </div>
  );
}
