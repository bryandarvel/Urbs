from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from backend.app.auth import consulente
from backend.app.consultas.resultados import Categoria, ConsultasSQL

router = APIRouter(
    prefix="/dashboard", tags=["dashboard"], dependencies=[Depends(consulente)]
)


class Ponto(BaseModel):
    captura_id: UUID
    latitude: float
    longitude: float
    capturada_em: datetime
    categorias: list[Categoria]
    origem: Literal["modelo", "simulada"]


class Indicadores(BaseModel):
    total_capturas_com_indicios: int
    por_categoria: dict[Categoria, int]
    capturas_simuladas: int


@router.get("/mapa", response_model=list[Ponto])
def mapa(request: Request, categoria: Categoria | None = None) -> list[dict]:
    consultas: ConsultasSQL = request.app.state.consultas
    return consultas.mapa(categoria)


@router.get("/indicadores", response_model=Indicadores)
def indicadores(request: Request) -> dict:
    consultas: ConsultasSQL = request.app.state.consultas
    return consultas.indicadores()
