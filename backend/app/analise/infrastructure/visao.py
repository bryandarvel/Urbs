import asyncio
import io
from pathlib import Path
from typing import Annotated, Literal

import httpx
from PIL import Image, UnidentifiedImageError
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


class VisaoYOLO:
    origem: Origem = "modelo"

    def __init__(
        self,
        caminho_modelo: str | Path = "backend/modelos/orbis.pt",
        versao_modelo: str = "orbis-yolo-v1",
        limiar_presente: float = 0.50,
        limiar_inconclusivo: float = 0.20,
    ) -> None:
        try:
            from ultralytics import YOLO  # pyright: ignore[reportMissingImports]
        except ModuleNotFoundError as erro:
            if erro.name != "ultralytics":
                raise
            raise RuntimeError(
                "ANALISE_MODO=yolo exige Ultralytics no ambiente de execução."
            ) from erro

        caminho = Path(caminho_modelo)
        if not caminho.is_absolute() and not caminho.exists():
            caminho_backend = Path(__file__).resolve().parents[3] / "modelos" / caminho.name
            if caminho_backend.exists():
                caminho = caminho_backend

        self.modelo = YOLO(str(caminho))
        self.versao_modelo = versao_modelo
        self.limiar_presente = limiar_presente
        self.limiar_inconclusivo = limiar_inconclusivo

    def analisar(self, foto: Foto) -> Classificacoes:
        try:
            imagem = Image.open(io.BytesIO(foto.conteudo)).convert("RGB")
        except (UnidentifiedImageError, OSError) as erro:
            raise FalhaAnalise("resposta_invalida") from erro

        resultados = self.modelo.predict(
            imagem,
            conf=self.limiar_inconclusivo,
            imgsz=1024,
            augment=True,
            verbose=False,
        )

        maior_conf_buraco = 0.0
        maior_conf_descarte = 0.0

        for resultado in resultados:
            if resultado.boxes is None:
                continue
            for caixa in resultado.boxes:
                classe_id = int(caixa.cls[0])
                confianca = float(caixa.conf[0])
                if classe_id == 0 and confianca > maior_conf_buraco:
                    maior_conf_buraco = confianca
                elif classe_id == 1 and confianca > maior_conf_descarte:
                    maior_conf_descarte = confianca

        return Classificacoes(
            self._classificar(maior_conf_buraco),
            self._classificar(maior_conf_descarte),
            self.versao_modelo,
        )

    def _classificar(self, confianca: float) -> Classificacao:
        if confianca >= self.limiar_presente:
            return "presente"
        if confianca >= self.limiar_inconclusivo:
            return "inconclusivo"
        return "ausente"
