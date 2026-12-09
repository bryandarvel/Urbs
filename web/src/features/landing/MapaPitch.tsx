import { useId } from "react";
import { ocorrencias, pitch, type Filtro, type Ocorrencia } from "./pitch";

function MalhaUrbana() {
  const grade = useId();
  return (
    <svg className="pitch-mapa__malha" viewBox="0 0 720 460" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id={grade} width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M32 0H0V32" fill="none" stroke="#777b8e" strokeOpacity=".12" />
        </pattern>
      </defs>
      <path fill="#17181e" d="M0 0h720v460H0z" />
      <path fill={`url(#${grade})`} d="M0 0h720v460H0z" />
      <path fill="#202129" d="M0 53 198 15l159 91L514 3l206 62v347l-214 48H25L0 350Z" />
      <path fill="#1b2434" d="M-25 253C86 266 91 218 138 262s11 90 66 116 111 16 149 92H271c-40-49-109-34-149-79s-9-62-53-83S6 322-25 301Z" />
      <path fill="#293138" d="m486 278 45-27 39 21-31 51-45-21Zm-301-29 37-28 54 29-39 28Zm344-110 35-27 41 24-12 37-43-4Z" />
      <g fill="none" stroke="#383a45" strokeWidth="2">
        <path d="m-10 76 106 52 63 4 85-66 72-57M20-12l85 53 74-13 113 67 64-17 66-77M0 193l103-22 84-76 64-34 72 32 75-18 79-49 101 18 152-41M-12 232l78-16 68-40 105 65 68-128 40-16 30 24 25 111 62 59 120 69 131 48M53-14l56 84 40 102 1 43M129-9l22 99-9 37M204-7l-20 42 15 32 45 27 61 47 36 85-3 48 38 74-9 116M284-17l-52 46 58 34 41 62 3 30 29 76 8 45 53 54 40 40 35 97M401-20l-20 58 41 43 27 53 3 62 29 71 94 55 63 21 101 66M450-15l1 46 36 34 20 41 3 88 39 26 33 52 73 68 65 19M509-8l20 33 10 36 40 20 31 48 23 123 103 47M569-10l-4 39 54 32 36 48 37 51 45 2M626-17l-10 36 27 28 85 42M692-15l-39 42 22 23 48 16" />
        <path d="m179 173 45 21 24-24 44 26 59-20 49-36 72-24 62 18 68-33 63 18 50-19M163 206l44-35 74-29 69 18 96 31 77-18 78 35 69-20 66 24M169 234l41-12 33-21 61 31 41 8 72 31 67-31 53-22 54 37 35 17 100 52M168 282l57 34 52-33 26-12 82 32 37-16 64 9 54 35 29 48 161 50M210 325l30 34 61-39 59 56 57 57 84-25 73 29 30 29M190 357l28 33 41-9 49 25 38 60M317 323l-34 33 25 29 70 64 36-28 49 38M433 292l-7 68 15 33 84 45 18 28M562 297l45-63 31-21 93 13M624 301l29-24 34-49 35-36M598 341l-22 58 52 61M662 345l-24 48 49 66" />
      </g>
      <g fill="none" stroke="#595c6d" strokeWidth="3">
        <path d="M-12 143 88 151l142 5 112 19 97 41 113 83 178 22" />
        <path d="M-13 38 65 83l99 40 58 60 64 153 73 124M529-12l-47 66-26 83-17 79-42 69-111 51-75 13" />
        <path d="M340-10l12 66 46 35 71-6 102-34 149 29" />
      </g>
      <g fill="#9294a1" fontSize="13" fontFamily="inherit">
        <text x="465" y="207" transform="rotate(28 465 207)">R. das Palmeiras</text>
        <text x="366" y="58">Av. Central</text>
        <text x="209" y="370">R. da Estação</text>
        <text x="490" y="272">Praça</text>
      </g>
    </svg>
  );
}

type PainelPitchProps = {
  filtro: Filtro;
  captura: Ocorrencia;
  mudarFiltro: (filtro: Filtro) => void;
  selecionar: (id: string) => void;
};

const filtros: Filtro[] = ["todas", "buraco", "descarte"];

function Simbolo({ categoria }: { categoria: Filtro }) {
  return <span className={`pitch-simbolo pitch-simbolo--${categoria}`} aria-hidden="true" />;
}

export function DadosPitch({ captura }: { captura: Ocorrencia }) {
  const categoria = pitch.painel.categorias[captura.categoria];
  return (
    <dl>
      <div><dt>{pitch.painel.horario}</dt><dd><time dateTime={captura.iso}>{captura.horario}</time></dd></div>
      <div><dt>{pitch.lugar}</dt><dd>{captura.local}</dd></div>
      <div className="pitch-resultado"><dt>{pitch.painel.analise}</dt><dd><Simbolo categoria={captura.categoria} />{categoria.resultado}</dd></div>
    </dl>
  );
}

export function PainelPitch({ filtro, captura, mudarFiltro, selecionar }: PainelPitchProps) {
  const visiveis = ocorrencias.filter((ocorrencia) => filtro === "todas" || ocorrencia.categoria === filtro);

  return (
    <article className="pitch-painel" aria-label={pitch.painel.titulo}>
      <header><h2>{pitch.painel.titulo}</h2><span>{pitch.simulacao}</span></header>
      <div className="pitch-filtros" role="group" aria-label={pitch.painel.filtrar}>
        {filtros.map((opcao) => (
          <button key={opcao} type="button" aria-pressed={filtro === opcao} onClick={() => mudarFiltro(opcao)}>
            {opcao !== "todas" && <Simbolo categoria={opcao} />}
            {pitch.painel.categorias[opcao].filtro}
          </button>
        ))}
      </div>
      <div className="pitch-painel__conteudo">
        <div className="pitch-mapa" role="group" aria-label={pitch.painel.mapa}>
          <MalhaUrbana />
          {visiveis.map((ocorrencia) => (
            <button
              className="pitch-ponto"
              key={ocorrencia.id}
              type="button"
              aria-pressed={ocorrencia.id === captura.id}
              aria-label={`${ocorrencia.id}, ${pitch.painel.categorias[ocorrencia.categoria].resultado}`}
              onClick={() => selecionar(ocorrencia.id)}
              style={{ left: `${ocorrencia.x}%`, top: `${ocorrencia.y}%` }}
            >
              <Simbolo categoria={ocorrencia.categoria} />
              {ocorrencia.id === captura.id && <span className="pitch-ponto__id" aria-hidden="true">{ocorrencia.id}</span>}
            </button>
          ))}
        </div>
        <div className="pitch-detalhe" aria-live="polite" aria-atomic="true">
          <h3>{pitch.painel.detalhe}</h3>
          <strong>{captura.id}</strong>
          <DadosPitch captura={captura} />
        </div>
      </div>
    </article>
  );
}
