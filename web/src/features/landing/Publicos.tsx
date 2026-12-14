import { Palavras } from "./Palavras";
import "./publicos.css";

const publicos = [
  {
    nome: "Equipes de campo",
    titulo: "Menos registros soltos. Mais contexto.",
    descricao: "Registre a ocorrência no local e mantenha foto, horário e localização juntos, do aparelho ao envio.",
    beneficios: [
      "Capture fotos com a posição e a precisão informadas pelo aparelho.",
      "Revise as capturas guardadas neste navegador antes de enviar.",
      "Envie o lote quando tiver conexão e acompanhe a análise das suas capturas.",
    ],
    atalho: "#como-funciona",
    acao: "Conhecer o fluxo de coleta",
  },
  {
    nome: "Gestores e equipes de planejamento",
    titulo: "Do ponto no mapa à próxima decisão.",
    descricao: "Consulte os indícios registrados no território e use as evidências para apoiar a triagem e o planejamento da manutenção urbana.",
    beneficios: [
      "Explore as capturas com indícios no mapa e confira seus detalhes.",
      "Filtre por categoria, período e área para entender o recorte.",
      "Compare contagens e confira as evidências antes de decidir onde agir.",
    ],
    atalho: "#demonstracao",
    acao: "Explorar a demonstração",
  },
] as const;

export function Publicos() {
  return (
    <section className="pitch-publicos pitch-largura" id="para-quem" aria-labelledby="pitch-publicos-titulo">
      <header className="pitch-publicos__cabecalho">
        <p className="pitch-publicos__sobretitulo">Na rua e na gestão</p>
        <h2 id="pitch-publicos-titulo" data-animar="desfoque"><span>Para quem é o Urbs?</span></h2>
        <p className="pitch-publicos__intro" data-animar="palavras"><Palavras texto="Para quem registra a cidade de perto e para quem precisa enxergar o território para planejar." /></p>
      </header>
      <div className="pitch-publicos__grade">
        {publicos.map((publico, indice) => (
          <article className="pitch-publicos__publico" key={publico.nome}>
            <p className="pitch-publicos__perfil"><span aria-hidden="true">0{indice + 1}</span>{publico.nome}</p>
            <h3 data-animar="palavras"><Palavras texto={publico.titulo} /></h3>
            <p className="pitch-publicos__descricao">{publico.descricao}</p>
            <ul>{publico.beneficios.map((beneficio) => <li key={beneficio}>{beneficio}</li>)}</ul>
            <a className="pitch-publicos__link" href={publico.atalho}>{publico.acao}<span aria-hidden="true">↗</span></a>
          </article>
        ))}
      </div>
    </section>
  );
}
