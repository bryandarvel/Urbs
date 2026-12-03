import argparse
from uuid import UUID

from sqlalchemy import create_engine

from backend.app.analise.infrastructure.postgres import AnalisesSQL
from backend.app.config import Settings, database_url


def main() -> None:
    parser = argparse.ArgumentParser(description="Operações de análise do Urbs.")
    comandos = parser.add_subparsers(dest="comando", required=True)
    reprocessar = comandos.add_parser(
        "reprocessar", help="Agendar nova análise da foto."
    )
    reprocessar.add_argument("captura_id", type=UUID)
    args = parser.parse_args()

    settings = Settings()  # pyright: ignore[reportCallIssue]
    engine = create_engine(database_url(settings.database_url.get_secret_value()))
    try:
        tentativa = AnalisesSQL(engine).reprocessar(args.captura_id)
        if tentativa is None:
            parser.exit(1, "Captura indisponível.\n")
        print(
            f"Captura {tentativa.captura_id} agendada na tentativa {tentativa.numero}."
        )
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
