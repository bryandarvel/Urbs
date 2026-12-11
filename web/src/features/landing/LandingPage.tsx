import { lazy, Suspense, useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { UrbsLogo } from "../../shared/ui/UrbsLogo";
import { MarcaPontilhada } from "./MarcaPontilhada";
import { Demonstracao } from "./Demonstracao";
import { Devs } from "./Devs";
import { pitch } from "./pitch";
import "./pitch.css";

const PlanetaLanding = lazy(() => import("./PlanetaLanding"));

function Palavras({ texto }: { texto: string }) {
  return texto.split(/(\s+)/).map((trecho, indice) =>
    /^\s+$/.test(trecho) ? trecho : (
      <span key={indice} style={{ "--ordem": Math.floor(indice / 2) } as CSSProperties}>
        {trecho}
      </span>
    ));
}

export function LandingPage() {
  const pagina = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const area = pagina.current;
    if (!area || !("IntersectionObserver" in window)) return;

    const visibilidade = new IntersectionObserver((entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        entrada.target.setAttribute("data-revelado", "");
        visibilidade.unobserve(entrada.target);
      }
    }, { rootMargin: "-8% 0px -8% 0px", threshold: 0.16 });

    area.querySelectorAll("[data-animar]").forEach((texto) => visibilidade.observe(texto));
    area.setAttribute("data-animacoes", "");
    return () => {
      visibilidade.disconnect();
      area.removeAttribute("data-animacoes");
    };
  }, []);

  useEffect(() => {
    const area = pagina.current;
    const progresso = barra.current;
    if (!area || !progresso) return;

    const atualizar = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const leitura = total > 0 ? Math.max(0, Math.min(1, window.scrollY / total)) : 0;
      progresso.style.transform = `scaleX(${leitura})`;
    };

    const tamanho = new ResizeObserver(atualizar);
    tamanho.observe(area);
    window.addEventListener("scroll", atualizar, { passive: true });
    window.addEventListener("resize", atualizar);
    atualizar();
    return () => {
      tamanho.disconnect();
      window.removeEventListener("scroll", atualizar);
      window.removeEventListener("resize", atualizar);
    };
  }, []);

  return (
    <div ref={pagina} className="pitch-page" id="inicio">
      <a className="pular pitch-pular" href="#conteudo">Pular para o conteúdo</a>
      <header className="pitch-cabecalho">
        <div className="pitch-largura pitch-nav">
          <Link className="pitch-marca" to="/" aria-label="Urbs, início">
            <UrbsLogo className="pitch-marca__logo" />
            <strong>Urbs</strong>
          </Link>
          <nav className="pitch-nav__links" aria-label="Principal">
            <a href="#como-funciona">Como funciona</a>
            <a href="#demonstracao">Demonstração</a>
            <a href="#devs">Devs</a>
            <a href="#para-sua-equipe">Para sua equipe</a>
          </nav>
          <div className="pitch-nav__acesso">
            <Link className="pitch-botao pitch-botao--contorno" to="/cadastro">Solicitar acesso</Link>
            <Link className="pitch-nav__entrar" to="/login">Entrar</Link>
          </div>
        </div>
        <div className="pitch-progresso" aria-hidden="true"><span ref={barra} /></div>
      </header>

      <main id="conteudo" tabIndex={-1}>
        <section className="pitch-hero pitch-largura" aria-labelledby="pitch-titulo">
          <div className="pitch-hero__texto">
            <h1 id="pitch-titulo" data-animar="desfoque">
              {pitch.titulo.map((linha, indice) => (
                <span key={linha} style={{ "--ordem": indice } as CSSProperties}>{indice > 0 && " "}
                  {indice === pitch.titulo.length - 1 ? <><mark className="pitch-destaque">{linha.replace(/\.$/, "")}</mark>.</> : linha}
                </span>
              ))}
            </h1>
            <p>{pitch.descricao}</p>
            <div className="pitch-acoes">
              <a className="pitch-botao pitch-botao--claro" href="#como-funciona">
                Ver como funciona <span aria-hidden="true">↘</span>
              </a>
              <Link className="pitch-botao pitch-botao--contorno" to="/cadastro">
                Solicitar acesso
              </Link>
            </div>
          </div>
          <div className="pitch-planeta">
            <Suspense fallback={<div className="pitch-planeta__area" aria-hidden="true" />}>
              <PlanetaLanding />
            </Suspense>
          </div>
        </section>

        <section className="pitch-fluxo pitch-largura" id="como-funciona" aria-labelledby="pitch-fluxo-titulo">
          <h2 id="pitch-fluxo-titulo">Como funciona</h2>
          <ol>
            {pitch.etapas.map((etapa, indice) => (
              <li className="pitch-etapa" key={etapa.id}>
                <div className="pitch-etapa__indice"><span aria-hidden="true">0{indice + 1}</span>{etapa.nome}</div>
                <h3 data-animar="palavras"><Palavras texto={etapa.titulo} /></h3>
                <p>{etapa.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <Demonstracao />
        <Devs />

        <section className="pitch-final pitch-largura" id="para-sua-equipe" aria-labelledby="pitch-final-titulo">
          <h2 id="pitch-final-titulo" data-animar="desfoque"><span>{pitch.final}</span></h2>
          <p>{pitch.finalTexto}</p>
          <Link className="pitch-botao pitch-botao--claro" to="/cadastro">
            Solicitar acesso <span aria-hidden="true">↗</span>
          </Link>
        </section>
      </main>

      <footer className="pitch-rodape pitch-largura" id="rodape">
        <div className="pitch-rodape__principal">
          <div className="pitch-rodape__apresentacao">
            <div className="pitch-marca pitch-rodape__marca">
              <UrbsLogo className="pitch-marca__logo" />
              <strong>Urbs</strong>
            </div>
            <p>O Urbs reúne fotos geolocalizadas e indícios de ocorrências para orientar a manutenção urbana.</p>
          </div>
          <nav className="pitch-rodape__nav" aria-label="Navegação do rodapé">
            <div>
              <h2>Produto</h2>
              <ul>
                <li><a className="pitch-rodape__link" href="#como-funciona">Como funciona</a></li>
                <li><a className="pitch-rodape__link" href="#demonstracao">Demonstração</a></li>
                <li><a className="pitch-rodape__link" href="#devs">Devs</a></li>
              </ul>
            </div>
            <div>
              <h2>Acesso</h2>
              <ul>
                <li><Link className="pitch-rodape__link" to="/login">Entrar</Link></li>
                <li><Link className="pitch-botao pitch-rodape__acao" to="/cadastro">Solicitar acesso</Link></li>
              </ul>
            </div>
          </nav>
        </div>
        <div className="pitch-rodape__base">
          <small>© {new Date().getFullYear()} Urbs</small>
          <a className="pitch-rodape__link pitch-rodape__voltar" href="#inicio">
            Voltar ao início <span aria-hidden="true">↑</span>
          </a>
        </div>
        <MarcaPontilhada />
      </footer>
    </div>
  );
}
