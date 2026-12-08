import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UrbsLogo } from "../../shared/ui/UrbsLogo";

export function LandingPage() {
  const [rolada, setRolada] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);

  useEffect(() => {
    const atualizarBarra = () => setRolada(window.scrollY > 24);
    atualizarBarra();
    window.addEventListener("scroll", atualizarBarra, { passive: true });
    return () => window.removeEventListener("scroll", atualizarBarra);
  }, []);

  function fecharMenu() {
    setMenuAberto(false);
  }

  const classesNav = [
    "landing-nav",
    rolada ? "landing-nav--rolada" : "",
    menuAberto ? "landing-nav--menu-aberto" : "",
  ].filter(Boolean).join(" ");

  return (
    <div className="landing-page">
      <a className="landing-skip" href="#conteudo">Pular para o conteúdo</a>

      <header className={classesNav}>
        <div className="landing-nav__inner">
          <Link className="landing-brand" to="/" onClick={fecharMenu} aria-label="Urbs, página inicial">
            <UrbsLogo className="landing-brand__logo" />
            <span className="landing-brand__text">
              <strong>URBS</strong>
              <small>cidade em movimento</small>
            </span>
          </Link>

          <button
            className="landing-menu-button"
            type="button"
            aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuAberto}
            aria-controls="landing-menu"
            onClick={() => setMenuAberto((aberto) => !aberto)}
          >
            <span />
            <span />
            <span />
          </button>

          <nav id="landing-menu" className={`landing-links${menuAberto ? " landing-links--abertos" : ""}`} aria-label="Navegação da página inicial">
            <a href="#inicio" onClick={fecharMenu}>Início</a>
            <a href="#como-funciona" onClick={fecharMenu}>Como funciona</a>
            <a href="#projeto" onClick={fecharMenu}>O projeto</a>
            <Link className="landing-nav__cta" to="/login" onClick={fecharMenu}>
              Entrar na plataforma <span aria-hidden="true">↗</span>
            </Link>
          </nav>
        </div>
      </header>

      <main id="conteudo">
        <section className="landing-hero" id="inicio" aria-labelledby="landing-titulo">
          <div className="landing-hero__grade" aria-hidden="true" />
          <div className="landing-hero__luz" aria-hidden="true" />
          <UrbsLogo className="landing-hero__marca" />

          <div className="landing-hero__content">
            <p className="landing-kicker"><span /> Tecnologia cívica para cidades melhores</p>
            <h1 id="landing-titulo">A cidade muda quando a gente <em>olha de perto.</em></h1>
            <p className="landing-hero__lead">
              Registre problemas urbanos com foto e localização. O Urbs organiza cada relato para que a cidade possa acompanhar o que acontece nas ruas.
            </p>
            <div className="landing-hero__actions">
              <Link className="landing-button landing-button--primary" to="/login">
                Acessar o Urbs <span aria-hidden="true">→</span>
              </Link>
              <a className="landing-button landing-button--quiet" href="#como-funciona">
                Conheça o projeto <span aria-hidden="true">↓</span>
              </a>
            </div>
            <div className="landing-hero__notes" aria-label="Recursos do Urbs">
              <span>Relatos geolocalizados</span>
              <span>Análise assistida por IA</span>
              <span>Consulta transparente</span>
            </div>
          </div>

          <a className="landing-scroll-cue" href="#como-funciona" aria-label="Role para conhecer como funciona">
            <span /> role para explorar
          </a>
        </section>

        <section className="landing-how" id="como-funciona" aria-labelledby="como-funciona-titulo">
          <div className="landing-section-heading">
            <p className="landing-eyebrow">Do olhar à informação</p>
            <h2 id="como-funciona-titulo">Um registro simples.<br /><em>Um retrato melhor da cidade.</em></h2>
            <p>Quem vive a cidade conhece seus detalhes. O Urbs transforma esse olhar em registros que podem ser acompanhados.</p>
          </div>

          <div className="landing-steps">
            <article className="landing-step">
              <span className="landing-step__number">01</span>
              <span className="landing-step__icon" aria-hidden="true">◎</span>
              <h3>Encontre um ponto</h3>
              <p>Abra a coleta no celular e permita o acesso à câmera e à localização.</p>
            </article>
            <article className="landing-step">
              <span className="landing-step__number">02</span>
              <span className="landing-step__icon" aria-hidden="true">⌖</span>
              <h3>Registre o que viu</h3>
              <p>Confira a foto e envie o registro com as coordenadas e o horário.</p>
            </article>
            <article className="landing-step">
              <span className="landing-step__number">03</span>
              <span className="landing-step__icon" aria-hidden="true">↗</span>
              <h3>Acompanhe os dados</h3>
              <p>Consulte o resultado da análise e explore os pontos no mapa.</p>
            </article>
          </div>
        </section>

        <section className="landing-project" id="projeto" aria-labelledby="projeto-titulo">
          <div className="landing-project__mark" aria-hidden="true"><UrbsLogo /></div>
          <div className="landing-project__content">
            <p className="landing-eyebrow">Feito para olhar junto</p>
            <h2 id="projeto-titulo">Mais contexto para cuidar do espaço urbano.</h2>
            <p>O Urbs aproxima relatos de quem circula pela cidade de uma visão organizada dos problemas registrados. Cada captura mantém sua localização, sua imagem e o resultado da análise.</p>
            <Link className="landing-project__link" to="/login">Entre e conheça a plataforma <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <Link className="landing-brand landing-brand--footer" to="/" aria-label="Urbs, página inicial">
          <UrbsLogo className="landing-brand__logo" />
          <span className="landing-brand__text"><strong>URBS</strong><small>cidade em movimento</small></span>
        </Link>
        <p>Uma cidade melhor começa com atenção ao lugar onde a gente vive.</p>
        <Link to="/login">Acessar plataforma</Link>
      </footer>
    </div>
  );
}
