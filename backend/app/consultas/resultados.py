from dataclasses import dataclass
from typing import Literal
from uuid import UUID

import sqlalchemy as sa
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError

from backend.app.analise.infrastructure.tabelas import resultados, tentativas
from backend.app.coleta.application.capturas import FalhaPersistencia
from backend.app.coleta.infrastructure.postgres import capturas, utc

Categoria = Literal["buraco", "descarte_irregular"]
EstadoProcessamento = Literal["aguardando", "em_analise", "falha"]
ESTADOS_PROCESSAMENTO: tuple[EstadoProcessamento, ...] = (
    "aguardando",
    "em_analise",
    "falha",
)

# Projeção compartilhada. A Pessoa B publica o resultado vigente nesta tabela.


@dataclass(frozen=True)
class Resultado:
    estado: str
    buraco: str | None = None
    descarte_irregular: str | None = None
    origem: str | None = None

    @property
    def situacao(self) -> str:
        if self.estado != "concluida":
            return self.estado
        if "presente" in (self.buraco, self.descarte_irregular):
            return "com_indicios"
        if "inconclusivo" in (self.buraco, self.descarte_irregular):
            return "inconclusivo"
        return "sem_achados"


class ConsultasSQL:
    def __init__(self, engine: Engine):
        self.engine = engine

    def analise(self, captura_id: UUID) -> Resultado:
        stmt = resultados.select().where(resultados.c.captura_id == captura_id)
        try:
            with self.engine.connect() as conexao:
                linha = conexao.execute(stmt).one_or_none()
        except SQLAlchemyError as erro:
            raise FalhaPersistencia from erro
        if linha is None:
            return Resultado("pendente")
        return Resultado(
            linha.estado, linha.buraco, linha.descarte_irregular, linha.origem
        )

    def mapa(self, categoria: Categoria | None) -> list[dict]:
        stmt = (
            sa.select(
                capturas.c.id,
                capturas.c.latitude,
                capturas.c.longitude,
                capturas.c.capturada_em,
                resultados.c.buraco,
                resultados.c.descarte_irregular,
                resultados.c.origem,
            )
            .select_from(capturas.join(resultados))
            .where(*self._com_indicios())
        )
        if categoria is not None:
            stmt = stmt.where(resultados.c[categoria] == "presente")
        stmt = stmt.order_by(capturas.c.capturada_em.desc(), capturas.c.id)
        try:
            with self.engine.connect() as conexao:
                linhas = conexao.execute(stmt).all()
        except SQLAlchemyError as erro:
            raise FalhaPersistencia from erro
        return [
            {
                "captura_id": linha.id,
                "latitude": linha.latitude,
                "longitude": linha.longitude,
                "capturada_em": utc(linha.capturada_em),
                "categorias": [
                    categoria
                    for categoria in ("buraco", "descarte_irregular")
                    if linha._mapping[categoria] == "presente"
                ],
                "origem": linha.origem,
            }
            for linha in linhas
        ]

    def indicadores(self) -> dict:
        stmt = (
            sa.select(
                sa.func.count().label("total"),
                sa.func.count(sa.case((resultados.c.buraco == "presente", 1))).label(
                    "buraco"
                ),
                sa.func.count(
                    sa.case((resultados.c.descarte_irregular == "presente", 1))
                ).label("descarte_irregular"),
                sa.func.count(sa.case((resultados.c.origem == "simulada", 1))).label(
                    "simuladas"
                ),
            )
            .select_from(capturas.join(resultados))
            .where(*self._com_indicios())
        )
        try:
            with self.engine.connect() as conexao:
                linha = conexao.execute(stmt).one()
        except SQLAlchemyError as erro:
            raise FalhaPersistencia from erro
        return {
            "total_capturas_com_indicios": linha.total,
            "por_categoria": {
                "buraco": linha.buraco,
                "descarte_irregular": linha.descarte_irregular,
            },
            "capturas_simuladas": linha.simuladas,
        }

    def processamento(self) -> dict:
        historico = tentativas.alias()
        ultima = (
            sa.select(sa.func.max(historico.c.numero))
            .where(historico.c.captura_id == capturas.c.id)
            .correlate(capturas)
            .scalar_subquery()
        )
        estado = sa.case(
            (tentativas.c.estado == "falha", "falha"),
            (
                sa.and_(
                    tentativas.c.estado == "em_execucao",
                    tentativas.c.expira_em > sa.func.current_timestamp(),
                ),
                "em_analise",
            ),
            else_="aguardando",
        ).label("estado")
        fila = (
            sa.select(capturas.c.id, capturas.c.capturada_em, estado)
            .select_from(
                capturas.outerjoin(
                    tentativas,
                    sa.and_(
                        tentativas.c.captura_id == capturas.c.id,
                        tentativas.c.numero == ultima,
                    ),
                )
            )
            .where(
                capturas.c.disponivel_em.is_not(None),
                sa.or_(
                    tentativas.c.numero.is_(None), tentativas.c.estado != "concluida"
                ),
            )
            .subquery()
        )
        ordem = (fila.c.capturada_em.desc(), fila.c.id)
        por_estado = sa.select(
            fila,
            sa.func.count().over(partition_by=fila.c.estado).label("total"),
            sa.func.row_number()
            .over(partition_by=fila.c.estado, order_by=ordem)
            .label("posicao"),
        ).subquery()
        stmt = (
            sa.select(por_estado)
            .where(por_estado.c.posicao <= 5)
            .order_by(por_estado.c.estado, por_estado.c.posicao)
        )
        try:
            with self.engine.connect() as conexao:
                linhas = conexao.execute(stmt).all()
        except SQLAlchemyError as erro:
            raise FalhaPersistencia from erro
        grupos = {
            estado: {"total": 0, "recentes": []} for estado in ESTADOS_PROCESSAMENTO
        }
        for linha in linhas:
            grupo = grupos[linha.estado]
            grupo["total"] = linha.total
            grupo["recentes"].append(
                {"captura_id": linha.id, "capturada_em": utc(linha.capturada_em)}
            )
        return grupos

    @staticmethod
    def _com_indicios() -> tuple:
        return (
            capturas.c.disponivel_em.is_not(None),
            resultados.c.estado == "concluida",
            sa.or_(
                resultados.c.buraco == "presente",
                resultados.c.descarte_irregular == "presente",
            ),
        )
