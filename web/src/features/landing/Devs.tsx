import "./devs.css";
import { Palavras } from "./Palavras";
import fotoGabriel from "./retratos/gabriel.png";
import fotoWesley from "./retratos/wesley.png";
import fotoBryan from "./retratos/bryan.jpeg";
import fotoBernardo from "./retratos/bernardo.jpeg";

const equipe = [
  { nome: "Gabriel Molinari da Rocha", foto: fotoGabriel, posicao: "50% 30%", linkedin: "https://www.linkedin.com/in/gabriel-molinari-da-rocha-/" },
  { nome: "Wesley Garcia Macedo", foto: fotoWesley, posicao: "50% 30%", linkedin: "https://www.linkedin.com/in/wesley-garcia-macedo/" },
  { nome: "Bryan Darvel Cavalheiro", foto: fotoBryan, posicao: "72% 20%", linkedin: "https://www.linkedin.com/in/bryan-darvel-cavalheiro-8718772b7/" },
  { nome: "Bernardo Alves Vigil", foto: fotoBernardo, posicao: "50% 18%", linkedin: "https://www.linkedin.com/in/bernardo-vigil/" },
] as const;

export function Devs() {
  return (
    <section className="pitch-devs pitch-largura" id="devs" aria-labelledby="pitch-devs-titulo">
      <header className="pitch-devs__cabecalho">
        <div>
          <p className="pitch-devs__sobretitulo">Devs</p>
          <h2 id="pitch-devs-titulo" data-animar="desfoque"><span>Quem constrói o Urbs.</span></h2>
        </div>
        <p data-animar="palavras"><Palavras texto="Quatro pessoas conectando tecnologia e cidade. Conheça a equipe por trás do projeto." /></p>
      </header>
      <ul className="pitch-devs__equipe">
        {equipe.map((dev, indice) => (
          <li key={dev.linkedin} className="pitch-devs__membro">
            <a className="pitch-devs__card" href={dev.linkedin} target="_blank" rel="noopener noreferrer"
              aria-label={`Ver perfil de ${dev.nome} no LinkedIn (abre em nova aba)`}>
              <div className="pitch-devs__avatar" aria-hidden="true">
                <img src={dev.foto} alt="" loading="lazy" decoding="async" width="400" height="400"
                  style={{ objectPosition: dev.posicao }} />
                <span className="pitch-devs__numero">URBS / 0{indice + 1}</span>
              </div>
              <div className="pitch-devs__identidade">
                <h3>{dev.nome}</h3>
                <p>Desenvolvedor</p>
              </div>
              <span className="pitch-devs__perfil">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true">
                  <path d="M5.2 3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4ZM3.4 9h3.6v12H3.4V9Zm5.9 0h3.5v1.6h.1A3.9 3.9 0 0 1 16.4 8c3.7 0 4.4 2.4 4.4 5.6V21h-3.6v-6.5c0-1.6 0-3.5-2.1-3.5s-2.4 1.7-2.4 3.4V21H9.3V9Z" />
                </svg>
                LinkedIn <span aria-hidden="true">↗</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
