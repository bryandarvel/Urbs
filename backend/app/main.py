import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from threading import Event

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import create_engine

from backend.app.acesso.api.rotas import LimiteSolicitacoes
from backend.app.acesso.api.rotas import router as acesso_router
from backend.app.acesso.infrastructure.postgres import SolicitacoesAcessoSQL
from backend.app.analise.application.executor import ExecutorAnalise, ModeloVisao
from backend.app.analise.infrastructure.postgres import AnalisesSQL
from backend.app.analise.infrastructure.visao import (
    VisaoHTTP,
    VisaoSimulada,
    VisaoYOLO,
)
from backend.app.auth import SupabaseAuth, Usuario, UsuarioAtual
from backend.app.coleta.api.rotas import router as capturas_router
from backend.app.coleta.application.capturas import (
    FalhaArmazenamento,
    FalhaPersistencia,
    ServicoCapturas,
)
from backend.app.coleta.infrastructure.imagens import SupabaseStorage
from backend.app.coleta.infrastructure.postgres import CapturasSQL
from backend.app.config import Settings, database_url
from backend.app.consultas.resultados import ConsultasSQL
from backend.app.consultas.rotas import router as consultas_router


def criar_app(
    settings: Settings | None = None, *, transporte: httpx.BaseTransport | None = None
) -> FastAPI:
    settings = settings or Settings()  # pyright: ignore[reportCallIssue]
    engine = create_engine(
        database_url(settings.database_url.get_secret_value()), pool_pre_ping=True
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        try:
            with httpx.Client(
                base_url=str(settings.supabase_url), timeout=20, transport=transporte
            ) as cliente:
                app.state.auth = SupabaseAuth(
                    cliente, settings.supabase_publishable_key.get_secret_value()
                )
                app.state.capturas = ServicoCapturas(
                    CapturasSQL(engine),
                    SupabaseStorage(
                        cliente,
                        settings.supabase_secret_key.get_secret_value(),
                        settings.supabase_storage_bucket,
                    ),
                )
                app.state.consultas = ConsultasSQL(engine)
                app.state.solicitacoes_acesso = SolicitacoesAcessoSQL(engine)
                if settings.analise_modo == "desativada":
                    yield
                else:
                    modelo: ModeloVisao
                    if settings.analise_modo == "simulada":
                        modelo = VisaoSimulada(settings.analise_cenario_simulado)
                    elif settings.analise_modo == "onnx":
                        from backend.app.analise.infrastructure.visao_onnx import (
                            VisaoONNX,
                        )

                        modelo = (
                            VisaoONNX(settings.visao_modelo_caminho)
                            if settings.visao_modelo_caminho
                            else VisaoONNX()
                        )
                    elif settings.analise_modo == "yolo":
                        modelo = (
                            VisaoYOLO(settings.visao_modelo_caminho)
                            if settings.visao_modelo_caminho
                            else VisaoYOLO()
                        )
                    else:
                        modelo = VisaoHTTP(
                            str(settings.visao_url),
                            settings.visao_token.get_secret_value()
                            if settings.visao_token
                            else None,
                            settings.visao_timeout_segundos,
                        )
                    executor = ExecutorAnalise(
                        AnalisesSQL(engine), app.state.capturas, modelo
                    )
                    parar = Event()
                    tarefa = asyncio.create_task(
                        asyncio.to_thread(executor.executar, parar)
                    )
                    try:
                        yield
                    finally:
                        parar.set()
                        await tarefa
        finally:
            engine.dispose()

    app = FastAPI(
        title="Urbs API",
        lifespan=lifespan,
        openapi_url="/openapi.json" if settings.api_documentacao else None,
    )
    app.state.limite_solicitacoes = LimiteSolicitacoes()
    if settings.frontend_origin:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[settings.frontend_origin],
            allow_methods=["GET", "POST"],
            allow_headers=["Authorization", "Content-Type"],
        )
    app.include_router(capturas_router)
    app.include_router(consultas_router)
    app.include_router(acesso_router)

    @app.exception_handler(FalhaArmazenamento)
    @app.exception_handler(FalhaPersistencia)
    async def falha_servico(_: Request, erro: Exception) -> JSONResponse:
        return JSONResponse(
            {"detail": "Banco ou armazenamento temporariamente indisponível."},
            status_code=503,
        )

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/sessao")
    def sessao(usuario: UsuarioAtual) -> Usuario:
        return usuario

    return app