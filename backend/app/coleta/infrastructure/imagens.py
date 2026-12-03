import warnings
from io import BytesIO

import httpx
from PIL import Image, UnidentifiedImageError

from backend.app.coleta.application.capturas import FalhaArmazenamento, Foto

FORMATOS = {
    "JPEG": ("image/jpeg", "jpg"),
    "PNG": ("image/png", "png"),
    "WEBP": ("image/webp", "webp"),
}
MAX_FOTO_BYTES = 8 * 1024 * 1024
MAX_PIXELS = 24_000_000


def validar_foto(conteudo: bytes) -> Foto:
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(conteudo), formats=list(FORMATOS)) as imagem:
                formato = imagem.format
                if (
                    formato not in FORMATOS
                    or imagem.width * imagem.height > MAX_PIXELS
                    or getattr(imagem, "is_animated", False)
                ):
                    raise ValueError(
                        "Use uma foto estática JPEG, PNG ou WebP de até 24 megapixels."
                    )
                imagem.load()
    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
        OSError,
        SyntaxError,
        OverflowError,
    ) as erro:
        raise ValueError("Imagem inválida. Use JPEG, PNG ou WebP.") from erro
    tipo, extensao = FORMATOS[formato]
    return Foto(conteudo, tipo, extensao)


class SupabaseStorage:
    def __init__(self, cliente: httpx.Client, chave: str, bucket: str):
        self.cliente = cliente
        self.bucket = bucket
        self.headers = {"apikey": chave}
        if not chave.startswith("sb_secret_"):
            self.headers["Authorization"] = f"Bearer {chave}"

    def gravar(self, chave: str, conteudo: bytes, tipo: str) -> None:
        self._requisitar(
            "POST",
            f"/storage/v1/object/{self.bucket}/{chave}",
            conteudo=conteudo,
            headers={"Content-Type": tipo, "x-upsert": "false"},
        )

    def ler(self, chave: str) -> bytes:
        return self._requisitar(
            "GET", f"/storage/v1/object/authenticated/{self.bucket}/{chave}"
        ).content

    def _requisitar(
        self,
        metodo: str,
        caminho: str,
        *,
        conteudo: bytes | None = None,
        headers: dict[str, str] | None = None,
    ) -> httpx.Response:
        try:
            resposta = self.cliente.request(
                metodo,
                caminho,
                headers={**self.headers, **(headers or {})},
                content=conteudo,
            )
            return resposta.raise_for_status()
        except httpx.HTTPError as erro:
            raise FalhaArmazenamento from erro
