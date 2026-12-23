"""Pydantic models for the fiscal invoice calculator (lotes + notas fiscais)."""

import uuid
from datetime import datetime, timezone
from typing import Optional

from pydantic import BaseModel, Field

from lib.dates import today_iso


def _uuid() -> str:
    return str(uuid.uuid4())


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


class NotaCreate(BaseModel):
    numero: str
    data: Optional[str] = None  # ISO "YYYY-MM-DD"; None → lote date
    valor_bruto: float = Field(ge=0)
    irrf_manual: Optional[float] = Field(default=None, ge=0)


class NotaUpdate(BaseModel):
    numero: Optional[str] = None
    data: Optional[str] = None
    valor_bruto: Optional[float] = Field(default=None, ge=0)
    irrf_manual: Optional[float] = Field(default=None, ge=0)


class Nota(BaseModel):
    id: str = Field(default_factory=_uuid)
    lote_id: str
    numero: str
    data: Optional[str] = None
    valor_bruto: float
    irrf_manual: Optional[float] = None
    criado_em: datetime = Field(default_factory=_now_utc)


class NotaOut(Nota):
    """Nota enriched with the resolved date, aliquota and computed tax values."""

    data: str  # always resolved (falls back to the lote date)
    aliquota: float
    irrf: float
    valor_liquido: float


class ProjetoCreate(BaseModel):
    nome: str = Field(min_length=1, max_length=120)


class ProjetoUpdate(BaseModel):
    nome: str = Field(min_length=1, max_length=120)


class Projeto(BaseModel):
    id: str = Field(default_factory=_uuid)
    nome: str
    criado_em: datetime = Field(default_factory=_now_utc)


class ProjetoResumo(Projeto):
    qtd_lotes: int = 0
    qtd_notas: int = 0


class LoteCreate(BaseModel):
    projeto_id: str
    titulo: str = Field(min_length=1)
    aliquota: float = Field(default=0, ge=0, le=100)
    sem_irrf: bool = False
    data: str = Field(default_factory=lambda: today_iso())  # ISO "YYYY-MM-DD", shared by all notes


class LoteUpdate(BaseModel):
    titulo: Optional[str] = Field(default=None, min_length=1)
    aliquota: Optional[float] = Field(default=None, ge=0, le=100)
    sem_irrf: Optional[bool] = None
    data: Optional[str] = None


class Lote(BaseModel):
    id: str = Field(default_factory=_uuid)
    projeto_id: str
    titulo: str
    aliquota: float
    sem_irrf: bool = False
    data: str = Field(default_factory=lambda: today_iso())
    criado_em: datetime = Field(default_factory=_now_utc)


class LoteComNotas(Lote):
    notas: list[NotaOut] = Field(default_factory=list)


def compute_irrf(
    valor_bruto: float,
    aliquota: float,
    irrf_manual: Optional[float],
    sem_irrf: bool = False,
) -> float:
    """Return zero for IRRF-exempt batches, otherwise use manual or percentage calculation."""
    if sem_irrf:
        return 0.0
    if irrf_manual is not None:
        return round(irrf_manual, 2)
    return round(valor_bruto * (aliquota / 100.0), 2)
