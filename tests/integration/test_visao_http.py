import asyncio

import httpx
import pytest

from backend.app.analise.domain.resultado import Classificacoes, FalhaAnalise
from backend.app.analise.infrastructure.visao import VisaoHTTP
from backend.app.coleta.application.capturas import Foto

FOTO = Foto(b"jpeg-sintetico", "image/jpeg", "jpg")


def test_adaptador_envia_apenas_imagem_e_le_classificacoes():
    def modelo(requisicao: httpx.Request) -> httpx.Response:
        assert requisicao.method == "POST"
        assert requisicao.headers["authorization"] == "Bearer chave-de-teste"
        assert b'name="imagem"; filename="captura.jpg"' in requisicao.content
        assert b"Content-Type: image/jpeg" in requisicao.content
        assert FOTO.conteudo in requisicao.content
        return httpx.Response(
            200,
            json={
                "buraco": "inconclusivo",
                "descarte_irregular": "presente",
                "versao_modelo": "modelo-teste-1",
            },
        )

    visao = VisaoHTTP(
        "https://visao.example/analisar",
        "chave-de-teste",
        1,
        transporte=httpx.MockTransport(modelo),
    )
    assert visao.analisar(FOTO) == Classificacoes(
        "inconclusivo", "presente", "modelo-teste-1"
    )


@pytest.mark.parametrize(
    ("http", "dados", "codigo"),
    [
        (429, {}, "indisponivel"),
        (503, {}, "indisponivel"),
        (200, {"buraco": "presente", "versao_modelo": "v1"}, "resposta_invalida"),
        (
            200,
            {
                "buraco": "presente",
                "descarte_irregular": "talvez",
                "versao_modelo": "v1",
            },
            "resposta_invalida",
        ),
        (200, {"texto": "x" * 16385}, "resposta_invalida"),
    ],
)
def test_adaptador_classifica_falha_tecnica(http, dados, codigo):
    visao = VisaoHTTP(
        "https://visao.example/analisar",
        None,
        1,
        transporte=httpx.MockTransport(lambda _: httpx.Response(http, json=dados)),
    )
    with pytest.raises(FalhaAnalise, match=f"^{codigo}$"):
        visao.analisar(FOTO)


def test_adaptador_limita_tempo_total():
    async def lento(_: httpx.Request) -> httpx.Response:
        await asyncio.sleep(2)
        return httpx.Response(200)

    visao = VisaoHTTP(
        "https://visao.example/analisar", None, 1, transporte=httpx.MockTransport(lento)
    )
    with pytest.raises(FalhaAnalise, match="^timeout$"):
        visao.analisar(FOTO)
