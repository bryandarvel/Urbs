import type { ReactNode } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { Perfil } from "../shared/contracts/urbs";
import { useSessao } from "../shared/auth/sessao";
import { Estado } from "../shared/ui/Estado";
import { LoginPage } from "../features/login/LoginPage";
import { CadastroPage } from "../features/login/CadastroPage";
import { AtivarContaPage } from "../features/login/AtivarContaPage";
import SignInPageDemo from "../components/sign-in-page-demo";
import { GloboUrbs } from "../components/GloboUrbs";
import { ColetaPage } from "../features/coleta/ColetaPage";
import { ProvedorCapturasRecentes } from "../features/coleta/CapturasRecentes";
import { CapturaPage } from "../features/capturas/CapturaPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { MolduraConsulta } from "../features/dashboard/MolduraConsulta";
import { LandingPage } from "../features/landing/LandingPage";
import { UrbsLogo } from "../shared/ui/UrbsLogo";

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

function ExigirSessao({ children }: { children: ReactNode }) {
  const { perfil } = useSessao();
  return perfil ? children : <Navigate to="/login" replace />;
}

function Inicio() {
  const { perfil } = useSessao();
  if (perfil === "coletor") return <Navigate to="/coleta" replace />;
  if (perfil === "consulta") return <Navigate to="/dashboard" replace />;
  return <LandingPage />;
}

function MarcaDoTopo() {
  return (
    <Link className="marca marca-link" to="/" aria-label="Urbs, página inicial">
      <UrbsLogo className="marca-logo" />
      <span>URBS</span>
    </Link>
  );
}

function Moldura({ children }: { children: ReactNode }) {
  const { perfil, sair, carregando } = useSessao();
  const { pathname } = useLocation();
  if (["/sign-in-page", "/globo"].includes(pathname.replace(/\/$/, ""))) {
    return <>
      <header className="topo"><MarcaDoTopo /></header>
      {children}
    </>;
  }
  if (carregando) {
    return <main className="conteudo"><Estado tipo="carregando" titulo="Restaurando a sessão." /></main>;
  }
  if (!perfil || pathname === "/login" || pathname === "/ativar-conta") return children;
  if (perfil === "consulta" && pathname.replace(/\/$/, "").toLowerCase() === "/dashboard") {
    return <MolduraConsulta sair={sair}>{children}</MolduraConsulta>;
  }
  const emColeta = perfil === "coletor" && pathname.replace(/\/$/, "").toLowerCase() === "/coleta";

  return (
    <div className="moldura">
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      {emColeta ? (
        <header className="campo-topo">
          <div className="campo-topo__linha">
            <div className="campo-topo__marca">
              <UrbsLogo />
              <strong>Urbs</strong>
            </div>
            <button className="campo-topo__sair" type="button" onClick={sair}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 5H5v14h5m-1-7h11m-4-4 4 4-4 4" />
              </svg>
              Sair
            </button>
          </div>
        </header>
      ) : <header className="topo">
        <MarcaDoTopo />
        <nav className="nav" aria-label="Principal">
          {perfil === "coletor" ? (
            <Link to="/coleta" aria-current={pathname === "/coleta" ? "page" : undefined}>Coleta</Link>
          ) : (
            <Link to="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined}>Dashboard</Link>
          )}
          <button className="botao-secundario" type="button" onClick={sair}>Sair</button>
        </nav>
      </header>}
      <main className="conteudo" id="conteudo">{children}</main>
    </div>
  );
}

export function Rotas() {
  const { perfil, id } = useSessao();
  const telas = (
    <Moldura>
      <Routes>
        <Route path="/sign-in-page" element={<SignInPageDemo />} />
        <Route path="/globo" element={<GloboUrbs />} />
        <Route path="/login" element={perfil ? <Inicio /> : <LoginPage />} />
        <Route path="/cadastro" element={perfil ? <Inicio /> : <CadastroPage />} />
        <Route path="/ativar-conta" element={<AtivarContaPage />} />
        <Route path="/coleta" element={<ExigirPerfil perfil="coletor"><ColetaPage /></ExigirPerfil>} />
        <Route path="/dashboard" element={<ExigirPerfil perfil="consulta"><DashboardPage /></ExigirPerfil>} />
        <Route path="/capturas/:capturaId" element={<ExigirSessao><CapturaPage /></ExigirSessao>} />
        <Route path="/" element={<Inicio />} />
        <Route path="*" element={<Inicio />} />
      </Routes>
    </Moldura>
  );
  return perfil === "coletor"
    ? <ProvedorCapturasRecentes key={id}>{telas}</ProvedorCapturasRecentes>
    : telas;
}
