from typing import Annotated

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, StringConstraints

from backend.app.acesso.application.solicitacoes import (
    FalhaAoRegistrarAcesso,
    SolicitacaoAcesso,
    SolicitacoesAcesso,
)

router = APIRouter(tags=["acesso"])


class DadosSolicitacao(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    nome: Annotated[str, StringConstraints(min_length=2, max_length=120)]
    email: Annotated[
        str,
        StringConstraints(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"),
    ]


@router.post("/solicitacoes-acesso", status_code=202)
def solicitar_acesso(dados: DadosSolicitacao, request: Request) -> Response:
    solicitacoes: SolicitacoesAcesso = request.app.state.solicitacoes_acesso
    try:
        solicitacoes.registrar(SolicitacaoAcesso(dados.email.lower(), dados.nome))
    except FalhaAoRegistrarAcesso:
        raise HTTPException(
            503, "Não foi possível registrar a solicitação agora."
        ) from None
    return Response(status_code=202)
