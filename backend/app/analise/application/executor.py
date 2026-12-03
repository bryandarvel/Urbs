import logging
from dataclasses import dataclass
from threading import Event
from typing import Protocol
from uuid import UUID

from backend.app.analise.domain.resultado import (
    Classificacoes,
    CodigoFalha,
    FalhaAnalise,
    Origem,
)
from backend.app.coleta.application.capturas import (
    FalhaArmazenamento,
    FalhaPersistencia,
    Foto,
)

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Tentativa:
    captura_id: UUID
    numero: int


class RepositorioAnalise(Protocol):
    def reivindicar(self, origem: Origem, prazo_segundos: int) -> Tentativa | None: ...

    def finalizar(
        self, tentativa: Tentativa, resultado: Classificacoes | CodigoFalha
    ) -> bool: ...


class LeitorImagem(Protocol):
    def ler_imagem(self, captura_id: UUID) -> Foto | None: ...


class ModeloVisao(Protocol):
    origem: Origem

    def analisar(self, foto: Foto) -> Classificacoes: ...


class ExecutorAnalise:
    def __init__(
        self,
        repositorio: RepositorioAnalise,
        imagens: LeitorImagem,
        modelo: ModeloVisao,
        prazo_segundos: int = 120,
    ):
        self.repositorio = repositorio
        self.imagens = imagens
        self.modelo = modelo
        self.prazo_segundos = prazo_segundos

    def processar_uma(self) -> bool:
        tentativa = self.repositorio.reivindicar(
            self.modelo.origem, self.prazo_segundos
        )
        if tentativa is None:
            return False

        resultado: Classificacoes | CodigoFalha
        try:
            foto = self.imagens.ler_imagem(tentativa.captura_id)
            if foto is None:
                raise FalhaAnalise("imagem_indisponivel")
            resultado = self.modelo.analisar(foto)
        except FalhaAnalise as erro:
            resultado = erro.codigo
        except FalhaArmazenamento:
            resultado = "imagem_indisponivel"

        if not self.repositorio.finalizar(tentativa, resultado):
            logger.info(
                "Prazo expirado para captura %s, tentativa %s.",
                tentativa.captura_id,
                tentativa.numero,
            )
        return True

    def executar(self, parar: Event) -> None:
        while not parar.is_set():
            try:
                if self.processar_uma():
                    continue
            except FalhaPersistencia:
                logger.warning("Banco indisponível para o executor de análise.")
            parar.wait(2)
