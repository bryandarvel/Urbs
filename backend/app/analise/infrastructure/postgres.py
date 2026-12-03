from collections.abc import Iterator
from contextlib import contextmanager
from datetime import timedelta
from uuid import UUID

import sqlalchemy as sa
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.exc import SQLAlchemyError

from backend.app.analise.application.executor import Tentativa
from backend.app.analise.domain.resultado import Classificacoes, CodigoFalha, Origem
from backend.app.analise.infrastructure.tabelas import resultados, tentativas
from backend.app.coleta.application.capturas import FalhaPersistencia
from backend.app.coleta.infrastructure.postgres import capturas, utc


class AnalisesSQL:
    def __init__(self, engine: Engine):
        self.engine = engine

    @contextmanager
    def _transacao(self) -> Iterator[Connection]:
        try:
            with self.engine.begin() as conexao:
                if conexao.dialect.name == "sqlite":
                    conexao.exec_driver_sql("PRAGMA foreign_keys = ON")
                    conexao.exec_driver_sql("BEGIN IMMEDIATE")
                yield conexao
        except SQLAlchemyError as erro:
            raise FalhaPersistencia from erro

    @staticmethod
    def _ultima(conexao: Connection, captura_id: UUID):
        return conexao.execute(
            tentativas.select()
            .where(tentativas.c.captura_id == captura_id)
            .order_by(tentativas.c.numero.desc())
            .limit(1)
        ).one_or_none()

    @staticmethod
    def _bloquear_captura(conexao: Connection, captura_id: UUID) -> bool:
        return (
            conexao.execute(
                sa.select(capturas.c.id)
                .where(
                    capturas.c.id == captura_id, capturas.c.disponivel_em.is_not(None)
                )
                .with_for_update(of=capturas)
            ).scalar_one_or_none()
            is not None
        )

    def reprocessar(self, captura_id: UUID) -> Tentativa | None:
        with self._transacao() as conexao:
            if not self._bloquear_captura(conexao, captura_id):
                return None
            ultima = self._ultima(conexao, captura_id)
            if ultima is not None and ultima.estado in ("pendente", "em_execucao"):
                return Tentativa(captura_id, ultima.numero)
            numero = 1 if ultima is None else ultima.numero + 1
            conexao.execute(
                tentativas.insert().values(
                    captura_id=captura_id,
                    numero=numero,
                    estado="pendente",
                    solicitada_em=sa.func.current_timestamp(),
                )
            )
            return Tentativa(captura_id, numero)

    def reivindicar(self, origem: Origem, prazo_segundos: int) -> Tentativa | None:
        relogio = self._relogio()
        historico = tentativas.alias()
        ultima = (
            sa.select(sa.func.max(historico.c.numero))
            .where(historico.c.captura_id == capturas.c.id)
            .correlate(capturas)
            .scalar_subquery()
        )
        candidato = (
            sa.select(capturas.c.id)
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
                    tentativas.c.numero.is_(None),
                    tentativas.c.estado == "pendente",
                    sa.and_(
                        tentativas.c.estado == "em_execucao",
                        tentativas.c.expira_em <= relogio,
                    ),
                ),
            )
            .order_by(capturas.c.disponivel_em, capturas.c.id)
            .limit(1)
            .with_for_update(of=capturas, skip_locked=True)
        )
        with self._transacao() as conexao:
            captura_id = conexao.execute(candidato).scalar_one_or_none()
            if captura_id is None:
                return None

            # Releia o histórico após o bloqueio da captura.
            anterior = self._ultima(conexao, captura_id)
            agora = utc(conexao.execute(sa.select(relogio)).scalar_one())
            execucao = {
                "estado": "em_execucao",
                "origem": origem,
                "iniciada_em": agora,
                "expira_em": agora + timedelta(seconds=prazo_segundos),
            }
            if anterior is None:
                numero = 1
            elif anterior.estado == "pendente":
                conexao.execute(
                    tentativas.update()
                    .where(
                        tentativas.c.captura_id == captura_id,
                        tentativas.c.numero == anterior.numero,
                    )
                    .values(**execucao)
                )
                return Tentativa(captura_id, anterior.numero)
            elif anterior.estado == "em_execucao" and utc(anterior.expira_em) <= agora:
                conexao.execute(
                    tentativas.update()
                    .where(
                        tentativas.c.captura_id == captura_id,
                        tentativas.c.numero == anterior.numero,
                    )
                    .values(
                        estado="falha",
                        codigo_falha="execucao_interrompida",
                        finalizada_em=agora,
                        expira_em=None,
                    )
                )
                numero = anterior.numero + 1
            else:
                return None

            conexao.execute(
                tentativas.insert().values(
                    captura_id=captura_id,
                    numero=numero,
                    solicitada_em=agora,
                    **execucao,
                )
            )
            return Tentativa(captura_id, numero)

    def finalizar(
        self, tentativa: Tentativa, resultado: Classificacoes | CodigoFalha
    ) -> bool:
        with self._transacao() as conexao:
            if not self._bloquear_captura(conexao, tentativa.captura_id):
                return False
            ultima = self._ultima(conexao, tentativa.captura_id)
            agora = utc(conexao.execute(sa.select(self._relogio())).scalar_one())
            if (
                ultima is None
                or ultima.numero != tentativa.numero
                or ultima.estado != "em_execucao"
                or utc(ultima.expira_em) <= agora
            ):
                return False

            classificacoes = (
                resultado if isinstance(resultado, Classificacoes) else None
            )
            campos = {
                "estado": "concluida" if classificacoes else "falha",
                "buraco": classificacoes.buraco if classificacoes else None,
                "descarte_irregular": (
                    classificacoes.descarte_irregular if classificacoes else None
                ),
            }
            conexao.execute(
                tentativas.update()
                .where(
                    tentativas.c.captura_id == tentativa.captura_id,
                    tentativas.c.numero == tentativa.numero,
                )
                .values(
                    **campos,
                    finalizada_em=agora,
                    expira_em=None,
                    versao_modelo=classificacoes.versao_modelo
                    if classificacoes
                    else None,
                    codigo_falha=None
                    if isinstance(resultado, Classificacoes)
                    else resultado,
                )
            )

            publicacao = dict(
                **campos, origem=ultima.origem, tentativa_numero=tentativa.numero
            )
            atualizado = conexao.execute(
                resultados.update()
                .where(resultados.c.captura_id == tentativa.captura_id)
                .values(**publicacao)
            )
            if atualizado.rowcount == 0:
                conexao.execute(
                    resultados.insert().values(
                        captura_id=tentativa.captura_id,
                        **publicacao,
                    )
                )
            return True

    def _relogio(self):
        if self.engine.dialect.name == "postgresql":
            return sa.func.clock_timestamp(type_=sa.DateTime(timezone=True))
        return sa.func.current_timestamp()
