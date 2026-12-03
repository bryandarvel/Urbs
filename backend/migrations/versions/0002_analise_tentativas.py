"""Histórico de análise e vínculo do resultado à tentativa."""

import sqlalchemy as sa
from alembic import op

revision = "0002_analise_tentativas"
down_revision = "0001_capturas_resultados"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "analise_tentativas",
        sa.Column(
            "captura_id", sa.Uuid(), sa.ForeignKey("capturas.id"), primary_key=True
        ),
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
        sa.CheckConstraint("numero > 0", name="ck_tentativas_numero"),
        sa.CheckConstraint(
            "origem IN ('modelo', 'simulada')", name="ck_tentativas_origem"
        ),
        sa.CheckConstraint(
            "(estado = 'pendente' AND iniciada_em IS NULL AND expira_em IS NULL "
            "AND finalizada_em IS NULL AND codigo_falha IS NULL) OR "
            "(estado = 'em_execucao' AND iniciada_em IS NOT NULL AND expira_em IS NOT NULL "
            "AND finalizada_em IS NULL AND origem IS NOT NULL AND codigo_falha IS NULL) OR "
            "(estado IN ('concluida', 'falha') AND finalizada_em IS NOT NULL "
            "AND expira_em IS NULL AND origem IS NOT NULL "
            "AND ((estado = 'falha' AND codigo_falha IS NOT NULL) "
            "OR (estado = 'concluida' AND codigo_falha IS NULL)))",
            name="ck_tentativas_estado",
        ),
        sa.CheckConstraint(
            "(estado = 'concluida' AND buraco IS NOT NULL AND descarte_irregular IS NOT NULL "
            "AND buraco IN ('presente', 'ausente', 'inconclusivo') "
            "AND descarte_irregular IN ('presente', 'ausente', 'inconclusivo')) OR "
            "(estado <> 'concluida' AND buraco IS NULL AND descarte_irregular IS NULL)",
            name="ck_tentativas_categorias",
        ),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE analise_tentativas ENABLE ROW LEVEL SECURITY")
    op.create_index(
        "ix_capturas_disponiveis",
        "capturas",
        ["disponivel_em", "id"],
        postgresql_where=sa.text("disponivel_em IS NOT NULL"),
        sqlite_where=sa.text("disponivel_em IS NOT NULL"),
    )

    op.add_column("resultados_atuais", sa.Column("tentativa_numero", sa.Integer()))
    op.execute(
        """
        INSERT INTO analise_tentativas (
            captura_id, numero, estado, solicitada_em, finalizada_em, origem,
            buraco, descarte_irregular, codigo_falha
        )
        SELECT r.captura_id, 1, r.estado, COALESCE(c.disponivel_em, c.recebida_em),
            CASE WHEN r.estado <> 'pendente'
                THEN COALESCE(c.disponivel_em, c.recebida_em) END,
            r.origem, r.buraco, r.descarte_irregular,
            CASE WHEN r.estado = 'falha' THEN 'legado' END
        FROM resultados_atuais r JOIN capturas c ON c.id = r.captura_id
        """
    )
    op.execute("UPDATE resultados_atuais SET tentativa_numero = 1")
    with op.batch_alter_table("resultados_atuais") as batch:
        batch.alter_column(
            "tentativa_numero", existing_type=sa.Integer(), nullable=False
        )
        batch.create_foreign_key(
            "fk_resultados_tentativa_da_captura",
            "analise_tentativas",
            ["captura_id", "tentativa_numero"],
            ["captura_id", "numero"],
        )


def downgrade() -> None:
    with op.batch_alter_table("resultados_atuais") as batch:
        batch.drop_constraint("fk_resultados_tentativa_da_captura", type_="foreignkey")
        batch.drop_column("tentativa_numero")
    op.drop_index("ix_capturas_disponiveis", table_name="capturas")
    op.drop_table("analise_tentativas")
