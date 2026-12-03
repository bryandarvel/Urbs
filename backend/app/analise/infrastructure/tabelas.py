import sqlalchemy as sa

from backend.app.coleta.infrastructure.postgres import metadata

tentativas = sa.Table(
    "analise_tentativas",
    metadata,
    sa.Column("captura_id", sa.Uuid(), sa.ForeignKey("capturas.id"), primary_key=True),
    sa.Column("numero", sa.Integer(), primary_key=True),
    sa.Column("estado", sa.String(16), nullable=False),
    sa.Column("solicitada_em", sa.DateTime(timezone=True), nullable=False),
    sa.Column("iniciada_em", sa.DateTime(timezone=True)),
    sa.Column("expira_em", sa.DateTime(timezone=True)),
    sa.Column("finalizada_em", sa.DateTime(timezone=True)),
    sa.Column("origem", sa.String(12)),
    sa.Column("versao_modelo", sa.String(100)),
    sa.Column("buraco", sa.String(12)),
    sa.Column("descarte_irregular", sa.String(12)),
    sa.Column("codigo_falha", sa.String(24)),
)

resultados = sa.Table(
    "resultados_atuais",
    metadata,
    sa.Column("captura_id", sa.Uuid(), sa.ForeignKey("capturas.id"), primary_key=True),
    sa.Column("estado", sa.String(12), nullable=False),
    sa.Column("buraco", sa.String(12)),
    sa.Column("descarte_irregular", sa.String(12)),
    sa.Column("origem", sa.String(12), nullable=False),
    sa.Column("tentativa_numero", sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(
        ["captura_id", "tentativa_numero"],
        ["analise_tentativas.captura_id", "analise_tentativas.numero"],
        name="fk_resultados_tentativa_da_captura",
    ),
)
