from datetime import UTC, datetime
from uuid import UUID

import sqlalchemy as sa
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from backend.app.coleta.application.capturas import FalhaPersistencia
from backend.app.coleta.domain.captura import Captura, Localizacao

metadata = sa.MetaData()
capturas = sa.Table(
    "capturas",
    metadata,
    sa.Column("id", sa.Uuid(), primary_key=True),
    sa.Column("coletor_id", sa.Uuid(), nullable=False),
    sa.Column("latitude", sa.Float(), nullable=False),
    sa.Column("longitude", sa.Float(), nullable=False),
    sa.Column("precisao_metros", sa.Float(), nullable=False),
    sa.Column("capturada_em", sa.DateTime(timezone=True), nullable=False),
    sa.Column("recebida_em", sa.DateTime(timezone=True), nullable=False),
    sa.Column("chave_imagem", sa.String(80), nullable=False, unique=True),
    sa.Column("tipo_imagem", sa.String(24), nullable=False),
    sa.Column("disponivel_em", sa.DateTime(timezone=True)),
)


def utc(valor: datetime) -> datetime:
    # SQLite, usado nos testes locais, devolve o timestamp sem o fuso.
    if valor.tzinfo is None:
        return valor.replace(tzinfo=UTC)
    return valor.astimezone(UTC)


class CapturasSQL:
    def __init__(self, engine: Engine):
        self.engine = engine

    def reservar(self, captura: Captura) -> bool:
        try:
            with self.engine.begin() as conexao:
                conexao.execute(
                    capturas.insert().values(
                        id=captura.id,
                        coletor_id=captura.coletor_id,
                        latitude=captura.localizacao.latitude,
                        longitude=captura.localizacao.longitude,
                        precisao_metros=captura.localizacao.precisao_metros,
                        capturada_em=captura.capturada_em,
                        recebida_em=captura.recebida_em,
                        chave_imagem=captura.chave_imagem,
                        tipo_imagem=captura.tipo_imagem,
                    )
                )
        except IntegrityError as erro:
            if self.obter(captura.id, incluir_reserva=True) is not None:
                return False
            raise FalhaPersistencia from erro
        except SQLAlchemyError as erro:
            raise FalhaPersistencia from erro
        return True

    def disponibilizar(self, captura_id: UUID) -> None:
        try:
            with self.engine.begin() as conexao:
                resultado = conexao.execute(
                    capturas.update()
                    .where(capturas.c.id == captura_id)
                    .values(
                        disponivel_em=sa.func.coalesce(
                            capturas.c.disponivel_em, datetime.now(UTC)
                        )
                    )
                )
                if resultado.rowcount != 1:
                    raise FalhaPersistencia
        except SQLAlchemyError as erro:
            raise FalhaPersistencia from erro

    def obter(self, captura_id: UUID, *, incluir_reserva: bool = False) -> Captura | None:
        consulta = capturas.select().where(capturas.c.id == captura_id)
        if not incluir_reserva:
            consulta = consulta.where(capturas.c.disponivel_em.is_not(None))
        try:
            with self.engine.connect() as conexao:
                linha = conexao.execute(consulta).one_or_none()
        except SQLAlchemyError as erro:
            raise FalhaPersistencia from erro
        if linha is None:
            return None
        return Captura(
            linha.id,
            linha.coletor_id,
            Localizacao(linha.latitude, linha.longitude, linha.precisao_metros),
            utc(linha.capturada_em),
            utc(linha.recebida_em),
            linha.chave_imagem,
            linha.tipo_imagem,
        )
