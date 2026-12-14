from typing import Annotated, Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, HttpUrl, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from backend.app.analise.infrastructure.visao import Cenario


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", env_ignore_empty=True
    )

    database_url: Annotated[SecretStr, Field(min_length=1)]
    supabase_url: HttpUrl
    supabase_publishable_key: Annotated[SecretStr, Field(min_length=1)]
    supabase_secret_key: Annotated[SecretStr, Field(min_length=1)]
    supabase_storage_bucket: str = Field(
        default="capturas", pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]*$"
    )
    frontend_origin: str | None = None
    api_documentacao: bool = True
    analise_modo: Literal["desativada", "simulada", "modelo", "yolo", "onnx"] = "desativada"
    analise_cenario_simulado: Cenario = "ambas"
    visao_modelo_caminho: str | None = None
    visao_url: HttpUrl | None = None
    visao_token: SecretStr | None = None
    visao_timeout_segundos: int = Field(default=30, ge=1, le=60)

    @model_validator(mode="after")
    def configurar_visao(self) -> Self:
        url = self.visao_url
        if self.analise_modo == "modelo" and url is None:
            raise ValueError("Configure VISAO_URL para usar o modelo.")
        if url is not None and (
            url.username
            or url.password
            or url.query
            or url.fragment
            or (
                url.scheme != "https"
                and url.host not in {"localhost", "127.0.0.1", "[::1]"}
            )
        ):
            raise ValueError(
                "Use uma URL HTTPS para visão remota, sem credenciais na URL."
            )
        return self

    @field_validator("supabase_url")
    @classmethod
    def secure_supabase_url(cls, value: HttpUrl) -> HttpUrl:
        if value.scheme != "https" and value.host not in {
            "localhost",
            "127.0.0.1",
            "[::1]",
        }:
            raise ValueError("Use HTTPS para Supabase remoto.")
        if (
            value.username
            or value.password
            or value.path not in (None, "", "/")
            or value.query
            or value.fragment
        ):
            raise ValueError("Informe apenas a origem do Supabase.")
        return value

    @field_validator("frontend_origin")
    @classmethod
    def validate_frontend_origin(cls, value: str | None) -> str | None:
        if value is None:
            return None
        url = urlsplit(value)
        if (
            not url.hostname
            or url.path
            or url.query
            or url.fragment
            or url.username
            or url.password
            or url.scheme not in {"http", "https"}
            or (
                url.scheme == "http"
                and url.hostname not in {"localhost", "127.0.0.1", "::1"}
            )
        ):
            raise ValueError("Informe uma origem HTTPS, ou HTTP para o frontend local.")
        return value


def database_url(value: str) -> str:
    if value.startswith("postgres://"):
        return value.replace("postgres://", "postgresql+psycopg://", 1)
    if value.startswith("postgresql://"):
        return value.replace("postgresql://", "postgresql+psycopg://", 1)
    return value
