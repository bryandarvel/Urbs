import sqlalchemy as sa
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError

from backend.app.acesso.application.solicitacoes import (
    FalhaAoRegistrarAcesso,
    SolicitacaoAcesso,
)


class SolicitacoesAcessoSQL:
    def __init__(self, engine: Engine):
        self.engine = engine

    def registrar(self, solicitacao: SolicitacaoAcesso) -> None:
        try:
            with self.engine.begin() as conexao:
                conexao.execute(
                    sa.text(
                        "INSERT INTO solicitacoes_acesso (email, nome) "
                        "VALUES (:email, :nome) ON CONFLICT (email) DO NOTHING"
                    ),
                    {"email": solicitacao.email, "nome": solicitacao.nome},
                )
        except SQLAlchemyError as erro:
            raise FalhaAoRegistrarAcesso from erro
