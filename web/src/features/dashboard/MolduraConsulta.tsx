import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Dialogo } from "../../shared/ui/Dialogo";
import { UrbsLogo } from "../../shared/ui/UrbsLogo";
import "./sidebar.css";

const secoes = [
  { id: "visao-geral", titulo: "Visão geral", icone: "indicadores" },
  { id: "mapa", titulo: "Mapa", icone: "mapa" },
  { id: "processamento", titulo: "Processamento", icone: "pasta" },
] as const;

const tracos = {
  indicadores: "M4 4h16v16H4z M4 10h16 M10 10v10",
  mapa: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15",
  pasta: "M3 19V5h7l2 3h9v11z M3 11h18",
  sair: "M10 4H5v16h5 M9 12h12 M17 8l4 4-4 4",
  abrir: "M3 5h18v14H3z M9 5v14 M13 9l3 3-3 3",
  recolher: "M3 5h18v14H3z M9 5v14 M16 9l-3 3 3 3",
  menu: "M4 6h16 M4 12h16 M4 18h16",
};

function Icone({ nome }: { nome: keyof typeof tracos }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={tracos[nome]} />
    </svg>
  );
}

function NavegacaoConsulta({ ativa, sair, aoNavegar }: {
  ativa: typeof secoes[number]["id"];
  sair: () => void;
  aoNavegar?: () => void;
}) {
  return (
    <div className="consulta-sidebar__conteudo">
      <nav className="consulta-sidebar__links" aria-label="Seções do dashboard">
        {secoes.map(({ id, titulo, icone }) => (
          <Link key={id} to={`#${id}`} aria-current={id === ativa ? "location" : undefined}
            onClick={(evento) => {
              if (!evento.ctrlKey && !evento.metaKey && !evento.shiftKey && !evento.altKey) aoNavegar?.();
            }}>
            <Icone nome={icone} />
            {titulo}
          </Link>
        ))}
      </nav>
      <div className="consulta-sidebar__rodape">
        <button type="button" onClick={sair}><Icone nome="sair" />Sair</button>
      </div>
    </div>
  );
}

export function MolduraConsulta({ children, sair }: { children: ReactNode; sair: () => void }) {
  const [recolhida, setRecolhida] = useState(false);
  const [gaveta, setGaveta] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const { hash, key } = useLocation();
  const secao = secoes.find(({ id }) => hash === `#${id}`);
  const ativa = secao ?? secoes[0];

  useEffect(() => {
    if (!secao) return;
    const quadro = requestAnimationFrame(() => {
      const destino = document.getElementById(secao.id);
      destino?.focus({ preventScroll: true });
      destino?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(quadro);
  }, [secao, key]);

  useEffect(() => {
    if (!gaveta) return;
    const desktop = window.matchMedia("(min-width: 1100px)");
    const fecharNoDesktop = () => { if (desktop.matches) setGaveta(false); };
    desktop.addEventListener("change", fecharNoDesktop);
    return () => desktop.removeEventListener("change", fecharNoDesktop);
  }, [gaveta]);

  return (
    <div className="moldura consulta-moldura" data-recolhida={recolhida}>
      <a className="pular" href="#conteudo" onClick={(evento) => {
        evento.preventDefault();
        const conteudo = document.getElementById("conteudo");
        conteudo?.focus({ preventScroll: true });
        conteudo?.scrollIntoView({ block: "start" });
      }}>Pular para o conteúdo</a>
      <aside id="consulta-sidebar" className="consulta-sidebar" aria-label="Barra lateral do consultor" inert={recolhida}>
        <div className="consulta-sidebar__painel">
          <div className="consulta-sidebar__marca"><UrbsLogo /><span>Urbs</span></div>
          <NavegacaoConsulta ativa={ativa.id} sair={sair} />
        </div>
      </aside>
      <div className="consulta-area">
        <header className="consulta-topo">
          <button className="consulta-topo__desktop" type="button" aria-controls="consulta-sidebar"
            aria-expanded={!recolhida} aria-label={recolhida ? "Expandir barra lateral" : "Recolher barra lateral"}
            title={recolhida ? "Expandir barra lateral" : "Recolher barra lateral"}
            onClick={() => setRecolhida((valor) => !valor)}>
            <Icone nome={recolhida ? "abrir" : "recolher"} />
          </button>
          <button className="consulta-topo__mobile" ref={menu} type="button" aria-haspopup="dialog"
            aria-expanded={gaveta} aria-label="Abrir menu do consultor" onClick={() => setGaveta(true)}>
            <Icone nome="menu" />
          </button>
          <span className="consulta-topo__contexto">Consultor</span>
          <span className="consulta-topo__divisor" aria-hidden="true" />
          <span>{ativa.titulo}</span>
        </header>
        <main className="conteudo consulta-conteudo" id="conteudo" tabIndex={-1}>{children}</main>
      </div>
      {gaveta && <Dialogo titulo="Menu do consultor" className="consulta-gaveta"
        retornarFoco={menu} fechar={() => setGaveta(false)}>
        <NavegacaoConsulta ativa={ativa.id} sair={sair} aoNavegar={() => setGaveta(false)} />
      </Dialogo>}
    </div>
  );
}
