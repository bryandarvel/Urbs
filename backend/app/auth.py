from dataclasses import dataclass
from typing import Annotated, Literal
from uuid import UUID

import httpx
from fastapi import Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

Perfil = Literal["coletor", "consulta"]
CACHE_PRIVADO = "private, no-store"
bearer = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class Usuario:
    id: UUID
    perfil: Perfil


class SupabaseAuth:
    def __init__(self, cliente: httpx.Client, chave_publica: str):
        self.cliente = cliente
        self.chave_publica = chave_publica

    def verificar(self, token: str) -> Usuario:
        try:
            resposta = self.cliente.get(
                "/auth/v1/user",
                headers={
                    "apikey": self.chave_publica,
                    "Authorization": f"Bearer {token}",
                },
            )
            if resposta.status_code in {401, 403}:
                raise precisa_login()
            dados = resposta.raise_for_status().json()
            usuario_id = UUID(dados["id"])
            perfil = dados.get("app_metadata", {}).get("urbs_perfil")
        except (httpx.HTTPError, AttributeError, ValueError, TypeError, KeyError):
            raise HTTPException(
                503, "Autenticação temporariamente indisponível."
            ) from None
        # app_metadata é definido no servidor. user_metadata pode ser alterado pelo usuário.
        if perfil not in ("coletor", "consulta") or dados.get("is_anonymous"):
            raise HTTPException(403, "Conta sem permissão no Urbs.")
        return Usuario(usuario_id, perfil)


def precisa_login() -> HTTPException:
    return HTTPException(
        401, "Sessão ausente ou inválida.", headers={"WWW-Authenticate": "Bearer"}
    )


def usuario_atual(
    request: Request,
    response: Response,
    credenciais: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> Usuario:
    if credenciais is None:
        raise precisa_login()
    auth: SupabaseAuth = request.app.state.auth
    usuario = auth.verificar(credenciais.credentials)
    response.headers["Cache-Control"] = CACHE_PRIVADO
    return usuario


UsuarioAtual = Annotated[Usuario, Depends(usuario_atual)]


def coletor(usuario: UsuarioAtual) -> Usuario:
    if usuario.perfil != "coletor":
        raise HTTPException(403, "Esta operação requer o perfil de coletor.")
    return usuario


def consulente(usuario: UsuarioAtual) -> Usuario:
    if usuario.perfil != "consulta":
        raise HTTPException(403, "Esta operação requer o perfil de consulta.")
    return usuario
