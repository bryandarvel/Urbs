import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { categoriasDemo, dataDemo, recortarDemo, type CategoriaDemo } from "./demonstracaoDados";
import { Palavras } from "./Palavras";
import "./demonstracao.css";

const MapaDemonstracao = lazy(() => import("./MapaDemonstracao"));

export function Demonstracao() {
  const area = useRef<HTMLElement>(null);
  const [carregarMapa, setCarregarMapa] = useState(false);
  const [categoria, setCategoria] = useState<CategoriaDemo | "todas">("todas");
  const [inicio, setInicio] = useState("2026-12-01");
  const [fim, setFim] = useState("2026-12-10");
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const periodoInvalido = Boolean(inicio && fim && inicio > fim);
  const { registros, buracos, descartes } = useMemo(() => recortarDemo(categoria, inicio, fim), [categoria, inicio, fim]);
  const registroAtual = registros.find(({ id }) => id === selecionado);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) { setCarregarMapa(true); return; }
    const observador = new IntersectionObserver(([entrada]) => {
      if (entrada.isIntersecting) { setCarregarMapa(true); observador.disconnect(); }
    }, { rootMargin: "240px" });
    if (area.current) observador.observe(area.current);
    return () => observador.disconnect();
  }, []);

  return (
    <section ref={area} className="pitch-demo pitch-largura" id="demonstracao" aria-labelledby="pitch-demo-titulo">
      <header className="pitch-demo__cabecalho">
        <div><p className="pitch-demo__sobretitulo">Demonstração</p><h2 id="pitch-demo-titulo" data-animar="desfoque"><span>Do registro à visão do território.</span></h2></div>
        <span className="pitch-demo__selo">Dados simulados</span>
      </header>
      <p className="pitch-demo__intro" data-animar="palavras"><Palavras texto="Explore um exemplo em Curitiba: filtre o período e as categorias para ver como o mapa e os indicadores acompanham o recorte." /></p>
      <div className="pitch-demo__painel">
        <div className="pitch-demo__filtros">
          <fieldset><legend>Categoria</legend><div className="pitch-demo__categorias">
            {(["todas", "buraco", "descarte"] as const).map((valor) => (
              <button key={valor} type="button" aria-pressed={categoria === valor} onClick={() => setCategoria(valor)}>
                {valor === "todas" ? "Todas" : categoriasDemo[valor]}
              </button>
            ))}
          </div></fieldset>
          <label>De<input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} /></label>
          <label>Até<input type="date" value={fim} onChange={(e) => setFim(e.target.value)} /></label>
          <button className="pitch-demo__limpar" type="button" onClick={() => {
            setCategoria("todas"); setInicio("2026-12-01"); setFim("2026-12-10"); setSelecionado(null);
          }}>Restaurar exemplo</button>
        </div>
        {periodoInvalido && <p className="pitch-demo__erro" role="alert">A data inicial deve ser anterior ou igual à data final.</p>}
        <div className="pitch-demo__resultados">
          <dl className="pitch-demo__indicadores" aria-label="Indicadores simulados do recorte">
            <div><dt>Capturas com indícios</dt><dd>{periodoInvalido ? "—" : registros.length}</dd></div>
            <div><dt>Com indício de buraco</dt><dd>{periodoInvalido ? "—" : buracos}</dd></div>
            <div><dt>Com indício de descarte</dt><dd>{periodoInvalido ? "—" : descartes}</dd></div>
          </dl>
          <p className="pitch-demo__nota">Uma captura com as duas categorias conta uma vez no total e uma em cada categoria.</p>
        </div>
        <div className="pitch-demo__conteudo">
          <div>
            {carregarMapa ? <Suspense fallback={<div className="pitch-demo__carregando" role="status">Carregando mapa de demonstração…</div>}>
              <MapaDemonstracao registros={registros} selecionado={registroAtual?.id ?? null} selecionar={setSelecionado} />
            </Suspense> : <div className="pitch-demo__carregando">Mapa de demonstração</div>}
            <ul className="pitch-demo__legenda" aria-label="Legenda do mapa">
              <li><i className="pitch-demo__ponto" />Buraco</li>
              <li><i className="pitch-demo__ponto pitch-demo__ponto--descarte" />Descarte irregular</li>
              <li><i className="pitch-demo__ponto pitch-demo__ponto--ambas" />Ambas</li>
            </ul>
          </div>
          <aside className="pitch-demo__registros" aria-label="Registros simulados">
            <h3>Registros do recorte</h3>
            <p role="status">{periodoInvalido ? "Confira o período informado." : `${registros.length} capturas simuladas encontradas.`}</p>
            {!registros.length && !periodoInvalido && <p>Nenhuma captura neste recorte. Experimente outra categoria ou período.</p>}
            <ul>{registros.map((registro) => <li key={registro.id}>
              <button type="button" aria-pressed={registroAtual?.id === registro.id} onClick={() => setSelecionado(registro.id)}>
                <strong>Registro {registro.id}<small>{dataDemo(registro.data)}</small></strong>
                <span>{registro.categorias.map((c) => categoriasDemo[c]).join(" · ")}</span>
              </button>
            </li>)}</ul>
            {registroAtual && <div className="pitch-demo__detalhe" role="status">
              <strong>Registro {registroAtual.id} · simulado</strong>
              <p>{dataDemo(registroAtual.data)} · {registroAtual.categorias.map((c) => categoriasDemo[c]).join(" e ")}</p>
              <p>Coordenadas fictícias: {registroAtual.latitude.toFixed(3)}, {registroAtual.longitude.toFixed(3)}</p>
            </div>}
          </aside>
        </div>
      </div>
      <p className="pitch-demo__nota">Todos os registros, posições e classificações desta demonstração são fictícios. Não representam ocorrências verificadas nem resultados de um modelo de visão. Capturas diferentes podem retratar o mesmo problema.</p>
    </section>
  );
}
