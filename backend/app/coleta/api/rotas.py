from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    Response,
    UploadFile,
)
from pydantic import BaseModel

from backend.app.auth import CACHE_PRIVADO, Usuario, UsuarioAtual, coletor
from backend.app.coleta.application.capturas import ConflitoDeCaptura, ServicoCapturas
from backend.app.coleta.domain.captura import Captura, Localizacao, horario_utc
from backend.app.coleta.infrastructure.imagens import MAX_FOTO_BYTES, validar_foto
from backend.app.consultas.resultados import ConsultasSQL

router = APIRouter(prefix="/capturas", tags=["capturas"])


class CapturaCriada(BaseModel):
    captura_id: UUID
    estado_captura: str


class CapturaDetalhe(BaseModel):
    captura_id: UUID
    latitude: float
    longitude: float
    precisao_metros: float
    capturada_em: datetime
    recebida_em: datetime
    estado_analise: str
    situacao_analise: str
    buraco: str | None
    descarte_irregular: str | None
    origem: str | None


@router.post(
    "",
    status_code=201,
    response_model=CapturaCriada,
    max_body_size=MAX_FOTO_BYTES + 64 * 1024,
    form_limits={"max_files": 1, "max_fields": 5, "max_part_size": 1024},
)
def criar_captura(
    request: Request,
    usuario: Annotated[Usuario, Depends(coletor)],
    imagem: Annotated[UploadFile, File()],
    latitude: Annotated[float, Form()],
    longitude: Annotated[float, Form()],
    precisao_metros: Annotated[float, Form()],
    capturada_em: Annotated[str, Form()],
    chave_envio: Annotated[UUID | None, Form()] = None,
) -> CapturaCriada:
    if imagem.size is not None and imagem.size > MAX_FOTO_BYTES:
        raise HTTPException(413, "A foto deve ter até 8 MiB.")
    conteudo = imagem.file.read(MAX_FOTO_BYTES + 1)
    if len(conteudo) > MAX_FOTO_BYTES:
        raise HTTPException(413, "A foto deve ter até 8 MiB.")
    try:
        localizacao = Localizacao(latitude, longitude, precisao_metros)
        horario = horario_utc(datetime.fromisoformat(capturada_em))
        foto = validar_foto(conteudo)
    except ValueError as erro:
        raise HTTPException(422, str(erro)) from None
    servico: ServicoCapturas = request.app.state.capturas
    try:
        captura = servico.salvar(usuario.id, localizacao, horario, foto, chave_envio)
    except ConflitoDeCaptura:
        raise HTTPException(
            409, "A chave de envio já pertence a outra captura."
        ) from None
    return CapturaCriada(captura_id=captura.id, estado_captura="salva")


def captura_autorizada(
    servico: ServicoCapturas, captura_id: UUID, usuario: Usuario
) -> Captura:
    captura = servico.repositorio.obter(captura_id)
    if captura is None or (
        usuario.perfil == "coletor" and captura.coletor_id != usuario.id
    ):
        raise HTTPException(404, "Captura não encontrada.")
    return captura


@router.get("/{captura_id}", response_model=CapturaDetalhe)
def detalhe(
    captura_id: UUID, request: Request, usuario: UsuarioAtual
) -> CapturaDetalhe:
    servico: ServicoCapturas = request.app.state.capturas
    consultas: ConsultasSQL = request.app.state.consultas
    captura = captura_autorizada(servico, captura_id, usuario)
    analise = consultas.analise(captura.id)
    return CapturaDetalhe(
        captura_id=captura.id,
        latitude=captura.localizacao.latitude,
        longitude=captura.localizacao.longitude,
        precisao_metros=captura.localizacao.precisao_metros,
        capturada_em=captura.capturada_em,
        recebida_em=captura.recebida_em,
        estado_analise=analise.estado,
        situacao_analise=analise.situacao,
        buraco=analise.buraco,
        descarte_irregular=analise.descarte_irregular,
        origem=analise.origem,
    )


@router.get("/{captura_id}/imagem", response_class=Response)
def ler_imagem(captura_id: UUID, request: Request, usuario: UsuarioAtual) -> Response:
    servico: ServicoCapturas = request.app.state.capturas
    captura = captura_autorizada(servico, captura_id, usuario)
    return Response(
        content=servico.armazenamento.ler(captura.chave_imagem),
        media_type=captura.tipo_imagem,
        headers={
            "Cache-Control": CACHE_PRIVADO,
            "X-Content-Type-Options": "nosniff",
        },
    )
