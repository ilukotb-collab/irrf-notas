"""Lotes (batches) of notas fiscais and their notes — CRUD on /api."""

from fastapi import APIRouter, HTTPException, Query
from pymongo import ASCENDING

from lib.db import db
from models.fiscal import (
    Lote,
    LoteComNotas,
    LoteCreate,
    LoteUpdate,
    Nota,
    NotaCreate,
    NotaOut,
    NotaUpdate,
    compute_irrf,
)

from routers.projetos import get_projeto_or_404

router = APIRouter()


def to_nota_out(doc: dict, lote: Lote) -> NotaOut:
    """Resolve date (own or lote's) and IRRF/líquido for one stored nota."""
    nota = Nota(**{k: v for k, v in doc.items() if k in Nota.model_fields})
    irrf = compute_irrf(nota.valor_bruto, lote.aliquota, nota.irrf_manual, lote.sem_irrf)
    return NotaOut(
        **nota.model_dump(exclude={"data"}),
        data=nota.data or lote.data,
        aliquota=lote.aliquota,
        irrf=irrf,
        valor_liquido=round(nota.valor_bruto - irrf, 2),
    )


async def _get_lote_or_404(lote_id: str) -> Lote:
    doc = await db.lotes.find_one({"id": lote_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Lote não encontrado")
    return Lote(**doc)


async def collect_lotes(projeto_id: str) -> list[LoteComNotas]:
    lotes = (
        await db.lotes.find({"projeto_id": projeto_id}).sort("criado_em", ASCENDING).to_list(500)
    )
    out: list[LoteComNotas] = []
    for doc in lotes:
        lote = Lote(**doc)
        notas_docs = (
            await db.notas.find({"lote_id": lote.id}).sort("criado_em", ASCENDING).to_list(5000)
        )
        notas = [to_nota_out(d, lote) for d in notas_docs]
        out.append(LoteComNotas(**lote.model_dump(), notas=notas))
    return out


@router.get("/lotes", response_model=list[LoteComNotas])
async def list_lotes(projeto_id: str = Query(...)) -> list[LoteComNotas]:
    await get_projeto_or_404(projeto_id)
    return await collect_lotes(projeto_id)


@router.post("/lotes", response_model=Lote, status_code=201)
async def create_lote(input: LoteCreate) -> Lote:
    await get_projeto_or_404(input.projeto_id)
    lote = Lote(**input.model_dump())
    await db.lotes.insert_one(lote.model_dump())
    return lote


@router.patch("/lotes/{lote_id}", response_model=Lote)
async def update_lote(lote_id: str, input: LoteUpdate) -> Lote:
    await _get_lote_or_404(lote_id)
    updates = {k: v for k, v in input.model_dump(exclude_unset=True).items() if v is not None}
    if not updates:
        raise HTTPException(status_code=422, detail="Nada para atualizar")
    await db.lotes.update_one({"id": lote_id}, {"$set": updates})
    if "data" in updates:
        # "Aplicar data a todas as notas": the lote date overwrites every note's date
        await db.notas.update_many({"lote_id": lote_id}, {"$set": {"data": updates["data"]}})
    doc = await db.lotes.find_one({"id": lote_id})
    return Lote(**doc)


@router.delete("/lotes/{lote_id}", status_code=204)
async def delete_lote(lote_id: str) -> None:
    await _get_lote_or_404(lote_id)
    await db.notas.delete_many({"lote_id": lote_id})
    await db.lotes.delete_one({"id": lote_id})


@router.delete("/lotes/{lote_id}/notas", status_code=204)
async def clear_notas(lote_id: str) -> None:
    """Explicit user action (confirmed in the UI): removes every note of one lote, keeps the lote."""
    await _get_lote_or_404(lote_id)
    await db.notas.delete_many({"lote_id": lote_id})


@router.post("/lotes/{lote_id}/notas", response_model=NotaOut, status_code=201)
async def create_nota(lote_id: str, input: NotaCreate) -> NotaOut:
    lote = await _get_lote_or_404(lote_id)
    payload = input.model_dump()
    payload["data"] = payload["data"] or lote.data
    nota = Nota(lote_id=lote.id, **payload)
    await db.notas.insert_one(nota.model_dump())
    return to_nota_out(nota.model_dump(), lote)


@router.patch("/notas/{nota_id}", response_model=NotaOut)
async def update_nota(nota_id: str, input: NotaUpdate) -> NotaOut:
    doc = await db.notas.find_one({"id": nota_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Nota não encontrada")
    updates = input.model_dump(exclude_unset=True)
    # numero/data/valor can't be cleared; irrf_manual=None means "back to automatic"
    updates = {k: v for k, v in updates.items() if v is not None or k == "irrf_manual"}
    if updates:
        await db.notas.update_one({"id": nota_id}, {"$set": updates})
    updated = await db.notas.find_one({"id": nota_id})
    lote = await _get_lote_or_404(updated["lote_id"])
    return to_nota_out(updated, lote)


@router.delete("/notas/{nota_id}", status_code=204)
async def delete_nota(nota_id: str) -> None:
    result = await db.notas.delete_one({"id": nota_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Nota não encontrada")
