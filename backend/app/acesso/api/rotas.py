from math import ceil
from threading import Lock
from time import monotonic
from typing import Annotated

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, StringConstraints

from backend.app.acesso.application.solicitacoes import (
    FalhaAoRegistrarAcesso,
    SolicitacaoAcesso,
    SolicitacoesAcesso,
)

router = APIRouter(tags=["acesso"])


class LimiteSolicitacoes:
    def __init__(self) -> None:
        self._trava = Lock()
        self._fim = 0.0
        self._total = 0
        self._por_cliente: dict[str, int] = {}

    def verificar(self, cliente: str) -> None:
        with self._trava:
            agora = monotonic()
            if agora >= self._fim:
                self._fim = agora + 60
                self._total = 0
                self._por_cliente.clear()
            feitas = self._por_cliente.get(cliente, 0)
            if feitas >= 10 or self._total >= 100:
                raise HTTPException(
                    429,
                    "Muitas solicitações. Aguarde um minuto e tente novamente.",
                    headers={"Retry-After": str(ceil(self._fim - agora))},
                )
            self._por_cliente[cliente] = feitas + 1
            self._total += 1


class DadosSolicitacao(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    nome: Annotated[str, StringConstraints(min_length=2, max_length=120)]
    email: Annotated[
        str,
        StringConstraints(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"),
    ]


@router.post("/solicitacoes-acesso", status_code=202, max_body_size=4096)
def solicitar_acesso(dados: DadosSolicitacao, request: Request) -> Response:
    limite: LimiteSolicitacoes = request.app.state.limite_solicitacoes
    limite.verificar(request.client.host if request.client else "desconhecido")
    solicitacoes: SolicitacoesAcesso = request.app.state.solicitacoes_acesso
    try:
        solicitacoes.registrar(SolicitacaoAcesso(dados.email.lower(), dados.nome))
    except FalhaAoRegistrarAcesso:
        raise HTTPException(
            503, "Não foi possível registrar a solicitação agora."
        ) from None
    return Response(status_code=202)
