"""Persistência de capturas e contrato do resultado vigente."""

import sqlalchemy as sa
from alembic import op

revision = "0001_capturas_resultados"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "capturas",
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
        sa.CheckConstraint("latitude BETWEEN -90 AND 90", name="ck_capturas_latitude"),
        sa.CheckConstraint(
            "longitude BETWEEN -180 AND 180", name="ck_capturas_longitude"
        ),
        sa.CheckConstraint("precisao_metros >= 0", name="ck_capturas_precisao"),
    )
    op.create_table(
        "resultados_atuais",
        sa.Column(
            "captura_id", sa.Uuid(), sa.ForeignKey("capturas.id"), primary_key=True
        ),
        sa.Column("estado", sa.String(12), nullable=False),
        sa.Column("buraco", sa.String(12)),
        sa.Column("descarte_irregular", sa.String(12)),
        sa.Column("origem", sa.String(12), nullable=False),
        sa.CheckConstraint(
            "estado IN ('pendente', 'falha', 'concluida')", name="ck_resultados_estado"
        ),
        sa.CheckConstraint(
            "origem IN ('modelo', 'simulada')", name="ck_resultados_origem"
        ),
        sa.CheckConstraint(
            "(estado = 'concluida' AND buraco IS NOT NULL AND descarte_irregular IS NOT NULL "
            "AND buraco IN ('presente', 'ausente', 'inconclusivo') "
            "AND descarte_irregular IN ('presente', 'ausente', 'inconclusivo')) "
            "OR (estado <> 'concluida' AND buraco IS NULL AND descarte_irregular IS NULL)",
            name="ck_resultados_categorias",
        ),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE capturas ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE resultados_atuais ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE alembic_version ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("resultados_atuais")
    op.drop_table("capturas")
