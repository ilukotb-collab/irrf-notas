"""Excel (.xlsx) and PDF exports of one projeto — all its lotes stacked on one sheet/document."""

import io
import re
from datetime import datetime, timezone

from fastapi import APIRouter, Query
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from models.fiscal import LoteComNotas
from routers.fiscal import collect_lotes
from routers.projetos import get_projeto_or_404

router = APIRouter()

MONEY_FMT = '"R$" #,##0.00'
INK = "0F172A"
EMERALD = "047857"
ZEBRA = "F8FAFC"
TOTALS = "ECFDF5"
LINE = "CBD5E1"


def _brl(value: float) -> str:
    return f"R$ {value:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def _pct(value: float) -> str:
    return f"{value:.2f}".replace(".", ",") + "%"


def _fmt_date(iso: str) -> str:
    try:
        return datetime.strptime(iso, "%Y-%m-%d").strftime("%d/%m/%Y")
    except ValueError:
        return iso


def _totais(lote: LoteComNotas) -> tuple[float, float, float]:
    return (
        round(sum(n.valor_bruto for n in lote.notas), 2),
        round(sum(n.irrf for n in lote.notas), 2),
        round(sum(n.valor_liquido for n in lote.notas), 2),
    )


def _filename(nome: str, ext: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", nome).strip("-").lower() or "projeto"
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return f"notas-fiscais-{slug}-{stamp}.{ext}"


# ---------------------------------------------------------------- Excel


@router.get("/export/excel")
async def export_excel(projeto_id: str = Query(...)) -> StreamingResponse:
    projeto = await get_projeto_or_404(projeto_id)
    lotes = await collect_lotes(projeto_id)

    wb = Workbook()
    ws = wb.active
    ws.title = "Notas Fiscais"
    ws.sheet_view.showGridLines = False

    dark = PatternFill("solid", fgColor=INK)
    zebra = PatternFill("solid", fgColor=ZEBRA)
    totals_fill = PatternFill("solid", fgColor=TOTALS)
    thin = Side(style="thin", color=LINE)
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    center = Alignment(horizontal="center", vertical="center")
    white_bold = Font(color="FFFFFF", bold=True)

    # Letterhead
    ws.merge_cells("A1:F1")
    c = ws.cell(row=1, column=1, value="Relatório de Notas Fiscais — IRRF")
    c.font = Font(bold=True, size=16, color=INK)
    ws.merge_cells("A2:F2")
    c = ws.cell(
        row=2,
        column=1,
        value=f"Projeto: {projeto.nome}   ·   Emitido em {datetime.now(timezone.utc).strftime('%d/%m/%Y')}",
    )
    c.font = Font(size=10, color="475569")
    row = 4

    for lote in lotes:
        bruto, irrf, liquido = _totais(lote)

        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=6)
        info_irrf = "sem retenção de IRRF" if lote.sem_irrf else f"alíquota IRRF {_pct(lote.aliquota)}"
        c = ws.cell(row=row, column=1, value=f"{lote.titulo}   ·   {info_irrf}")
        c.font = Font(bold=True, size=12, color=EMERALD)
        c.border = Border(bottom=Side(style="medium", color=EMERALD))
        row += 1

        for col, header in enumerate(["Seq.", "Nº Nota", "Data", "Valor Bruto", "IRRF", "Valor Líquido"], 1):
            c = ws.cell(row=row, column=col, value=header)
            c.font = white_bold
            c.fill = dark
            c.alignment = center
            c.border = border
        row += 1

        for i, nota in enumerate(lote.notas):
            values = [
                i + 1,
                nota.numero,
                datetime.strptime(nota.data, "%Y-%m-%d").date(),
                round(nota.valor_bruto, 2),
                round(nota.irrf, 2),
                round(nota.valor_liquido, 2),
            ]
            for col, value in enumerate(values, 1):
                c = ws.cell(row=row, column=col, value=value)
                c.border = border
                if i % 2:
                    c.fill = zebra
                if col <= 3:
                    c.alignment = center
                if col == 3:
                    c.number_format = "DD/MM/YYYY"
                if col >= 4:
                    c.number_format = MONEY_FMT
            row += 1

        # "Valores Totais das Notas" block
        row += 1
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=6)
        qtd = len(lote.notas)
        c = ws.cell(
            row=row, column=1, value=f"VALORES TOTAIS DAS NOTAS   ·   {qtd} {'nota' if qtd == 1 else 'notas'}"
        )
        c.font = white_bold
        c.fill = dark
        c.alignment = center
        row += 1
        for col, label in zip(range(4, 7), ["Valor Bruto Total", "Valor do IRRF Total", "Valor Líquido Total"]):
            c = ws.cell(row=row, column=col, value=label)
            c.font = Font(bold=True, size=9, color="334155")
            c.fill = totals_fill
            c.alignment = center
            c.border = border
        row += 1
        for col, value in zip(range(4, 7), [bruto, irrf, liquido]):
            c = ws.cell(row=row, column=col, value=value)
            c.font = Font(bold=True, size=12, color=EMERALD if col == 5 else INK)
            c.number_format = MONEY_FMT
            c.alignment = center
            c.border = border
        row += 3

    for col, width in zip(range(1, 7), [8, 14, 14, 20, 18, 22]):
        ws.column_dimensions[get_column_letter(col)].width = width
    ws.page_setup.orientation = "portrait"
    ws.page_setup.fitToWidth = 1
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToHeight = 0

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{_filename(projeto.nome, "xlsx")}"'},
    )


# ---------------------------------------------------------------- PDF


@router.get("/export/pdf")
async def export_pdf(projeto_id: str = Query(...)) -> StreamingResponse:
    projeto = await get_projeto_or_404(projeto_id)
    lotes = await collect_lotes(projeto_id)
    emitido = datetime.now(timezone.utc).strftime("%d/%m/%Y %H:%M")

    ink = colors.HexColor(f"#{INK}")
    emerald = colors.HexColor(f"#{EMERALD}")
    line = colors.HexColor(f"#{LINE}")

    def _page_frame(canvas, doc) -> None:
        width, height = A4
        canvas.saveState()
        # top rule + letterhead
        canvas.setFillColor(ink)
        canvas.rect(0, height - 6 * mm, width, 6 * mm, stroke=0, fill=1)
        canvas.setFillColor(emerald)
        canvas.rect(0, height - 7.2 * mm, width, 1.2 * mm, stroke=0, fill=1)
        canvas.setFillColor(ink)
        canvas.setFont("Helvetica-Bold", 13)
        canvas.drawString(15 * mm, height - 17 * mm, "Relatório de Notas Fiscais — IRRF")
        canvas.setFont("Helvetica", 9)
        canvas.setFillColor(colors.HexColor("#475569"))
        canvas.drawString(15 * mm, height - 22.5 * mm, f"Projeto: {projeto.nome}")
        canvas.drawRightString(width - 15 * mm, height - 17 * mm, f"Emitido em {emitido} (UTC)")
        canvas.setStrokeColor(line)
        canvas.setLineWidth(0.6)
        canvas.line(15 * mm, height - 26 * mm, width - 15 * mm, height - 26 * mm)
        # footer
        canvas.line(15 * mm, 13 * mm, width - 15 * mm, 13 * mm)
        canvas.setFont("Helvetica", 8)
        canvas.drawString(15 * mm, 9 * mm, "Calculadora de Notas Fiscais")
        canvas.drawRightString(width - 15 * mm, 9 * mm, f"Página {doc.page}")
        canvas.restoreState()

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=15 * mm,
        rightMargin=15 * mm,
        topMargin=32 * mm,
        bottomMargin=20 * mm,
        title=f"Notas Fiscais — {projeto.nome}",
    )
    styles = getSampleStyleSheet()
    h2 = ParagraphStyle(
        "H2", parent=styles["Heading2"], fontSize=12, leading=15, spaceBefore=4, spaceAfter=1, textColor=ink
    )
    meta = ParagraphStyle("Meta", parent=styles["Normal"], fontSize=8.5, textColor=emerald, spaceAfter=5)
    empty = ParagraphStyle("Empty", parent=styles["Normal"], fontSize=9, textColor=colors.HexColor("#64748B"))

    story: list = []
    if not lotes:
        story.append(Paragraph("Nenhum lote neste projeto.", empty))

    for lote in lotes:
        bruto, irrf, liquido = _totais(lote)
        data: list[list] = [["SEQ.", "Nº NOTA", "DATA", "VALOR BRUTO", "IRRF", "VALOR LÍQUIDO"]]
        for i, n in enumerate(lote.notas, start=1):
            data.append([i, n.numero, _fmt_date(n.data), _brl(n.valor_bruto), _brl(n.irrf), _brl(n.valor_liquido)])

        table = Table(data, colWidths=[14 * mm, 25 * mm, 25 * mm, 38 * mm, 32 * mm, 36 * mm], repeatRows=1)
        style = [
            ("BACKGROUND", (0, 0), (-1, 0), ink),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("ALIGN", (0, 0), (2, -1), "CENTER"),
            ("ALIGN", (3, 0), (-1, -1), "RIGHT"),
            ("LINEBELOW", (0, 1), (-1, -1), 0.4, line),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ("RIGHTPADDING", (3, 0), (-1, -1), 8),
        ]
        for i in range(2, len(data), 2):
            style.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor(f"#{ZEBRA}")))
        table.setStyle(TableStyle(style))

        qtd = len(lote.notas)
        totais = Table(
            [
                [f"VALORES TOTAIS DAS NOTAS  ·  {qtd} {'nota' if qtd == 1 else 'notas'}", "", ""],
                ["Valor Bruto Total", "Valor do IRRF Total", "Valor Líquido Total"],
                [_brl(bruto), _brl(irrf), _brl(liquido)],
            ],
            colWidths=[170 * mm / 3] * 3,
        )
        totais.setStyle(
            TableStyle(
                [
                    ("SPAN", (0, 0), (-1, 0)),
                    ("BACKGROUND", (0, 0), (-1, 0), ink),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor(f"#{TOTALS}")),
                    ("TEXTCOLOR", (0, 1), (-1, 1), colors.HexColor("#334155")),
                    ("TEXTCOLOR", (1, 2), (1, 2), emerald),
                    ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, 1), 8),
                    ("FONTSIZE", (0, 2), (-1, 2), 12),
                    ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                    ("BOX", (0, 0), (-1, -1), 1, ink),
                    ("LINEBEFORE", (1, 1), (-1, -1), 0.5, line),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )

        info_irrf = "Sem retenção de IRRF" if lote.sem_irrf else f"Alíquota IRRF {_pct(lote.aliquota)}"
        story.append(
            KeepTogether(
                [
                    Paragraph(lote.titulo, h2),
                    Paragraph(f"{info_irrf}  ·  {qtd} {'nota' if qtd == 1 else 'notas'}", meta),
                    table,
                ]
            )
        )
        story.append(Spacer(1, 4 * mm))
        story.append(KeepTogether([totais]))
        story.append(Spacer(1, 10 * mm))

    doc.build(story, onFirstPage=_page_frame, onLaterPages=_page_frame)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{_filename(projeto.nome, "pdf")}"'},
    )
