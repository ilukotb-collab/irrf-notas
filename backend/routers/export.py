"""Excel (.xlsx) and PDF exports — all lotes stacked on one sheet/page."""

import io
from datetime import datetime, timezone

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from pymongo import ASCENDING

from lib.db import db
from models.fiscal import Lote, Nota, NotaOut, compute_irrf

router = APIRouter()

MONEY_FMT = '"R$" #,##0.00'


async def _collect_lotes() -> list[tuple[Lote, list[NotaOut]]]:
    lotes_docs = await db.lotes.find().sort("criado_em", ASCENDING).to_list(500)
    out: list[tuple[Lote, list[NotaOut]]] = []
    for doc in lotes_docs:
        lote = Lote(**doc)
        notas_docs = (
            await db.notas.find({"lote_id": lote.id}).sort("criado_em", ASCENDING).to_list(5000)
        )
        notas = []
        for nd in notas_docs:
            nota = Nota(**{k: v for k, v in nd.items() if k in Nota.model_fields})
            irrf = compute_irrf(nota.valor_bruto, lote.aliquota, nota.irrf_manual)
            notas.append(
                NotaOut(
                    **nota.model_dump(),
                    aliquota=lote.aliquota,
                    irrf=irrf,
                    valor_liquido=round(nota.valor_bruto - irrf, 2),
                )
            )
        out.append((lote, notas))
    return out


def _brl(value: float) -> str:
    return f"R$ {value:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def _fmt_date(iso: str) -> str:
    try:
        return datetime.strptime(iso, "%Y-%m-%d").strftime("%d/%m/%Y")
    except ValueError:
        return iso


# ---------------------------------------------------------------- Excel


@router.get("/export/excel")
async def export_excel() -> StreamingResponse:
    lotes = await _collect_lotes()

    wb = Workbook()
    ws = wb.active
    ws.title = "Notas Fiscais"

    dark = PatternFill("solid", fgColor="0F172A")
    totals_fill = PatternFill("solid", fgColor="F1F5F9")
    title_fill = PatternFill("solid", fgColor="ECFDF5")
    white_bold = Font(color="F8FAFC", bold=True)
    thin = Side(style="thin", color="94A3B8")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    center = Alignment(horizontal="center", vertical="center")

    row = 1
    for lote, notas in lotes:
        # Lote title bar (Titulo)
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=4)
        cell = ws.cell(row=row, column=1, value=f"Titulo — {lote.titulo} (alíquota {lote.aliquota:.2f}%)")
        cell.font = Font(bold=True, color="065F46")
        cell.fill = title_fill
        cell.alignment = center
        row += 1

        for col, header in enumerate(["Nota e Data", "VALOR BRUTO", "IRRF", "VALOR LÍQUIDO"], 1):
            c = ws.cell(row=row, column=col, value=header)
            c.font = white_bold
            c.fill = dark
            c.alignment = center
            c.border = border
        row += 1

        for nota in notas:
            ws.cell(row=row, column=1, value=f"{nota.numero} | {_fmt_date(nota.data)}").border = border
            c = ws.cell(row=row, column=2, value=round(nota.valor_bruto, 2))
            c.number_format = MONEY_FMT
            c.border = border
            c = ws.cell(row=row, column=3, value=round(nota.irrf, 2))
            c.number_format = MONEY_FMT
            c.border = border
            c = ws.cell(row=row, column=4, value=round(nota.valor_liquido, 2))
            c.number_format = MONEY_FMT
            c.border = border
            row += 1

        total_bruto = sum(n.valor_bruto for n in notas)
        total_irrf = sum(n.irrf for n in notas)
        total_liq = sum(n.valor_liquido for n in notas)
        labels = ["Totais do lote", round(total_bruto, 2), round(total_irrf, 2), round(total_liq, 2)]
        for col, value in enumerate(labels, 1):
            c = ws.cell(row=row, column=col, value=value)
            c.font = Font(bold=True)
            c.fill = totals_fill
            c.border = border
            if col > 1:
                c.number_format = MONEY_FMT
        row += 2

    # Grand totals
    g_bruto = round(sum(n.valor_bruto for _, ns in lotes for n in ns), 2)
    g_irrf = round(sum(n.irrf for _, ns in lotes for n in ns), 2)
    g_liq = round(sum(n.valor_liquido for _, ns in lotes for n in ns), 2)
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=4)
    c = ws.cell(row=row, column=1, value="TOTAIS GERAIS")
    c.font = Font(bold=True, color="F8FAFC")
    c.fill = dark
    c.alignment = center
    row += 1
    for col, value in enumerate(["Valor Bruto Total", g_bruto, "Valor do IRRF Total", g_liq], 1):
        c = ws.cell(row=row, column=col, value=value)
        c.font = Font(bold=True)
        c.fill = totals_fill
        c.border = border
        if col in (2, 4):
            c.number_format = MONEY_FMT
    ws.cell(row=row, column=3, value=g_irrf).number_format = MONEY_FMT

    for col, width in zip(range(1, 5), [26, 18, 16, 20]):
        ws.column_dimensions[get_column_letter(col)].width = width

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="notas-fiscais-{stamp}.xlsx"'},
    )


# ---------------------------------------------------------------- PDF


@router.get("/export/pdf")
async def export_pdf() -> StreamingResponse:
    lotes = await _collect_lotes()

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=15 * mm,
        rightMargin=15 * mm,
        topMargin=15 * mm,
        bottomMargin=15 * mm,
        title="Relatório de Notas Fiscais — IRRF",
    )
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("H1", parent=styles["Title"], fontSize=16, spaceAfter=2)
    sub = ParagraphStyle("Sub", parent=styles["Normal"], fontSize=9, textColor=colors.HexColor("#475569"), alignment=1)
    h2 = ParagraphStyle("H2", parent=styles["Heading2"], fontSize=11, spaceBefore=10, spaceAfter=4, textColor=colors.HexColor("#065F46"))

    story: list = [
        Paragraph("Relatório de Notas Fiscais — IRRF", h1),
        Paragraph(f"Emitido em {datetime.now(timezone.utc).strftime('%d/%m/%Y %H:%M')} (UTC)", sub),
        Spacer(1, 6 * mm),
    ]

    for lote, notas in lotes:
        data: list[list] = [
            [
                Paragraph("<b>Nota e Data</b>", styles["Normal"]),
                Paragraph("<b>VALOR BRUTO</b>", styles["Normal"]),
                Paragraph("<b>IRRF</b>", styles["Normal"]),
                Paragraph("<b>VALOR LÍQUIDO</b>", styles["Normal"]),
            ]
        ]
        for n in notas:
            data.append(
                [
                    f"{n.numero} | {_fmt_date(n.data)}",
                    _brl(n.valor_bruto),
                    _brl(n.irrf),
                    _brl(n.valor_liquido),
                ]
            )
        total_bruto = sum(n.valor_bruto for n in notas)
        total_irrf = sum(n.irrf for n in notas)
        total_liq = sum(n.valor_liquido for n in notas)
        data.append(
            [
                "Totais do lote",
                _brl(total_bruto),
                _brl(total_irrf),
                _brl(total_liq),
            ]
        )

        story.append(
            Paragraph(
                f"{lote.titulo} — alíquota IRRF {lote.aliquota:.2f}%".replace(".", ","),
                h2,
            )
        )
        table = Table(
            data,
            colWidths=[62 * mm, 40 * mm, 32 * mm, 36 * mm],
            repeatRows=1,
        )
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 1), (-1, -2), "Helvetica"),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
                    ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#F1F5F9")),
                    ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                    ("ALIGN", (0, 0), (0, -1), "LEFT"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#94A3B8")),
                    ("TOPPADDING", (0, 0), (-1, -1), 3),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ]
            )
        )
        story.append(table)
        story.append(Spacer(1, 4 * mm))

    g_bruto = sum(n.valor_bruto for _, ns in lotes for n in ns)
    g_irrf = sum(n.irrf for _, ns in lotes for n in ns)
    g_liq = sum(n.valor_liquido for _, ns in lotes for n in ns)
    grand = Table(
        [
            ["", "Valor Bruto Total", "Valor do IRRF Total", "Valor Líquido Total"],
            ["", _brl(round(g_bruto, 2)), _brl(round(g_irrf, 2)), _brl(round(g_liq, 2))],
        ],
        colWidths=[42 * mm, 45 * mm, 40 * mm, 43 * mm],
    )
    grand.setStyle(
        TableStyle(
            [
                ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#0F172A")),
                ("TEXTCOLOR", (0, 0), (-1, -1), colors.white),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(Spacer(1, 4 * mm))
    story.append(grand)

    doc.build(story)
    buf.seek(0)
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="notas-fiscais-{stamp}.pdf"'},
    )
