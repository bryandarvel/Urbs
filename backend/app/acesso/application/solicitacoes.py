from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class SolicitacaoAcesso:
    email: str
    nome: str


class FalhaAoRegistrarAcesso(Exception):
    pass


class SolicitacoesAcesso(Protocol):
    def registrar(self, solicitacao: SolicitacaoAcesso) -> None: ...
