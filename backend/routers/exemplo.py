"""Example batch (the user's reference data) for the 'Carregar Exemplo' button."""

from fastapi import APIRouter

from lib.db import db
from models.fiscal import Lote, Nota, compute_irrf

router = APIRouter()

EXEMPLO_TITULO = "Exemplo — Prestação de Serviços"
EXEMPLO_ALIQUOTA = 0.24
_EXEMPLO_NOTAS = [
    ("3125", "2024-12-22", 400.40),
    ("3126", "2024-12-22", 385.84),
    ("3127", "2024-12-22", 269.36),
    ("3128", "2024-12-22", 145.60),
    ("3129", "2024-12-22", 595.58),
    ("3223", "2024-12-22", 828.18),
    ("3224", "2024-12-22", 232.20),
    ("3225", "2024-12-22", 642.42),
    ("3226", "2024-12-22", 812.70),
    ("3227", "2024-12-22", 400.40),
    ("3228", "2024-12-22", 69.66),
    ("3240", "2024-12-22", 387.00),
    ("3241", "2024-12-22", 145.60),
    ("3242", "2024-12-22", 400.40),
    ("3243", "2024-12-22", 145.60),
    ("3244", "2024-12-22", 385.84),
    ("3245", "2024-12-22", 334.88),
    ("3246", "2024-12-22", 626.94),
    ("3247", "2024-12-22", 286.38),
    ("3253", "2024-12-22", 835.92),
]


@router.post("/lotes/exemplo", response_model=Lote, status_code=201)
async def criar_lote_exemplo() -> Lote:
    existing = await db.lotes.find_one({"titulo": EXEMPLO_TITULO})
    if existing:
        return Lote(**existing)

    lote = Lote(titulo=EXEMPLO_TITULO, aliquota=EXEMPLO_ALIQUOTA)
    await db.lotes.insert_one(lote.model_dump())
    for numero, data, valor in _EXEMPLO_NOTAS:
        nota = Nota(lote_id=lote.id, numero=numero, data=data, valor_bruto=valor)
        await db.notas.insert_one(nota.model_dump())
    return lote


@router.get("/lotes/exemplo/check")
async def exemplo_existe() -> dict:
    existing = await db.lotes.find_one({"titulo": EXEMPLO_TITULO})
    return {"existe": existing is not None}
