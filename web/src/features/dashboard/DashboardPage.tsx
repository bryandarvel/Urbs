import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Categoria, PontoMapa } from "../../shared/contracts/urbs";
import { ehErroApi } from "../../shared/contracts/urbs";
import { api, dadosSimulados } from "../../shared/api/client";
import { useSessao } from "../../shared/auth/sessao";
import { formatarHorario } from "../../shared/horario";
import { rotuloCaptura, textoCategorias } from "../../shared/rotulos";
import { Estado } from "../../shared/ui/Estado";
import { CapturaRegistro } from "../capturas/CapturaPage";
import { agregar, contar, type AreaMapa } from "./agregar";
import { CapturasPorDia } from "./CapturasPorDia";
import { formaCategoria, MapaConsulta, SimboloMapa } from "./MapaConsulta";
import { PastaProcessamento } from "./PastaProcessamento";
import "./dashboard.css";

const opcoes = [
  { id: "buraco", titulo: "Buracos", indicador: "Com indício de buraco", forma: "buraco" },
  { id: "descarte_irregular", titulo: "Descarte irregular", indicador: "Com indício de descarte irregular", forma: "descarte" },
] as const;

export function DashboardPage() {
  const { accessToken, expirar } = useSessao();
  const [pontos, setPontos] = useState<PontoMapa[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [area, setArea] = useState<AreaMapa | null>(null);
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [revisao, setRevisao] = useState(0);
  const [aviso, setAviso] = useState("");
  const origemFoco = useRef<HTMLElement | null>(null);
  const fecharRef = useRef<HTMLButtonElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const linhaSelecionada = useRef<HTMLButtonElement>(null);
  const periodoInvalido = Boolean(inicio && fim && inicio > fim);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro(null);
    setAviso("");
    if (!accessToken) {
      setPontos(null);
      setSelecionadoId(null);
      setErro("Entre com o perfil de consulta para abrir o mapa.");
      setCarregando(false);
      return;
    }

    api.obterMapa("todas", accessToken)
      .then((dados) => {
        if (!ativo) return;
        setPontos(dados);
        if (revisao > 0) setAviso("Levantamento atualizado.");
      })
      .catch((falha: unknown) => {
        if (!ativo) return;
        if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
          expirar();
          return;
        }
        if (ehErroApi(falha) && falha.tipo === "acesso_negado") {
          setPontos(null);
          setSelecionadoId(null);
          setErro("Esta conta não tem permissão para consultar o mapa.");
          return;
        }
        setErro(ehErroApi(falha) && "mensagem" in falha ? falha.mensagem : "Não foi possível carregar as capturas.");
      }).finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [accessToken, expirar, revisao]);

  const visiveis = useMemo(() => pontos && !periodoInvalido ? agregar(pontos, categorias, inicio, fim, area) : [],
    [pontos, periodoInvalido, categorias, inicio, fim, area]);
  const { porCategoria, porDia } = useMemo(() => contar(visiveis), [visiveis]);
  const selecionado = visiveis.find((ponto) => ponto.capturaId === selecionadoId);
  const selecionadoVisivel = selecionado?.capturaId;
  const temContagem = pontos !== null && !periodoInvalido;
  const filtrosAtivos = Boolean(inicio || fim || categorias.length || area);

  useEffect(() => {
    if (!selecionadoVisivel) return;
    const lista = listaRef.current;
    const linha = linhaSelecionada.current;
    if (lista && linha) {
      const area = lista.getBoundingClientRect();
      const item = linha.getBoundingClientRect();
      if (item.top < area.top) lista.scrollTop += item.top - area.top;
      else if (item.bottom > area.bottom) lista.scrollTop += item.bottom - area.bottom;
    }
    fecharRef.current?.focus({ preventScroll: window.matchMedia("(min-width: 921px)").matches });
  }, [selecionadoVisivel]);

  useEffect(() => {
    if (pontos && selecionadoId && !selecionadoVisivel) {
      setSelecionadoId(null);
      setAviso("A captura selecionada saiu do recorte.");
    }
  }, [pontos, selecionadoId, selecionadoVisivel]);

  function abrir(id: string, origem: HTMLElement | null) {
    origemFoco.current = origem;
    if (id === selecionadoId) fecharRef.current?.focus({ preventScroll: true });
    else setSelecionadoId(id);
  }

  function fechar() {
    setSelecionadoId(null);
    requestAnimationFrame(() => origemFoco.current?.focus({ preventScroll: true }));
  }

  function atualizar() {
    setRevisao((valor) => valor + 1);
  }

  return (
    <section className="levantamento" aria-labelledby="levantamento-titulo" onKeyDown={(evento) => {
      if (evento.key === "Escape" && selecionado) {
        evento.preventDefault();
        fechar();
      }
    }}>
      <header className="levantamento-cabecalho" id="visao-geral" tabIndex={-1}>
        <h1 id="levantamento-titulo">Levantamento urbano</h1>
        {dadosSimulados && <span>Dados simulados</span>}
        {!dadosSimulados && visiveis.some(({ origem }) => origem === "simulada") && <span>Inclui análises simuladas</span>}
      </header>

      <div className="levantamento-filtros">
        <fieldset>
          <legend>{inicio || fim ? "Período" : "Período · Todos os dias"}</legend>
          <div className="levantamento-periodo">
            <label>De<input type="date" value={inicio} onChange={(evento) => setInicio(evento.target.value)} /></label>
            <label>Até<input type="date" value={fim} onChange={(evento) => setFim(evento.target.value)} /></label>
          </div>
        </fieldset>
        <fieldset>
          <legend>Categorias</legend>
          <div className="levantamento-categorias">
            <button type="button" aria-pressed={!categorias.length} onClick={() => setCategorias([])}>Todas</button>
            {opcoes.map(({ id, titulo, forma }) => (
              <button key={id} type="button" aria-pressed={categorias.includes(id)} onClick={() => {
                setCategorias((atuais) => atuais.includes(id) ? atuais.filter((item) => item !== id) : [...atuais, id]);
              }}><SimboloMapa forma={forma} />{titulo}</button>
            ))}
          </div>
        </fieldset>
        <div className="levantamento-comandos">
          {filtrosAtivos && <button className="botao-secundario" type="button" onClick={() => {
            setCategorias([]);
            setInicio("");
            setFim("");
            setArea(null);
          }}>Limpar filtros</button>}
          <button className="botao-secundario" type="button" onClick={atualizar} disabled={carregando}>Atualizar</button>
        </div>
      </div>

      {periodoInvalido && <Estado tipo="erro" titulo="A data inicial deve ser anterior ou igual à data final." />}
      {erro && <Estado tipo="erro" titulo={erro} detalhe={pontos
        ? "Exibindo a última consulta. Use Atualizar para tentar novamente."
        : "Use Atualizar para tentar novamente."} />}
      {carregando && <Estado tipo="carregando" titulo="Carregando as capturas." />}
      <div className="levantamento-sr" role="status">{aviso}</div>

      <dl className="levantamento-totais" aria-label="Indicadores do recorte selecionado"
        aria-describedby="levantamento-totais-nota">
        <div>
          <dt><SimboloMapa forma="total" />Capturas com indícios</dt>
          <dd>{temContagem ? visiveis.length : "—"}</dd>
        </div>
        {opcoes.map(({ id, indicador, forma }) => (
          <div key={id}>
            <dt><SimboloMapa forma={forma} />{indicador}</dt>
            <dd>{temContagem ? porCategoria[id] : "—"}</dd>
          </div>
        ))}
      </dl>
      <p className="levantamento-totais-nota" id="levantamento-totais-nota">Uma captura pode contar nas duas categorias.</p>

      <div className="levantamento-layout">
        <MapaConsulta pontos={visiveis} universo={pontos} selecionado={selecionado}
          area={area} aplicarArea={setArea} abrir={abrir} />

        <aside className="levantamento-lateral" aria-label="Capturas do levantamento">
          <section className="levantamento-registros" aria-labelledby="levantamento-capturas-titulo">
            <header>
              <h2 id="levantamento-capturas-titulo">Capturas</h2>
              {temContagem && <span>{visiveis.length} {visiveis.length === 1 ? "registro" : "registros"}</span>}
            </header>
            {temContagem && !visiveis.length && <p className="levantamento-vazio" role="status">
              Nenhuma captura com indícios neste recorte.
            </p>}
            {visiveis.length > 0 && <ul className="levantamento-lista" ref={listaRef}>
              {visiveis.map((ponto) => (
                <li key={ponto.capturaId}>
                  <button type="button" ref={ponto === selecionado ? linhaSelecionada : null} aria-pressed={ponto === selecionado}
                    aria-controls={ponto === selecionado ? "levantamento-detalhe" : undefined}
                    onClick={(evento) => abrir(ponto.capturaId, evento.currentTarget)}>
                    <SimboloMapa forma={formaCategoria(ponto.categorias)} />
                    <span>
                      <strong>{rotuloCaptura(ponto.capturaId)}</strong>
                      <span>{textoCategorias(ponto.categorias)}</span>
                      <time dateTime={ponto.capturadoEm}>{formatarHorario(ponto.capturadoEm)}</time>
                    </span>
                    <span className="levantamento-linha-marca" aria-hidden="true">{ponto === selecionado ? "✓" : "›"}</span>
                  </button>
                </li>
              ))}
            </ul>}
          </section>

          {selecionado && <section className="levantamento-detalhe" id="levantamento-detalhe" aria-labelledby="levantamento-detalhe-titulo">
            <header>
              <h2 id="levantamento-detalhe-titulo">Detalhe da captura</h2>
              <button ref={fecharRef} className="botao-secundario" type="button" onClick={fechar}>Fechar detalhe</button>
            </header>
            <div className="levantamento-detalhe-corpo" role="group" aria-label="Dados da captura" tabIndex={0} key={selecionado.capturaId}>
              <CapturaRegistro capturaId={selecionado.capturaId} compacto />
              <Link className="levantamento-link" to={`/capturas/${encodeURIComponent(selecionado.capturaId)}`}>Abrir captura em página própria</Link>
            </div>
          </section>}
        </aside>
      </div>

      <CapturasPorDia dias={porDia} inicio={inicio} fim={fim} />
      <PastaProcessamento />
    </section>
  );
}
