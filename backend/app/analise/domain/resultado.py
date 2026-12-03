from dataclasses import dataclass
from typing import Literal

Classificacao = Literal["presente", "ausente", "inconclusivo"]
Origem = Literal["modelo", "simulada"]
CodigoFalha = Literal[
    "timeout",
    "indisponivel",
    "resposta_invalida",
    "imagem_indisponivel",
    "execucao_interrompida",
]


@dataclass(frozen=True)
class Classificacoes:
    buraco: Classificacao
    descarte_irregular: Classificacao
    versao_modelo: str


class FalhaAnalise(Exception):
    def __init__(self, codigo: CodigoFalha):
        self.codigo: CodigoFalha = codigo
        super().__init__(codigo)
