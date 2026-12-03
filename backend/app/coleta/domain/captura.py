from dataclasses import dataclass
from datetime import UTC, datetime
from math import isfinite
from uuid import UUID


@dataclass(frozen=True)
class Localizacao:
    latitude: float
    longitude: float
    precisao_metros: float

    def __post_init__(self) -> None:
        if not -90 <= self.latitude <= 90 or not -180 <= self.longitude <= 180:
            raise ValueError("Latitude ou longitude fora do intervalo.")
        if not isfinite(self.precisao_metros) or self.precisao_metros < 0:
            raise ValueError("A precisão deve ser finita e não negativa.")


@dataclass(frozen=True)
class Captura:
    id: UUID
    coletor_id: UUID
    localizacao: Localizacao
    capturada_em: datetime
    recebida_em: datetime
    chave_imagem: str
    tipo_imagem: str


def horario_utc(capturada_em: datetime) -> datetime:
    if capturada_em.utcoffset() is None:
        raise ValueError("Informe o horário com fuso.")
    return capturada_em.astimezone(UTC)
