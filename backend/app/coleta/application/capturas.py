import logging
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol
from uuid import UUID, uuid4, uuid5

from backend.app.coleta.domain.captura import Captura, Localizacao, horario_utc

logger = logging.getLogger(__name__)


class RepositorioCapturas(Protocol):
    def reservar(self, captura: Captura) -> bool: ...
    def disponibilizar(self, captura_id: UUID) -> None: ...
    def obter(self, captura_id: UUID, *, incluir_reserva: bool = False) -> Captura | None: ...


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


class ConflitoDeCaptura(Exception):
    """A chave de envio já identifica outros dados."""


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
        chave_envio: UUID | None = None,
    ) -> Captura:
        captura_id = uuid5(coletor_id, str(chave_envio)) if chave_envio else uuid4()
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
        reservada = self.repositorio.reservar(captura)
        if not reservada:
            existente = self.repositorio.obter(captura.id, incluir_reserva=True)
            if existente is None:
                raise FalhaPersistencia
            if (
                existente.coletor_id != coletor_id
                or existente.localizacao != captura.localizacao
                or existente.capturada_em != captura.capturada_em
                or existente.chave_imagem != captura.chave_imagem
            ):
                raise ConflitoDeCaptura
            captura = existente
        try:
            try:
                self.armazenamento.gravar(captura.chave_imagem, foto.conteudo, foto.tipo)
            except FalhaArmazenamento as falha:
                if chave_envio is None:
                    raise
                # O Storage pode ter gravado o objeto antes de perder a resposta.
                try:
                    armazenada = self.armazenamento.ler(captura.chave_imagem)
                except FalhaArmazenamento:
                    raise falha from None
                if armazenada != foto.conteudo:
                    raise ConflitoDeCaptura from None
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
