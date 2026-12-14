from io import BytesIO
from pathlib import Path

import numpy as np
from onnxruntime import InferenceSession, SessionOptions
from PIL import Image, UnidentifiedImageError

from backend.app.analise.domain.resultado import (
    Classificacao,
    Classificacoes,
    FalhaAnalise,
    Origem,
)
from backend.app.coleta.application.capturas import Foto

_TAMANHO = 640
_PASSO = 32
_MODELO = Path(__file__).resolve().parents[3] / "modelos" / "orbis.onnx"


class VisaoONNX:
    origem: Origem = "modelo"

    def __init__(self, caminho_modelo: str | Path = _MODELO) -> None:
        opcoes = SessionOptions()
        opcoes.intra_op_num_threads = 1
        opcoes.inter_op_num_threads = 1
        self.sessao = InferenceSession(
            str(caminho_modelo), sess_options=opcoes, providers=["CPUExecutionProvider"]
        )
        entradas = self.sessao.get_inputs()
        saidas = self.sessao.get_outputs()
        if (
            len(entradas) != 1
            or len(entradas[0].shape) != 4
            or entradas[0].shape[1] != 3
            or any(isinstance(dim, int) for dim in entradas[0].shape[2:])
            or entradas[0].type != "tensor(float)"
            or len(saidas) != 1
            or len(saidas[0].shape) != 3
            or (isinstance(saidas[0].shape[1], int) and saidas[0].shape[1] != 6)
            or saidas[0].type != "tensor(float)"
        ):
            raise ValueError("O arquivo ONNX não tem o formato esperado do Orbis.")
        self.entrada = entradas[0].name

    def analisar(self, foto: Foto) -> Classificacoes:
        try:
            with Image.open(BytesIO(foto.conteudo)) as imagem:
                escala = min(_TAMANHO / imagem.width, _TAMANHO / imagem.height)
                dimensoes = (
                    max(1, round(imagem.width * escala)),
                    max(1, round(imagem.height * escala)),
                )
                ajustada = imagem.convert("RGB").resize(dimensoes, Image.Resampling.BILINEAR)
        except (UnidentifiedImageError, OSError) as erro:
            raise FalhaAnalise("resposta_invalida") from erro

        sobra_x = -ajustada.width % _PASSO
        sobra_y = -ajustada.height % _PASSO
        quadro = Image.new(
            "RGB", (ajustada.width + sobra_x, ajustada.height + sobra_y), (114, 114, 114)
        )
        quadro.paste(ajustada, (sobra_x // 2, sobra_y // 2))
        tensor = np.asarray(quadro, dtype=np.float32).transpose(2, 0, 1)[None]
        tensor = np.ascontiguousarray(tensor / np.float32(255))

        predicoes = self.sessao.run(None, {self.entrada: tensor})[0]
        if (
            not isinstance(predicoes, np.ndarray)
            or predicoes.ndim != 3
            or predicoes.shape[:2] != (1, 6)
            or predicoes.shape[2] == 0
            or not np.isfinite(predicoes).all()
        ):
            raise FalhaAnalise("resposta_invalida")
        # As quatro primeiras linhas trazem caixas. O dashboard usa só a maior
        # confiança por categoria, sem precisar das coordenadas ou da supressão de caixas.
        escores = predicoes[0, 4:6]
        classes = escores.argmax(axis=0)
        confiancas = np.where(classes == np.arange(2)[:, None], escores, 0).max(axis=1)
        return Classificacoes(
            self._classificar(float(confiancas[0])),
            self._classificar(float(confiancas[1])),
            "orbis-yolo-v1-onnx-retangular",
        )

    @staticmethod
    def _classificar(confianca: float) -> Classificacao:
        if confianca >= 0.50:
            return "presente"
        if confianca >= 0.20:
            return "inconclusivo"
        return "ausente"
