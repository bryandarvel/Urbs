import logging
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol
from uuid import UUID, uuid4

from backend.app.coleta.domain.captura import Captura, Localizacao, horario_utc

logger = logging.getLogger(__name__)


class RepositorioCapturas(Protocol):
    def reservar(self, captura: Captura) -> None: ...
    def disponibilizar(self, captura_id: UUID) -> None: ...
    def obter(self, captura_id: UUID) -> Captura | None: ...


class ArmazenamentoFotos(Protocol):
    def gravar(self, chave: str, conteudo: bytes, tipo: str) -> None: ...
    def ler(self, chave: str) -> bytes: ...


@dataclass(frozen=True)
class Foto:
    conteudo: bytes
    tipo: str
    extensao: str


class FalhaPersistencia(Exception):
    """O serviço de persistência não confirmou a operação."""


class FalhaArmazenamento(Exception):
    """O serviço de imagens não confirmou a operação."""


class ServicoCapturas:
    def __init__(
        self, repositorio: RepositorioCapturas, armazenamento: ArmazenamentoFotos
    ):
        self.repositorio = repositorio
        self.armazenamento = armazenamento

    def salvar(
        self,
        coletor_id: UUID,
        localizacao: Localizacao,
        capturada_em: datetime,
        foto: Foto,
    ) -> Captura:
        captura_id = uuid4()
        captura = Captura(
            captura_id,
            coletor_id,
            localizacao,
            horario_utc(capturada_em),
            datetime.now(UTC),
            f"{captura_id}.{foto.extensao}",
            foto.tipo,
        )
        # A reserva vincula a chave à captura inclusive se a confirmação externa falhar.
        self.repositorio.reservar(captura)
        try:
            self.armazenamento.gravar(captura.chave_imagem, foto.conteudo, foto.tipo)
            self.repositorio.disponibilizar(captura.id)
        except (FalhaArmazenamento, FalhaPersistencia):
            logger.warning("Persistência da captura %s não confirmada.", captura.id)
            raise
        return captura

    def ler_imagem(self, captura_id: UUID) -> Foto | None:
        """Entrada do executor para ler a imagem de uma captura disponível."""
        captura = self.repositorio.obter(captura_id)
        if captura is None:
            return None
        return Foto(
            self.armazenamento.ler(captura.chave_imagem),
            captura.tipo_imagem,
            captura.chave_imagem.rsplit(".", 1)[-1],
        )
