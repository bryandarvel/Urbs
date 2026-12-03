import os

from alembic import context
from dotenv import load_dotenv
from sqlalchemy import create_engine

from backend.app.analise.infrastructure.tabelas import tentativas
from backend.app.config import database_url

load_dotenv()
metadata = tentativas.metadata
url = database_url(os.environ.get("DATABASE_URL") or "postgresql+psycopg://")

if context.is_offline_mode():
    context.configure(url=url, target_metadata=metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    if not os.environ.get("DATABASE_URL"):
        raise RuntimeError("Configure DATABASE_URL para aplicar as migrações.")
    engine = create_engine(url)
    try:
        with engine.connect() as connection:
            context.configure(connection=connection, target_metadata=metadata)
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()
