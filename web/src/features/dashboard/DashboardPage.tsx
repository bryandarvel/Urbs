import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import "leaflet/dist/leaflet.css";
import type { FiltroCategoria, Indicadores, PontoMapa } from "../../shared/contracts/urbs";
import { ehErroApi } from "../../shared/contracts/urbs";
import { api, dadosSimulados } from "../../shared/api/client";
import { useSessao } from "../../shared/auth/sessao";
import { rotuloCategoria, textoCategorias } from "../../shared/rotulos";
import { AvisoSimulado, Estado } from "../../shared/ui/Estado";
import { agregar } from "./agregar";

const icone = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const filtros: { id: FiltroCategoria; rotulo: string }[] = [
  { id: "todas", rotulo: "Todas" },
  { id: "buraco", rotulo: rotuloCategoria.buraco },
  { id: "descarte_irregular", rotulo: rotuloCategoria.descarte_irregular },
];

function AjustarVista({ pontos }: { pontos: PontoMapa[] }) {
  const mapa = useMap();
  useEffect(() => {
    if (pontos.length === 0) {
      mapa.setView([-25.43, -49.27], 12);
      return;
    }
    const limites = L.latLngBounds(pontos.map((ponto) => [ponto.latitude, ponto.longitude]));
    mapa.fitBounds(limites.pad(0.4), { maxZoom: 16 });
  }, [mapa, pontos]);
  return null;
}

export function DashboardPage() {
  const { accessToken, expirar } = useSessao();
  const [pontos, setPontos] = useState<PontoMapa[] | null>(null);
  const [indicadores, setIndicadores] = useState<Indicadores | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroCategoria>("todas");

  useEffect(() => {
    let ativo = true;
    setPontos(null);
    setErro(null);
    if (!accessToken) {
      setErro("Entre com o perfil de consulta para abrir o dashboard.");
      return () => { ativo = false; };
    }

    Promise.all([api.obterMapa(filtro, accessToken), api.obterIndicadores(accessToken)])
      .then(([dadosMapa, dadosIndicadores]) => {
        if (!ativo) return;
        setPontos(dadosMapa);
        setIndicadores(dadosIndicadores);
      })
      .catch((falha: unknown) => {
        if (!ativo) return;
        if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
          expirar();
          return;
        }
        setErro(ehErroApi(falha) && falha.tipo === "acesso_negado"
          ? "Esta conta não tem permissão para consultar o dashboard."
          : ehErroApi(falha) && "mensagem" in falha
            ? falha.mensagem
            : "Não foi possível carregar o mapa e os indicadores.");
      });
    return () => { ativo = false; };
  }, [accessToken, expirar, filtro]);

  const visiveis = pontos ? agregar(pontos, filtro) : null;
  const incluiSimulados = dadosSimulados
    || (indicadores?.capturasSimuladas ?? 0) > 0
    || (pontos?.some((ponto) => ponto.origem === "simulada") ?? false);

  return (
    <section className="dashboard-page">
      <header className="tela-cabecalho dashboard-cabecalho">
        <div>
          <p className="tela-eyebrow">Área de consulta</p>
          <h1>Mapa e indicadores</h1>
          <p>Acompanhe as capturas com indícios e explore os resultados por categoria.</p>
        </div>
        <span className="dashboard-selo">Equipe consultora</span>
      </header>
      {incluiSimulados ? <AvisoSimulado>Os pontos simulados estão identificados na origem do registro.</AvisoSimulado> : null}
      {erro ? <Estado tipo="erro" titulo={erro} /> : null}
      {(pontos === null || indicadores === null) && !erro
        ? <Estado tipo="carregando" titulo="Carregando capturas com indícios." />
        : null}

      {visiveis && indicadores ? (
        <>
          <div className="filtros" role="group" aria-label="Filtrar categorias do mapa">
            {filtros.map((item) => (
              <button
                key={item.id}
                className="botao-secundario"
                type="button"
                aria-pressed={filtro === item.id}
                onClick={() => setFiltro(item.id)}
              >
                {item.rotulo}
              </button>
            ))}
          </div>

          <div className="indicadores dashboard-indicadores" aria-label="Totais gerais de capturas com indícios">
            <article className="dashboard-metrica dashboard-metrica--principal">
              <span>Total de capturas com indícios</span>
              <strong>{indicadores.totalCapturasComIndicios}</strong>
              <small>Capturas únicas</small>
            </article>
            <article className="dashboard-metrica">
              <span>Buraco</span>
              <strong>{indicadores.porCategoria.buraco}</strong>
              <small>Com indício detectado</small>
            </article>
            <article className="dashboard-metrica">
              <span>Descarte irregular</span>
              <strong>{indicadores.porCategoria.descarte_irregular}</strong>
              <small>Com indício detectado</small>
            </article>
          </div>

          {visiveis.length === 0 ? <Estado tipo="vazio" titulo="Nenhuma captura com indícios neste filtro." /> : null}

          <section className="dashboard-mapa-painel" aria-labelledby="dashboard-mapa-titulo">
            <div className="dashboard-subcabecalho">
              <div>
                <p className="tela-eyebrow">Visão territorial</p>
                <h2 id="dashboard-mapa-titulo">Capturas no mapa</h2>
              </div>
              <span>{visiveis.length} {visiveis.length === 1 ? "ponto" : "pontos"}</span>
            </div>
            <MapContainer className="mapa" center={[-25.43, -49.27]} zoom={12} scrollWheelZoom={false}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <AjustarVista pontos={visiveis} />
              {visiveis.map((ponto) => (
                <Marker key={ponto.capturaId} position={[ponto.latitude, ponto.longitude]} icon={icone}>
                  <Popup>
                    <strong>{textoCategorias(ponto.categorias)}</strong>
                    <br />
                    Origem: {ponto.origem === "simulada" ? "Simulada" : "Modelo"}
                    <br />
                    <Link to={`/capturas/${encodeURIComponent(ponto.capturaId)}`}>Ver captura</Link>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </section>

          <h2 className="dashboard-lista-titulo">Capturas neste filtro</h2>
          {visiveis.length === 0 ? <p>Nenhum ponto para listar.</p> : (
            <ul className="lista">
              {visiveis.map((ponto) => (
                <li key={ponto.capturaId}>
                  <Link to={`/capturas/${encodeURIComponent(ponto.capturaId)}`}>
                    <strong>{textoCategorias(ponto.categorias)}</strong>
                    <p className="meta">{ponto.capturaId} · {new Date(ponto.capturadoEm).toLocaleString("pt-BR")}</p>
                    <p className="meta">Origem: {ponto.origem === "simulada" ? "Simulada" : "Modelo"}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </section>
  );
}
