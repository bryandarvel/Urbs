import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { UrbsLogo } from "../../shared/ui/UrbsLogo";
import { MarcaPontilhada } from "./MarcaPontilhada";
import { Demonstracao } from "./Demonstracao";
import { Devs } from "./Devs";
import { Palavras } from "./Palavras";
import { Publicos } from "./Publicos";
import { pitch } from "./pitch";
import "./pitch.css";

const PlanetaLanding = lazy(() => import("./PlanetaLanding"));
const atalhos = [
  { id: "como-funciona", nome: "Como funciona" },
  { id: "demonstracao", nome: "Demonstração" },
  { id: "para-quem", nome: "Para quem é" },
  { id: "devs", nome: "Devs" },
  { id: "para-sua-equipe", nome: "Para sua equipe" },
] as const;

export function LandingPage() {
  const pagina = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLSpanElement>(null);
  const [secaoAtual, setSecaoAtual] = useState<string | null>(null);

  useLayoutEffect(() => {
    const area = pagina.current;
    if (!area || !("IntersectionObserver" in window)) return;

    const visibilidade = new IntersectionObserver((entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        entrada.target.setAttribute("data-revelado", "");
        visibilidade.unobserve(entrada.target);
      }
    }, { rootMargin: "0px 0px -24px 0px", threshold: 0.08 });

    const registrados = new WeakSet<Element>();
    const registrarTextos = () => {
      area.querySelectorAll("[data-animar]").forEach((texto) => {
        if (registrados.has(texto)) return;
        registrados.add(texto);
        visibilidade.observe(texto);
      });
    };
    registrarTextos();
    // Inclui seções adicionadas após a montagem, inclusive durante o hot reload.
    const conteudo = new MutationObserver(registrarTextos);
    conteudo.observe(area, { childList: true, subtree: true });
    return () => {
      conteudo.disconnect();
      visibilidade.disconnect();
      area.querySelectorAll("[data-revelado]").forEach((texto) => texto.removeAttribute("data-revelado"));
    };
  }, []);

  useEffect(() => {
    const area = pagina.current;
    const progresso = barra.current;
    if (!area || !progresso) return;
    const cabecalho = area.querySelector<HTMLElement>(".pitch-cabecalho");
    const secoes = atalhos.map(({ id }) => area.querySelector<HTMLElement>(`#${id}`));
    let quadro = 0;

    const atualizar = () => {
      quadro = 0;
      const limite = (cabecalho?.getBoundingClientRect().height ?? 72) + 16;
      area.style.setProperty("--pitch-altura-cabecalho", `${limite}px`);
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const leitura = total > 0 ? Math.max(0, Math.min(1, window.scrollY / total)) : 0;
      progresso.style.transform = `scaleX(${leitura})`;
      let atual: string | null = null;
      for (const secao of secoes) {
        if (secao && secao.getBoundingClientRect().top <= limite + 2) atual = secao.id;
      }
      // A última seção pode não alcançar o topo em telas muito altas.
      const ultima = secoes[secoes.length - 1];
      if (total > 0 && window.scrollY >= total - 2 && ultima &&
          ultima.getBoundingClientRect().top < window.innerHeight) atual = ultima.id;
      setSecaoAtual((anterior) => anterior === atual ? anterior : atual);
    };
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(atualizar);
    };

    const tamanho = new ResizeObserver(agendar);
    tamanho.observe(area);
    if (cabecalho) tamanho.observe(cabecalho);
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);
    window.addEventListener("hashchange", agendar);
    atualizar();
    return () => {
      cancelAnimationFrame(quadro);
      tamanho.disconnect();
      window.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
      window.removeEventListener("hashchange", agendar);
      area.style.removeProperty("--pitch-altura-cabecalho");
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
            {atalhos.map(({ id, nome }) => (
              <a key={id} href={`#${id}`} aria-current={secaoAtual === id ? "location" : undefined}>{nome}</a>
            ))}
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
        <Publicos />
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
                <li><a className="pitch-rodape__link" href="#para-quem">Para quem é</a></li>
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
