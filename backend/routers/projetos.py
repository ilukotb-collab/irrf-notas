"""Projetos: each project holds its own lotes. Saved side by side; the user switches between them."""

from fastapi import APIRouter, HTTPException
from pymongo import ASCENDING

from lib.db import db
from models.fiscal import Projeto, ProjetoCreate, ProjetoResumo, ProjetoUpdate

router = APIRouter()

PROJETO_PADRAO = "Meu projeto"


async def get_projeto_or_404(projeto_id: str) -> Projeto:
    doc = await db.projetos.find_one({"id": projeto_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Projeto não encontrado")
    return Projeto(**doc)


async def migrar_lotes_sem_projeto() -> None:
    """One-off upgrade: lotes created before projects existed move into a default project."""
    if not await db.lotes.find_one({"projeto_id": {"$exists": False}}):
        return
    doc = await db.projetos.find_one({}, sort=[("criado_em", ASCENDING)])
    projeto = Projeto(**doc) if doc else Projeto(nome=PROJETO_PADRAO)
    if not doc:
        await db.projetos.insert_one(projeto.model_dump())
    await db.lotes.update_many(
        {"projeto_id": {"$exists": False}}, {"$set": {"projeto_id": projeto.id}}
    )


@router.get("/projetos", response_model=list[ProjetoResumo])
async def list_projetos() -> list[ProjetoResumo]:
    docs = await db.projetos.find().sort("criado_em", ASCENDING).to_list(500)
    out: list[ProjetoResumo] = []
    for doc in docs:
        projeto = Projeto(**doc)
        lote_ids = [
            lote["id"] async for lote in db.lotes.find({"projeto_id": projeto.id}, {"id": 1})
        ]
        qtd_notas = await db.notas.count_documents({"lote_id": {"$in": lote_ids}}) if lote_ids else 0
        out.append(
            ProjetoResumo(**projeto.model_dump(), qtd_lotes=len(lote_ids), qtd_notas=qtd_notas)
        )
    return out


@router.post("/projetos", response_model=Projeto, status_code=201)
async def create_projeto(input: ProjetoCreate) -> Projeto:
    projeto = Projeto(nome=input.nome.strip())
    await db.projetos.insert_one(projeto.model_dump())
    return projeto


@router.patch("/projetos/{projeto_id}", response_model=Projeto)
async def rename_projeto(projeto_id: str, input: ProjetoUpdate) -> Projeto:
    await get_projeto_or_404(projeto_id)
    await db.projetos.update_one({"id": projeto_id}, {"$set": {"nome": input.nome.strip()}})
    return await get_projeto_or_404(projeto_id)


@router.delete("/projetos/{projeto_id}/lotes", status_code=204)
async def delete_all_lotes(projeto_id: str) -> None:
    """Remove all lotes and their notes from one project, keeping the project itself."""
    await get_projeto_or_404(projeto_id)
    lote_ids = [lote["id"] async for lote in db.lotes.find({"projeto_id": projeto_id}, {"id": 1})]
    if lote_ids:
        await db.notas.delete_many({"lote_id": {"$in": lote_ids}})
    await db.lotes.delete_many({"projeto_id": projeto_id})


@router.delete("/projetos/{projeto_id}", status_code=204)
async def delete_projeto(projeto_id: str) -> None:
    """Explicit user action (confirmed in the UI): removes the project, its lotes and their notes."""
    await get_projeto_or_404(projeto_id)
    lote_ids = [lote["id"] async for lote in db.lotes.find({"projeto_id": projeto_id}, {"id": 1})]
    if lote_ids:
        await db.notas.delete_many({"lote_id": {"$in": lote_ids}})
    await db.lotes.delete_many({"projeto_id": projeto_id})
    await db.projetos.delete_one({"id": projeto_id})
