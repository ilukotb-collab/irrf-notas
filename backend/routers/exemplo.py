"""Example batch (the user's reference data) for the 'Carregar Exemplo' button."""

from fastapi import APIRouter

from lib.db import db
from models.fiscal import Lote, Nota

router = APIRouter()

EXEMPLO_TITULO = "Exemplo — Prestação de Serviços"
EXEMPLO_ALIQUOTA = 0.24
EXEMPLO_DATA = "2024-12-22"
_EXEMPLO_NOTAS = [
    "3125", "3126", "3127", "3128", "3129", "3223", "3224", "3225", "3226", "3227",
    "3228", "3240", "3241", "3242", "3243", "3244", "3245", "3246", "3247", "3253",
]
_EXEMPLO_VALORES = [
    400.40, 385.84, 269.36, 145.60, 595.58, 828.18, 232.20, 642.42, 812.70, 400.40,
    69.66, 387.00, 145.60, 400.40, 145.60, 385.84, 334.88, 626.94, 286.38, 835.92,
]


@router.post("/lotes/exemplo", response_model=Lote, status_code=201)
async def criar_lote_exemplo() -> Lote:
    existing = await db.lotes.find_one({"titulo": EXEMPLO_TITULO})
    if existing:
        return Lote(**existing)

    lote = Lote(titulo=EXEMPLO_TITULO, aliquota=EXEMPLO_ALIQUOTA, data=EXEMPLO_DATA)
    await db.lotes.insert_one(lote.model_dump())
    for numero, valor in zip(_EXEMPLO_NOTAS, _EXEMPLO_VALORES):
        nota = Nota(lote_id=lote.id, numero=numero, data=EXEMPLO_DATA, valor_bruto=valor)
        await db.notas.insert_one(nota.model_dump())
    return lote


@router.get("/lotes/exemplo/check")
async def exemplo_existe() -> dict:
    existing = await db.lotes.find_one({"titulo": EXEMPLO_TITULO})
    return {"existe": existing is not None}
