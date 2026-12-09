"""Solicitações de acesso antes da emissão do convite."""

import sqlalchemy as sa
from alembic import op

revision = "0003_solicitacoes_acesso"
down_revision = "0002_analise_tentativas"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "solicitacoes_acesso",
        sa.Column("email", sa.String(254), primary_key=True),
        sa.Column("nome", sa.String(120), nullable=False),
        sa.Column(
            "solicitada_em",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE solicitacoes_acesso ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("solicitacoes_acesso")
