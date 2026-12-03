import type { ReactNode } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { Perfil } from "../shared/contracts/urbs";
import { useSessao } from "../shared/auth/sessao";
import { Estado } from "../shared/ui/Estado";
import { LoginPage } from "../features/login/LoginPage";
import { ColetaPage } from "../features/coleta/ColetaPage";
import { FilaPage } from "../features/revisao/FilaPage";
import { RevisaoPage } from "../features/revisao/RevisaoPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";

function AcessoNegado() {
  return (
    <Estado
      tipo="erro"
      titulo="Acesso negado."
      detalhe="Esta conta não abre esta tela. Entre com o perfil correspondente."
    />
  );
}

function ExigirPerfil({ perfil, children }: { perfil: Perfil; children: ReactNode }) {
  const { perfil: atual } = useSessao();
  if (!atual) return <Navigate to="/login" replace />;
  if (atual !== perfil) return <AcessoNegado />;
  return children;
}

function Inicio() {
  const { perfil } = useSessao();
  if (perfil === "coletor") return <Navigate to="/coleta" replace />;
  if (perfil === "revisor") return <Navigate to="/revisao" replace />;
  return <Navigate to="/login" replace />;
}

function Moldura({ children }: { children: ReactNode }) {
  const { perfil, sair } = useSessao();
  const { pathname } = useLocation();
  if (!perfil || pathname === "/login") return children;

  return (
    <div className="moldura">
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <header className="topo">
        <p className="marca">Urbs</p>
        <nav className="nav" aria-label="Principal">
          {perfil === "coletor" ? <Link to="/coleta" aria-current={pathname === "/coleta" ? "page" : undefined}>Coleta</Link> : null}
          {perfil === "revisor" ? (
            <>
              <Link to="/revisao" aria-current={pathname.startsWith("/revisao") ? "page" : undefined}>Fila</Link>
              <Link to="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined}>Dashboard</Link>
            </>
          ) : null}
          <button className="botao-secundario" type="button" onClick={sair}>Sair</button>
        </nav>
      </header>
      <main className="conteudo" id="conteudo">{children}</main>
    </div>
  );
}

export function Rotas() {
  return (
    <Moldura>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/coleta" element={<ExigirPerfil perfil="coletor"><ColetaPage /></ExigirPerfil>} />
        <Route path="/revisao" element={<ExigirPerfil perfil="revisor"><FilaPage /></ExigirPerfil>} />
        <Route path="/revisao/:capturaId" element={<ExigirPerfil perfil="revisor"><RevisaoPage /></ExigirPerfil>} />
        <Route path="/dashboard" element={<ExigirPerfil perfil="revisor"><DashboardPage /></ExigirPerfil>} />
        <Route path="*" element={<Inicio />} />
      </Routes>
    </Moldura>
  );
}
