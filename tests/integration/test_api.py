import os
import sys
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from io import BytesIO
from pathlib import Path
from threading import Barrier, Lock
from time import monotonic, sleep
from uuid import UUID, uuid4

import httpx
import pytest
import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from PIL import Image
from pydantic import HttpUrl, SecretStr

from backend.app.analise.__main__ import main as executar_comando_analise
from backend.app.analise.application.executor import ExecutorAnalise
from backend.app.analise.domain.resultado import Classificacoes
from backend.app.analise.infrastructure.postgres import AnalisesSQL
from backend.app.analise.infrastructure.tabelas import resultados, tentativas
from backend.app.analise.infrastructure.visao import VisaoSimulada
from backend.app.coleta.infrastructure.imagens import MAX_FOTO_BYTES
from backend.app.coleta.infrastructure.postgres import capturas
from backend.app.config import Settings
from backend.app.main import criar_app

COLETOR = {"Authorization": "Bearer coletor"}
CONSULTA = {"Authorization": "Bearer consulta"}
OUTRO = {"Authorization": "Bearer outro"}
METADADOS = {
    "latitude": "-23.55",
    "longitude": "-46.63",
    "precisao_metros": "7.5",
    "capturada_em": "2026-12-03T10:00:00-03:00",
}


def test_limita_corpo_e_frequencia_de_solicitacoes(ambiente, monkeypatch):
    cliente, _, _, _ = ambiente
    agora = 100.0
    monkeypatch.setattr("backend.app.acesso.api.rotas.monotonic", lambda: agora)
    caminho = "/solicitacoes-acesso"
    dados = {"email": "teste@example.com", "nome": "Pessoa de teste"}
    assert cliente.post(caminho, json={**dados, "nome": "x" * 4200}).status_code == 413
    for _ in range(10):
        assert cliente.post(caminho, json=dados).status_code == 202
    bloqueada = cliente.post(caminho, json=dados)
    assert bloqueada.status_code == 429
    assert bloqueada.headers["retry-after"] == "60"
    agora += 60
    assert cliente.post(caminho, json=dados).status_code == 202


def test_onnx_processa_foto_sem_achados(ambiente, jpeg):
    _, _, supabase, settings = ambiente
    app = criar_app(
        settings.model_copy(update={"analise_modo": "onnx"}),
        transporte=httpx.MockTransport(supabase),
    )
    with TestClient(app) as cliente:
        resposta = enviar(cliente, jpeg)
        assert resposta.status_code == 201
        captura_id = resposta.json()["captura_id"]
        detalhe = aguardar_situacao(cliente, captura_id, "sem_achados")
        assert detalhe["origem"] == "modelo"
        assert cliente.get("/dashboard/mapa", headers=CONSULTA).json() == []


def test_solicitacao_nao_provisiona_perfil_e_deduplica_email(ambiente):
    cliente, engine, _, _ = ambiente
    dados = {"email": " PESSOA@example.com ", "nome": " Pessoa de Teste "}
    assert cliente.post("/solicitacoes-acesso", json=dados).status_code == 202
    repetida = {"email": "pessoa@example.com", "nome": "Outro nome"}
    resposta = cliente.post("/solicitacoes-acesso", json=repetida)
    assert resposta.status_code == 202
    assert resposta.content == b""
    assert (
        cliente.post(
            "/solicitacoes-acesso", json={**dados, "urbs_perfil": "consulta"}
        ).status_code
        == 422
    )
    assert (
        cliente.post(
            "/solicitacoes-acesso", json={**dados, "email": "email-invalido"}
        ).status_code
        == 422
    )
    assert (
        cliente.get(
            "/sessao", headers={"Authorization": "Bearer sem-perfil"}
        ).status_code
        == 403
    )
    with engine.connect() as conexao:
        assert conexao.execute(
            sa.text("SELECT email, nome FROM solicitacoes_acesso")
        ).all() == [("pessoa@example.com", "Pessoa de Teste")]


@dataclass
class SupabaseSimulado:
    objetos: dict[str, bytes] = field(default_factory=dict)
    falhar_upload: bool = False
    perder_resposta_upload: bool = False
    trava: Lock = field(default_factory=Lock)

    def __call__(self, request: httpx.Request) -> httpx.Response:
        caminho = request.url.path
        if caminho == "/auth/v1/user":
            assert request.headers["apikey"] == "publica-teste"
            tokens = {
                "coletor": (1, "coletor"),
                "consulta": (2, "consulta"),
                "outro": (3, "coletor"),
                "sem-perfil": (4, None),
            }
            token = request.headers["authorization"].removeprefix("Bearer ")
            if token not in tokens:
                return httpx.Response(401)
            numero, perfil = tokens[token]
            return httpx.Response(
                200,
                json={
                    "id": str(UUID(int=numero)),
                    "app_metadata": {"urbs_perfil": perfil},
                    "user_metadata": {"urbs_perfil": "consulta"},
                },
            )
        assert request.headers["apikey"] == "sb_secret_teste"
        chave = caminho.split("/")[-1]
        if request.method == "POST" and caminho.startswith(
            "/storage/v1/object/capturas/"
        ):
            tipos = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}
            assert request.headers["content-type"] == tipos[Path(chave).suffix]
            assert request.headers["x-upsert"] == "false"
            if self.falhar_upload:
                return httpx.Response(500)
            with self.trava:
                if chave in self.objetos:
                    return httpx.Response(409)
                self.objetos[chave] = request.content
                if self.perder_resposta_upload:
                    self.perder_resposta_upload = False
                    raise httpx.ReadTimeout("Resposta perdida", request=request)
            return httpx.Response(200, json={"Key": f"capturas/{chave}"})
        assert request.method == "GET" and caminho.startswith(
            "/storage/v1/object/authenticated/capturas/"
        )
        return (
            httpx.Response(200, content=self.objetos[chave])
            if chave in self.objetos
            else httpx.Response(404)
        )


@pytest.fixture
def banco_teste(tmp_path: Path):
    postgres_url = os.environ.get("URBS_TEST_POSTGRES_URL")
    if not postgres_url:
        yield f"sqlite:///{(tmp_path / 'urbs.sqlite3').as_posix()}"
        return

    admin = sa.create_engine(postgres_url)
    esquema = f"urbs_test_{uuid4().hex}"
    try:
        with admin.begin() as conexao:
            conexao.execute(sa.schema.CreateSchema(esquema))
        url = sa.engine.make_url(postgres_url)
        opcoes = f"{url.query.get('options', '')} -csearch_path={esquema}".strip()
        yield url.update_query_dict({"options": opcoes}).render_as_string(
            hide_password=False
        )
    finally:
        with admin.begin() as conexao:
            conexao.execute(sa.schema.DropSchema(esquema, cascade=True, if_exists=True))
        admin.dispose()


@pytest.fixture
def ambiente(banco_teste: str, monkeypatch: pytest.MonkeyPatch):
    url = banco_teste
    monkeypatch.setenv("DATABASE_URL", url)
    command.upgrade(Config("alembic.ini"), "head")
    engine = sa.create_engine(url)
    settings = Settings(
        database_url=SecretStr(url),
        supabase_url=HttpUrl("https://supabase.example"),
        supabase_publishable_key=SecretStr("publica-teste"),
        supabase_secret_key=SecretStr("sb_secret_teste"),
        frontend_origin="https://urbs.example",
        analise_modo="desativada",
    )
    supabase = SupabaseSimulado()
    transporte = httpx.MockTransport(supabase)
    app = criar_app(settings, transporte=transporte)
    try:
        with TestClient(app) as cliente:
            yield cliente, engine, supabase, settings
    finally:
        engine.dispose()


@pytest.fixture
def jpeg() -> bytes:
    arquivo = BytesIO()
    Image.new("RGB", (32, 24), "#86949a").save(arquivo, format="JPEG")
    return arquivo.getvalue()


def enviar(
    cliente: TestClient,
    imagem: bytes,
    dados: dict[str, str] | None = None,
    headers: dict[str, str] | None = COLETOR,
) -> httpx.Response:
    return cliente.post(
        "/capturas",
        data=METADADOS if dados is None else dados,
        headers=headers,
        files={"imagem": ("foto.jpg", imagem, "image/jpeg")},
    )


def test_upload_leitura_interna_e_persistencia(ambiente, jpeg):
    cliente, _, supabase, settings = ambiente
    assert cliente.get("/health").json() == {"status": "ok"}
    assert cliente.get("/openapi.json").status_code == 200
    resposta = enviar(cliente, jpeg)
    assert resposta.status_code == 201, resposta.text
    assert resposta.headers["cache-control"] == "private, no-store"
    dados = resposta.json()
    assert dados == {"captura_id": dados["captura_id"], "estado_captura": "salva"}
    captura_id = UUID(dados["captura_id"])
    arquivo = cliente.app.state.capturas.ler_imagem(captura_id)
    assert arquivo.conteudo == jpeg
    with TestClient(
        criar_app(settings, transporte=httpx.MockTransport(supabase))
    ) as nova_sessao:
        caminho = f"/capturas/{captura_id}"
        resposta_detalhe = nova_sessao.get(caminho, headers=COLETOR)
        assert resposta_detalhe.status_code == 200
        assert resposta_detalhe.headers["cache-control"] == "private, no-store"
        detalhe = resposta_detalhe.json()
        assert detalhe["capturada_em"] == "2026-12-03T13:00:00Z"
        assert detalhe["recebida_em"].endswith("Z")
        assert detalhe["latitude"] == -23.55 and detalhe["longitude"] == -46.63
        assert detalhe["precisao_metros"] == 7.5
        assert detalhe["estado_analise"] == "pendente"
        entregue = nova_sessao.get(f"{caminho}/imagem", headers=CONSULTA)
        assert entregue.status_code == 200
        assert entregue.content == jpeg
        assert entregue.headers["content-type"] == "image/jpeg"
        assert entregue.headers["cache-control"] == "private, no-store"


def test_respostas_privadas_de_sessao_e_consulta_nao_sao_armazenadas_em_cache(ambiente):
    cliente, _, _, _ = ambiente
    for rota in (
        "/sessao",
        "/dashboard/mapa",
        "/dashboard/indicadores",
        "/dashboard/processamento",
    ):
        resposta = cliente.get(rota, headers=CONSULTA)
        assert resposta.status_code == 200
        assert resposta.headers["cache-control"] == "private, no-store"


def test_reenvio_mesma_chave_recupera_confirmacao_sem_duplicar(ambiente, jpeg):
    cliente, engine, supabase, _ = ambiente
    dados = {**METADADOS, "chave_envio": str(uuid4())}
    supabase.perder_resposta_upload = True
    with ThreadPoolExecutor(max_workers=2) as executor:
        respostas = list(executor.map(lambda _: enviar(cliente, jpeg, dados), range(2)))
    assert [resposta.status_code for resposta in respostas] == [201, 201]
    assert respostas[0].json() == respostas[1].json()
    assert enviar(cliente, jpeg, dados).json() == respostas[0].json()
    assert enviar(cliente, jpeg, {**dados, "latitude": "10"}).status_code == 409
    assert enviar(cliente, jpeg + b"extra", dados).status_code == 409
    outra_conta = enviar(cliente, jpeg, dados, OUTRO)
    assert outra_conta.status_code == 201
    assert outra_conta.json()["captura_id"] != respostas[0].json()["captura_id"]
    with engine.connect() as conexao:
        assert conexao.scalar(sa.select(sa.func.count()).select_from(capturas)) == 2
    assert len(supabase.objetos) == 2


def test_reenvio_retoma_reserva_apos_falha_sem_objeto(ambiente, jpeg):
    cliente, engine, supabase, _ = ambiente
    dados = {**METADADOS, "chave_envio": str(uuid4())}
    supabase.falhar_upload = True
    assert enviar(cliente, jpeg, dados).status_code == 503
    assert not supabase.objetos
    with engine.connect() as conexao:
        reserva = conexao.execute(
            sa.select(capturas.c.id, capturas.c.disponivel_em)
        ).one()
    assert reserva.disponivel_em is None
    supabase.falhar_upload = False
    resposta = enviar(cliente, jpeg, dados)
    assert resposta.status_code == 201
    assert resposta.json()["captura_id"] == str(reserva.id)


@pytest.mark.parametrize(
    ("campo", "valor"),
    [
        ("latitude", "91"),
        ("longitude", "-181"),
        ("precisao_metros", "-1"),
        ("precisao_metros", "nan"),
        ("capturada_em", "2026-12-03T10:00:00"),
        ("capturada_em", "1234567890"),
    ],
)
def test_metadados_invalidos(ambiente, jpeg, campo, valor):
    cliente, _, supabase, _ = ambiente
    assert enviar(cliente, jpeg, {**METADADOS, campo: valor}).status_code == 422
    assert not supabase.objetos


@pytest.mark.parametrize(
    ("formato", "tipo"),
    [("JPEG", "image/jpeg"), ("PNG", "image/png"), ("WEBP", "image/webp")],
)
def test_formatos_permitidos_preservam_conteudo_e_tipo(ambiente, formato, tipo):
    cliente, _, _, _ = ambiente
    arquivo = BytesIO()
    Image.new("RGB", (32, 24), "#86949a").save(arquivo, format=formato)
    resposta = enviar(cliente, arquivo.getvalue())
    assert resposta.status_code == 201
    captura_id = resposta.json()["captura_id"]
    leitura = cliente.get(f"/capturas/{captura_id}/imagem", headers=CONSULTA)
    assert leitura.status_code == 200
    assert leitura.headers["content-type"] == tipo
    assert leitura.content == arquivo.getvalue()


def test_conteudo_e_limite_da_foto(ambiente, jpeg):
    cliente, _, supabase, _ = ambiente
    assert enviar(cliente, b"arquivo invalido").status_code == 422
    assert enviar(cliente, jpeg.ljust(MAX_FOTO_BYTES + 1, b"0")).status_code == 413
    png = BytesIO()
    Image.new("1", (6001, 4000)).save(png, format="PNG")
    assert enviar(cliente, png.getvalue()).status_code == 422
    assert not supabase.objetos


def test_perfis_e_isolamento_da_imagem(ambiente, jpeg):
    cliente, _, _, _ = ambiente
    assert enviar(cliente, jpeg, headers=None).status_code == 401
    assert enviar(cliente, jpeg, headers=CONSULTA).status_code == 403
    assert (
        cliente.get("/sessao", headers={"Authorization": "Bearer expirado"}).status_code
        == 401
    )
    assert (
        cliente.get(
            "/sessao", headers={"Authorization": "Bearer sem-perfil"}
        ).status_code
        == 403
    )
    captura_id = enviar(cliente, jpeg).json()["captura_id"]
    assert cliente.get(f"/capturas/{captura_id}/imagem").status_code == 401
    assert (
        cliente.get(f"/capturas/{captura_id}/imagem", headers=OUTRO).status_code == 404
    )
    assert cliente.get("/dashboard/mapa", headers=COLETOR).status_code == 403
    assert cliente.get("/sessao", headers=CONSULTA).json()["perfil"] == "consulta"


def test_documentacao_pode_ser_desativada_sem_desligar_api(ambiente):
    _, _, supabase, settings = ambiente
    app = criar_app(
        settings.model_copy(update={"api_documentacao": False}),
        transporte=httpx.MockTransport(supabase),
    )
    with TestClient(app) as cliente:
        for rota in ("/docs", "/redoc", "/openapi.json"):
            assert cliente.get(rota).status_code == 404
        assert cliente.get("/health").status_code == 200
        assert cliente.get("/sessao", headers=CONSULTA).status_code == 200


def test_cors_permite_somente_a_origem_configurada(ambiente):
    cliente, _, _, _ = ambiente
    preflight = {
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type",
    }
    aceita = cliente.options(
        "/capturas", headers={**preflight, "Origin": "https://urbs.example"}
    )
    assert aceita.status_code == 200
    assert aceita.headers["access-control-allow-origin"] == "https://urbs.example"
    negada = cliente.options(
        "/capturas", headers={**preflight, "Origin": "https://outra.example"}
    )
    assert negada.status_code == 400
    assert "access-control-allow-origin" not in negada.headers


@pytest.mark.parametrize("falha", ["armazenamento", "reserva", "disponibilizacao"])
def test_falhas_parciais_nao_expoem_captura(ambiente, jpeg, falha):
    cliente, engine, supabase, _ = ambiente
    if falha == "armazenamento":
        supabase.falhar_upload = True
    else:
        operacao = "INSERT" if falha == "reserva" else "UPDATE"
        with engine.begin() as conexao:
            if conexao.dialect.name == "postgresql":
                condicao = "false" if falha == "reserva" else "disponivel_em IS NULL"
                conexao.exec_driver_sql(
                    f"ALTER TABLE capturas ADD CHECK ({condicao}) NOT VALID"
                )
            else:
                conexao.exec_driver_sql(
                    f"CREATE TRIGGER simular_falha BEFORE {operacao} ON capturas "
                    "BEGIN SELECT RAISE(ABORT, 'simulado'); END"
                )
    assert enviar(cliente, jpeg).status_code == 503
    with engine.connect() as conexao:
        linhas = conexao.execute(sa.select(capturas)).all()
    if falha == "reserva":
        assert not linhas and not supabase.objetos
        return
    captura = linhas[0]
    assert captura.disponivel_em is None
    assert cliente.get(f"/capturas/{captura.id}", headers=CONSULTA).status_code == 404
    assert cliente.app.state.capturas.ler_imagem(captura.id) is None
    assert (captura.chave_imagem in supabase.objetos) == (falha == "disponibilizacao")


def test_fila_de_processamento_conta_estado_da_ultima_tentativa(ambiente, jpeg):
    cliente, engine, _, _ = ambiente
    caminho = "/dashboard/processamento"
    assert cliente.get(caminho).status_code == 401
    assert cliente.get(caminho, headers=COLETOR).status_code == 403
    assert cliente.get(caminho, headers=CONSULTA).json() == {
        estado: {"total": 0, "recentes": []}
        for estado in ("aguardando", "em_analise", "falha")
    }

    repositorio = AnalisesSQL(engine)
    for cenario in ("ambas", "falha"):
        assert enviar(cliente, jpeg).status_code == 201
        assert ExecutorAnalise(
            repositorio, cliente.app.state.capturas, VisaoSimulada(cenario)
        ).processar_uma()

    assert enviar(cliente, jpeg).status_code == 201
    expirada = repositorio.reivindicar("simulada", 60)
    assert expirada is not None
    with engine.begin() as conexao:
        conexao.execute(
            tentativas.update()
            .where(tentativas.c.captura_id == expirada.captura_id)
            .values(expira_em=datetime.now(UTC) - timedelta(seconds=1))
        )
    ativa = repositorio.reivindicar("simulada", 60)
    assert ativa is not None and ativa.captura_id == expirada.captura_id
    assert ativa.numero == 2
    ids_aguardando = [enviar(cliente, jpeg).json()["captura_id"] for _ in range(7)]
    with engine.begin() as conexao:
        conexao.execute(
            capturas.update()
            .where(capturas.c.id == UUID(ids_aguardando[-1]))
            .values(disponivel_em=None)
        )

    resposta = cliente.get(caminho, headers=CONSULTA)
    assert resposta.status_code == 200, resposta.text
    grupos = resposta.json()
    assert {estado: grupo["total"] for estado, grupo in grupos.items()} == {
        "aguardando": 6,
        "em_analise": 1,
        "falha": 1,
    }
    assert [item["captura_id"] for item in grupos["aguardando"]["recentes"]] == sorted(
        ids_aguardando[:-1]
    )[:5]
    assert grupos["em_analise"]["recentes"][0]["captura_id"] == str(ativa.captura_id)
    assert set(grupos["falha"]["recentes"][0]) == {"captura_id", "capturada_em"}

    with engine.begin() as conexao:
        conexao.execute(
            tentativas.update()
            .where(
                tentativas.c.captura_id == ativa.captura_id,
                tentativas.c.numero == ativa.numero,
            )
            .values(expira_em=datetime.now(UTC) - timedelta(seconds=1))
        )
    fila_expirada = cliente.get(caminho, headers=CONSULTA).json()
    assert fila_expirada["aguardando"]["total"] == 7
    assert fila_expirada["em_analise"]["total"] == 0
    assert fila_expirada["falha"]["total"] == 1


def test_dashboard_usa_resultado_vigente_por_captura(ambiente, jpeg):
    cliente, engine, _, _ = ambiente
    casos = [
        ("ambas", "com_indicios"),
        ("buraco", "com_indicios"),
        ("sem_achados", "sem_achados"),
        ("inconclusivo", "inconclusivo"),
        ("falha", "falha"),
        (None, "pendente"),
    ]
    repositorio = AnalisesSQL(engine)
    ids = []
    for cenario, situacao in casos:
        captura_id = enviar(cliente, jpeg).json()["captura_id"]
        ids.append(captura_id)
        if cenario is not None:
            assert ExecutorAnalise(
                repositorio, cliente.app.state.capturas, VisaoSimulada(cenario)
            ).processar_uma()
        assert (
            cliente.get(f"/capturas/{captura_id}", headers=CONSULTA).json()[
                "situacao_analise"
            ]
            == situacao
        )

    mapa = cliente.get("/dashboard/mapa", headers=CONSULTA).json()
    assert {ponto["captura_id"] for ponto in mapa} == set(ids[:2])
    assert all(ponto["origem"] == "simulada" for ponto in mapa)
    assert cliente.get("/dashboard/indicadores", headers=CONSULTA).json() == {
        "total_capturas_com_indicios": 2,
        "por_categoria": {"buraco": 2, "descarte_irregular": 1},
        "capturas_simuladas": 2,
    }
    mapa_filtrado = cliente.get(
        "/dashboard/mapa?categoria=descarte_irregular", headers=CONSULTA
    ).json()
    assert [ponto["captura_id"] for ponto in mapa_filtrado] == ids[:1]

    assert repositorio.reprocessar(UUID(ids[1])).numero == 2
    assert cliente.get("/dashboard/mapa", headers=CONSULTA).json() == mapa
    executor = ExecutorAnalise(
        repositorio, cliente.app.state.capturas, VisaoSimulada("descarte")
    )
    assert (
        executor.processar_uma()
    )  # A captura pendente mais antiga ainda está na fila.
    assert executor.processar_uma()
    novos_pontos = cliente.get(
        "/dashboard/mapa?categoria=descarte_irregular", headers=CONSULTA
    ).json()
    assert len(novos_pontos) == 3
    assert {ponto["captura_id"] for ponto in novos_pontos} == {ids[0], ids[1], ids[-1]}
    assert cliente.get("/dashboard/indicadores", headers=CONSULTA).json()[
        "por_categoria"
    ] == {
        "buraco": 1,
        "descarte_irregular": 3,
    }
    with engine.connect() as conexao:
        linhas = conexao.execute(
            tentativas.select()
            .where(tentativas.c.captura_id == UUID(ids[1]))
            .order_by(tentativas.c.numero)
        ).all()
    assert [(linha.numero, linha.buraco) for linha in linhas] == [
        (1, "presente"),
        (2, "ausente"),
    ]


def test_executor_automatico_e_reprocessamento_apos_falha(ambiente, jpeg, monkeypatch):
    cliente, engine, supabase, settings = ambiente
    captura_id = enviar(cliente, jpeg).json()["captura_id"]
    repositorio = AnalisesSQL(engine)
    with TestClient(
        criar_app(
            settings.model_copy(
                update={"analise_modo": "simulada", "analise_cenario_simulado": "falha"}
            ),
            transporte=httpx.MockTransport(supabase),
        )
    ) as automatico:
        detalhe = aguardar_situacao(automatico, captura_id, "falha")
        assert detalhe["origem"] == "simulada"
        assert automatico.get("/dashboard/mapa", headers=CONSULTA).json() == []

    monkeypatch.setenv("SUPABASE_URL", str(settings.supabase_url))
    monkeypatch.setenv(
        "SUPABASE_PUBLISHABLE_KEY", settings.supabase_publishable_key.get_secret_value()
    )
    monkeypatch.setenv(
        "SUPABASE_SECRET_KEY", settings.supabase_secret_key.get_secret_value()
    )
    monkeypatch.setattr(sys, "argv", ["analise", "reprocessar", captura_id])
    executar_comando_analise()
    assert repositorio.reprocessar(UUID(captura_id)).numero == 2
    with TestClient(
        criar_app(
            settings.model_copy(update={"analise_modo": "simulada"}),
            transporte=httpx.MockTransport(supabase),
        )
    ) as automatico:
        detalhe = aguardar_situacao(automatico, captura_id, "com_indicios")
        assert detalhe["buraco"] == detalhe["descarte_irregular"] == "presente"
        mapa = automatico.get("/dashboard/mapa", headers=CONSULTA).json()
        assert len(mapa) == 1 and mapa[0]["captura_id"] == captura_id
        assert mapa[0]["categorias"] == ["buraco", "descarte_irregular"]
        assert automatico.get("/dashboard/indicadores", headers=CONSULTA).json() == {
            "total_capturas_com_indicios": 1,
            "por_categoria": {"buraco": 1, "descarte_irregular": 1},
            "capturas_simuladas": 1,
        }

    assert repositorio.reprocessar(UUID(captura_id)).numero == 3
    assert ExecutorAnalise(
        repositorio,
        cliente.app.state.capturas,
        VisaoSimulada("falha"),
    ).processar_uma()
    assert cliente.get("/dashboard/mapa", headers=CONSULTA).json() == []

    with engine.connect() as conexao:
        historico = conexao.execute(
            tentativas.select().order_by(tentativas.c.numero)
        ).all()
    assert [(linha.estado, linha.codigo_falha) for linha in historico] == [
        ("falha", "indisponivel"),
        ("concluida", None),
        ("falha", "indisponivel"),
    ]


def aguardar_situacao(cliente, captura_id, situacao):
    limite = monotonic() + 5
    while monotonic() < limite:
        detalhe = cliente.get(f"/capturas/{captura_id}", headers=CONSULTA).json()
        if detalhe["situacao_analise"] == situacao:
            return detalhe
        sleep(0.05)
    pytest.fail(f"Resultado {situacao} não apareceu no detalhe.")


def test_reivindicacao_concorrente_e_recuperacao_de_prazo(ambiente, jpeg):
    cliente, engine, _, _ = ambiente
    captura_id = UUID(enviar(cliente, jpeg).json()["captura_id"])
    repositorio = AnalisesSQL(engine)
    inicio = Barrier(2)

    def reivindicar():
        inicio.wait(timeout=5)
        return repositorio.reivindicar("simulada", 120)

    with ThreadPoolExecutor(max_workers=2) as pool:
        chamadas = [pool.submit(reivindicar) for _ in range(2)]
        vencedoras = [
            tentativa for chamada in chamadas if (tentativa := chamada.result())
        ]
    assert len(vencedoras) == 1
    antiga = vencedoras[0]
    assert antiga.captura_id == captura_id and antiga.numero == 1
    with engine.begin() as conexao:
        conexao.execute(
            tentativas.update().values(
                expira_em=datetime.now(UTC) - timedelta(seconds=1)
            )
        )

    assert not repositorio.finalizar(
        antiga, Classificacoes("presente", "presente", "tarde")
    )
    recuperada = repositorio.reivindicar("simulada", 120)
    assert recuperada.captura_id == captura_id and recuperada.numero == 2
    assert repositorio.finalizar(
        recuperada, Classificacoes("ausente", "presente", "novo")
    )
    assert not repositorio.finalizar(
        antiga, Classificacoes("presente", "presente", "tarde")
    )
    with engine.connect() as conexao:
        vigente = conexao.execute(resultados.select()).one()
        historico = conexao.execute(
            tentativas.select().order_by(tentativas.c.numero)
        ).all()
    assert vigente.tentativa_numero == 2 and vigente.buraco == "ausente"
    assert historico[0].codigo_falha == "execucao_interrompida"
    assert historico[1].versao_modelo == "novo"


def test_migracao_preserva_resultado_legado_e_exige_tentativa_da_mesma_captura(
    banco_teste, monkeypatch
):
    monkeypatch.setenv("DATABASE_URL", banco_teste)
    alembic = Config("alembic.ini")
    command.upgrade(alembic, "0001_capturas_resultados")
    engine = sa.create_engine(banco_teste)
    com_resultado, pendente, sem_resultado = uuid4(), uuid4(), uuid4()
    agora = datetime.now(UTC)
    try:
        with engine.begin() as conexao:
            for captura_id in (com_resultado, pendente, sem_resultado):
                conexao.execute(
                    capturas.insert().values(
                        id=captura_id,
                        coletor_id=uuid4(),
                        latitude=-23.5,
                        longitude=-46.6,
                        precisao_metros=8,
                        capturada_em=agora,
                        recebida_em=agora,
                        chave_imagem=f"{captura_id}.jpg",
                        tipo_imagem="image/jpeg",
                        disponivel_em=agora,
                    )
                )
            legado = sa.Table(
                "resultados_atuais",
                sa.MetaData(),
                sa.Column("captura_id", sa.Uuid(), primary_key=True),
                autoload_with=conexao,
            )
            conexao.execute(
                legado.insert().values(
                    captura_id=com_resultado,
                    estado="concluida",
                    origem="simulada",
                    buraco="presente",
                    descarte_irregular="ausente",
                )
            )
            conexao.execute(
                legado.insert().values(
                    captura_id=pendente,
                    estado="pendente",
                    origem="simulada",
                )
            )
        command.upgrade(alembic, "head")

        with engine.connect() as conexao:
            capturas_salvas = conexao.execute(sa.select(capturas.c.id)).scalars().all()
            assert set(capturas_salvas) == {com_resultado, pendente, sem_resultado}
            resultado = conexao.execute(
                resultados.select().where(resultados.c.captura_id == com_resultado)
            ).one()
            assert (resultado.tentativa_numero, resultado.buraco) == (1, "presente")
            assert (
                conexao.execute(
                    sa.select(sa.func.count()).select_from(tentativas)
                ).scalar_one()
                == 2
            )
        with pytest.raises(sa.exc.IntegrityError), engine.begin() as conexao:
            if conexao.dialect.name == "sqlite":
                conexao.exec_driver_sql("PRAGMA foreign_keys = ON")
            conexao.execute(
                resultados.insert().values(
                    captura_id=sem_resultado,
                    tentativa_numero=1,
                    estado="falha",
                    origem="simulada",
                )
            )

        repositorio = AnalisesSQL(engine)
        primeira = repositorio.reivindicar("simulada", 120)
        segunda = repositorio.reivindicar("simulada", 120)
        assert {primeira.captura_id, segunda.captura_id} == {sem_resultado, pendente}
        assert primeira.numero == segunda.numero == 1

        command.downgrade(alembic, "0001_capturas_resultados")
        with engine.connect() as conexao:
            legado = sa.Table(
                "resultados_atuais",
                sa.MetaData(),
                sa.Column("captura_id", sa.Uuid(), primary_key=True),
                autoload_with=conexao,
            )
            assert (
                conexao.execute(
                    sa.select(legado.c.buraco).where(
                        legado.c.captura_id == com_resultado
                    )
                ).scalar_one()
                == "presente"
            )
    finally:
        engine.dispose()
