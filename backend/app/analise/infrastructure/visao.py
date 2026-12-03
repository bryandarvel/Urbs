import asyncio
from typing import Annotated, Literal

import httpx
from pydantic import BaseModel, ConfigDict, StringConstraints

from backend.app.analise.domain.resultado import (
    Classificacao,
    Classificacoes,
    FalhaAnalise,
    Origem,
)
from backend.app.coleta.application.capturas import Foto

Cenario = Literal["ambas", "buraco", "descarte", "sem_achados", "inconclusivo", "falha"]


class VisaoSimulada:
    origem: Origem = "simulada"

    def __init__(self, cenario: Cenario):
        self.cenario = cenario

    def analisar(self, foto: Foto) -> Classificacoes:
        if self.cenario == "falha":
            raise FalhaAnalise("indisponivel")
        classificacoes: dict[str, tuple[Classificacao, Classificacao]] = {
            "ambas": ("presente", "presente"),
            "buraco": ("presente", "ausente"),
            "descarte": ("ausente", "presente"),
            "sem_achados": ("ausente", "ausente"),
            "inconclusivo": ("inconclusivo", "ausente"),
        }
        buraco, descarte = classificacoes[self.cenario]
        return Classificacoes(buraco, descarte, "simulador-1")


class RespostaVisao(BaseModel):
    model_config = ConfigDict(extra="forbid")

    buraco: Classificacao
    descarte_irregular: Classificacao
    versao_modelo: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ]


class VisaoHTTP:
    origem: Origem = "modelo"

    def __init__(
        self,
        url: str,
        token: str | None,
        timeout_segundos: int,
        *,
        transporte: httpx.AsyncBaseTransport | None = None,
    ):
        self.url = url
        self.token = token
        self.timeout_segundos = timeout_segundos
        self.transporte = transporte

    def analisar(self, foto: Foto) -> Classificacoes:
        try:
            resposta = asyncio.run(self._solicitar(foto))
        except (TimeoutError, httpx.TimeoutException) as erro:
            raise FalhaAnalise("timeout") from erro
        except (httpx.RequestError, httpx.HTTPStatusError) as erro:
            raise FalhaAnalise("indisponivel") from erro
        try:
            dados = RespostaVisao.model_validate_json(resposta)
        except ValueError as erro:
            raise FalhaAnalise("resposta_invalida") from erro
        return Classificacoes(
            dados.buraco, dados.descarte_irregular, dados.versao_modelo
        )

    async def _solicitar(self, foto: Foto) -> bytes:
        headers = {"Accept": "application/json"}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        async with (
            asyncio.timeout(self.timeout_segundos),
            httpx.AsyncClient(
                timeout=self.timeout_segundos,
                transport=self.transporte,
            ) as cliente,
            cliente.stream(
                "POST",
                self.url,
                headers=headers,
                files={
                    "imagem": (f"captura.{foto.extensao}", foto.conteudo, foto.tipo)
                },
            ) as resposta,
        ):
            resposta.raise_for_status()
            corpo = bytearray()
            async for parte in resposta.aiter_bytes():
                if len(corpo) + len(parte) > 16_384:
                    raise FalhaAnalise("resposta_invalida")
                corpo.extend(parte)
            return bytes(corpo)
