import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { UrbsLogo } from "../../shared/ui/UrbsLogo";
import { DadosPitch, PainelPitch } from "./MapaPitch";
import { fotoDemonstracao, ocorrencias, pitch, type Filtro } from "./pitch";
import "./pitch.css";

gsap.registerPlugin(ScrollTrigger);

const [principal] = ocorrencias;
const [abertura, transicao, consulta] = pitch.etapas;
const animacaoDesktop = "(min-width: 821px) and (min-height: 641px) and (prefers-reduced-motion: no-preference)";

function FotoPitch() {
  const [falhou, setFalhou] = useState(false);
  return falhou
    ? <span className="pitch-foto-vazia">{pitch.coleta.fotoIndisponivel}</span>
    : <img src={fotoDemonstracao.url} alt={pitch.coleta.fotoAlt} width="400" height="300" referrerPolicy="no-referrer" onError={() => setFalhou(true)} />;
}

function TelefonePitch() {
  return (
    <article className="pitch-telefone" aria-label={pitch.coleta.titulo}>
      <header><span><UrbsLogo />{pitch.marca}</span><small>{pitch.simulacao}</small></header>
      <h2>{pitch.coleta.titulo}</h2>
      <div className="pitch-visor">
        <FotoPitch />
        <i /><i /><i /><i />
      </div>
      <div className="pitch-captura-rodape">
        <strong className="pitch-captura-id">{principal.id}</strong>
        <span>{pitch.coleta.enviada}</span>
      </div>
    </article>
  );
}

function AnalisePitch() {
  return (
    <article className="pitch-amostra pitch-detalhe" aria-label={pitch.painel.analise}>
      <div className="pitch-visor"><FotoPitch /></div>
      <div className="pitch-captura-rodape">
        <strong className="pitch-captura-id">{principal.id}</strong>
        <small>{pitch.simulacao}</small>
      </div>
      <DadosPitch captura={principal} />
    </article>
  );
}

export function LandingPage() {
  const trilha = useRef<HTMLDivElement>(null);
  const progresso = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const [etapa, setEtapa] = useState(0);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [captura, setCaptura] = useState(principal);

  useLayoutEffect(() => {
    const trilhaAtual = trilha.current;
    const barra = progresso.current;
    const pagina = barra?.closest(".pitch-page");
    if (!barra || !trilhaAtual || !pagina) return;

    const atualizarBarra = () => {
      const altura = document.documentElement.scrollHeight - window.innerHeight;
      const progress = altura > 0 ? gsap.utils.clamp(0, 1, window.scrollY / altura) : 0;
      barra.style.transform = `scaleX(${progress})`;
    };
    const leitura = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: atualizarBarra,
      onRefresh: atualizarBarra,
    });
    const tamanho = new ResizeObserver(atualizarBarra);
    tamanho.observe(pagina);
    window.addEventListener("resize", atualizarBarra);
    const movimento = gsap.matchMedia();
    movimento.add(animacaoDesktop, () => {
      const transicaoAtual = trilhaAtual.querySelector(`#${transicao.id}`);
      const destino = trilhaAtual.querySelector(`#${consulta.id}`);
      if (!transicaoAtual || !destino) return;
      const margem = parseFloat(getComputedStyle(transicaoAtual).scrollMarginTop) + 16;
      const atualizar = () => {
        const proxima = destino.getBoundingClientRect().top <= margem ? 2
          : transicaoAtual.getBoundingClientRect().top <= margem ? 1 : 0;
        setEtapa((atual) => atual === proxima ? atual : proxima);
      };
      ScrollTrigger.create({
        trigger: trilhaAtual,
        start: "top top",
        end: "bottom top",
        onUpdate: atualizar,
        onRefresh: atualizar,
      });
      atualizar();
    });

    return () => {
      movimento.revert();
      leitura.kill();
      tamanho.disconnect();
      window.removeEventListener("resize", atualizarBarra);
    };
  }, []);

  function mudarFiltro(proximo: Filtro) {
    setFiltro(proximo);
    if (proximo !== "todas" && captura.categoria !== proximo) {
      setCaptura(ocorrencias.find((ocorrencia) => ocorrencia.categoria === proximo) ?? principal);
    }
  }

  function selecionar(id: string) {
    const selecionada = ocorrencias.find((ocorrencia) => ocorrencia.id === id);
    if (selecionada) setCaptura(selecionada);
  }

  const painel = { filtro, captura, mudarFiltro, selecionar };

  return (
    <div className="pitch-page">
      <a className="landing-skip" href="#conteudo">{pitch.pular}</a>
      <header className="pitch-cabecalho">
        <div className="pitch-nav pitch-largura">
          <Link className="pitch-marca" to="/" aria-label="Urbs, página inicial">
            <UrbsLogo className="pitch-marca__logo" /><strong>{pitch.marca}</strong>
          </Link>
          <nav aria-label="Principal">
            <details className="pitch-explorar" ref={menu}
              onKeyDown={(evento) => {
                if (evento.key === "Escape" && menu.current?.open) {
                  menu.current.open = false;
                  menu.current.querySelector("summary")?.focus();
                }
              }}
              onBlur={(evento) => {
                if (!evento.currentTarget.contains(evento.relatedTarget)) evento.currentTarget.open = false;
              }}
            >
              <summary>{pitch.menu}</summary>
              <div>
                {pitch.etapas.map(({ id, destino }) => (
                  <a key={id} href={`#${id}`} onClick={() => { if (menu.current) menu.current.open = false; }}>{destino}</a>
                ))}
              </div>
            </details>
            <Link className="pitch-acesso" to="/login">{pitch.acesso}</Link>
          </nav>
        </div>
        <div className="pitch-progresso" aria-hidden="true"><span ref={progresso} /></div>
      </header>

      <main id="conteudo" tabIndex={-1}>
        <div ref={trilha} className="pitch-trilha pitch-largura">
          <div className="pitch-palco" data-etapa={etapa}>
            <div className="pitch-chamada pitch-chamada--abertura" aria-hidden={etapa !== 0}>
              <h1>{abertura.titulo}</h1>
              <p>{abertura.texto}</p>
              <a className="pitch-atalho" href={`#${transicao.id}`}>{pitch.chamada} <span aria-hidden="true">↓</span></a>
            </div>
            <div className="pitch-chamada pitch-chamada--transicao" aria-hidden={etapa !== 1}>
              <h2>{transicao.titulo}</h2>
              <p>{transicao.texto}</p>
            </div>
            <div className="pitch-cena pitch-painel-pos" inert={etapa !== 2} aria-hidden={etapa !== 2}>
              <div className="pitch-mapa-cabecalho"><h2>{consulta.titulo}</h2><p>{consulta.texto}</p></div>
              <PainelPitch {...painel} />
            </div>
            <div className="pitch-cena pitch-telefone-pos" aria-hidden={etapa !== 0}><TelefonePitch /></div>
            <div className="pitch-cena pitch-amostra-pos" aria-hidden={etapa !== 1}><AnalisePitch /></div>
            <nav className="pitch-etapas" aria-label="Etapas da demonstração">
              {pitch.etapas.map(({ id, nome }, indice) => (
                <a key={id} href={`#${id}`} aria-current={etapa === indice ? "step" : undefined}>
                  <span aria-hidden="true">0{indice + 1}</span>{nome}
                </a>
              ))}
            </nav>
          </div>

          <div className="pitch-passos">
            <section className="pitch-passo" id={abertura.id} aria-label={abertura.destino} tabIndex={-1}>
              <div className="pitch-passo__conteudo">
                <h1>{abertura.titulo}</h1><p>{abertura.texto}</p><TelefonePitch />
              </div>
            </section>
            <section className="pitch-passo" id={transicao.id} aria-label={transicao.destino} tabIndex={-1}>
              <div className="pitch-passo__conteudo">
                <h2>{transicao.titulo}</h2><p>{transicao.texto}</p>
                <AnalisePitch />
              </div>
            </section>
            <section className="pitch-passo" id={consulta.id} aria-label={consulta.destino} tabIndex={-1}>
              <div className="pitch-passo__conteudo">
                <h2>{consulta.titulo}</h2><p>{consulta.texto}</p><PainelPitch {...painel} />
              </div>
            </section>
          </div>
        </div>

        <section className="pitch-final pitch-largura" aria-labelledby="pitch-final-titulo">
          <h2 id="pitch-final-titulo">{pitch.encerramento}</h2>
          <p>{pitch.convite}</p>
          <Link className="pitch-acesso" to="/login">{pitch.acesso}</Link>
          <a className="pitch-fonte" href={fotoDemonstracao.fonte}>{pitch.coleta.fonte}</a>
        </section>
      </main>
    </div>
  );
}
