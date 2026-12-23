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
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=5)
        cell = ws.cell(
            row=row,
            column=1,
            value=f"Titulo — {lote.titulo} (alíquota {f'{lote.aliquota:.2f}'.replace('.', ',')}%)",
        )
        cell.font = Font(bold=True, color="065F46")
        cell.fill = title_fill
        cell.alignment = center
        row += 1

        for col, header in enumerate(["Nº Nota", "Data", "VALOR BRUTO", "IRRF", "VALOR LÍQUIDO"], 1):
            c = ws.cell(row=row, column=col, value=header)
            c.font = white_bold
            c.fill = dark
            c.alignment = center
            c.border = border
        row += 1

        for nota in notas:
            ws.cell(row=row, column=1, value=nota.numero).border = border
            ws.cell(row=row, column=1).alignment = Alignment(horizontal="center", vertical="center")
            date_cell = ws.cell(
                row=row,
                column=2,
                value=datetime.strptime(lote.data, "%Y-%m-%d").date(),
            )
            date_cell.number_format = "DD/MM/YYYY"
            date_cell.border = border
            date_cell.alignment = Alignment(horizontal="center", vertical="center")
            c = ws.cell(row=row, column=3, value=round(nota.valor_bruto, 2))
            c.number_format = MONEY_FMT
            c.border = border
            c = ws.cell(row=row, column=4, value=round(nota.irrf, 2))
            c.number_format = MONEY_FMT
            c.border = border
            c = ws.cell(row=row, column=5, value=round(nota.valor_liquido, 2))
            c.number_format = MONEY_FMT
            c.border = border
            row += 1

        total_bruto = round(sum(n.valor_bruto for n in notas), 2)
        total_irrf = round(sum(n.irrf for n in notas), 2)
        total_liq = round(sum(n.valor_liquido for n in notas), 2)

        # Separate "Valores Totais das Notas" block, one blank row below the notes table
        row += 1
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=5)
        c = ws.cell(row=row, column=1, value="VALORES TOTAIS DAS NOTAS")
        c.font = white_bold
        c.fill = dark
        c.alignment = center
        row += 1
        ws.merge_cells(start_row=row, start_column=1, end_row=row + 1, end_column=2)
        qtd = len(notas)
        c = ws.cell(row=row, column=1, value=f"{qtd} {'nota' if qtd == 1 else 'notas'}")
        c.font = Font(bold=True)
        c.fill = totals_fill
        c.alignment = center
        for col, label in zip(range(3, 6), ["Valor Bruto Total", "Valor do IRRF Total", "Valor Líquido Total"]):
            c = ws.cell(row=row, column=col, value=label)
            c.font = Font(bold=True, color="334155")
            c.fill = totals_fill
            c.alignment = center
            c.border = border
        row += 1
        for col, value in zip(range(3, 6), [total_bruto, total_irrf, total_liq]):
            c = ws.cell(row=row, column=col, value=value)
            c.font = Font(bold=True, size=12)
            c.number_format = MONEY_FMT
            c.border = border
        for r in (row - 1, row):
            for col in (1, 2):
                ws.cell(row=r, column=col).border = border
        row += 3

    for col, width in zip(range(1, 6), [14, 14, 20, 20, 22]):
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
        data: list[list] = [["Nº NOTA", "DATA", "VALOR BRUTO", "IRRF", "VALOR LÍQUIDO"]]
        for n in notas:
            data.append(
                [
                    n.numero,
                    _fmt_date(lote.data),
                    _brl(n.valor_bruto),
                    _brl(n.irrf),
                    _brl(n.valor_liquido),
                ]
            )
        total_bruto = round(sum(n.valor_bruto for n in notas), 2)
        total_irrf = round(sum(n.irrf for n in notas), 2)
        total_liq = round(sum(n.valor_liquido for n in notas), 2)

        story.append(
            Paragraph(
                f"{lote.titulo} — alíquota IRRF {f'{lote.aliquota:.2f}'.replace('.', ',')}%",
                h2,
            )
        )
        table = Table(
            data,
            colWidths=[30 * mm, 30 * mm, 40 * mm, 32 * mm, 38 * mm],
            repeatRows=1,
        )
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
                    ("ALIGN", (0, 0), (1, -1), "CENTER"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#94A3B8")),
                    ("TOPPADDING", (0, 0), (-1, -1), 3),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ]
            )
        )
        story.append(table)

        # Separate "Valores Totais das Notas" block
        qtd = len(notas)
        totais = Table(
            [
                [f"VALORES TOTAIS DAS NOTAS  ·  {qtd} {'nota' if qtd == 1 else 'notas'}", "", ""],
                ["Valor Bruto Total", "Valor do IRRF Total", "Valor Líquido Total"],
                [_brl(total_bruto), _brl(total_irrf), _brl(total_liq)],
            ],
            colWidths=[170 * mm / 3] * 3,
        )
        totais.setStyle(
            TableStyle(
                [
                    ("SPAN", (0, 0), (-1, 0)),
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#F1F5F9")),
                    ("TEXTCOLOR", (0, 1), (-1, 1), colors.HexColor("#334155")),
                    ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, 1), 8),
                    ("FONTSIZE", (0, 2), (-1, 2), 11),
                    ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                    ("BOX", (0, 0), (-1, -1), 1.2, colors.HexColor("#0F172A")),
                    ("INNERGRID", (0, 1), (-1, -1), 0.5, colors.HexColor("#94A3B8")),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(Spacer(1, 4 * mm))
        story.append(totais)
        story.append(Spacer(1, 8 * mm))

    doc.build(story)
    buf.seek(0)
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="notas-fiscais-{stamp}.pdf"'},
    )
