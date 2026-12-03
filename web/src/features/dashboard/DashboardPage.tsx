import { useEffect, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import "leaflet/dist/leaflet.css";
import type { FiltroCategoria, PontoMapa } from "../../shared/contracts/urbs";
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
  const { expirar } = useSessao();
  const [pontos, setPontos] = useState<PontoMapa[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroCategoria>("todas");

  useEffect(() => {
    let ativo = true;
    api.obterMapa()
      .then((resposta) => {
        if (ativo) setPontos(resposta.pontos);
      })
      .catch((falha: unknown) => {
        if (!ativo) return;
        if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
          expirar();
          return;
        }
        setErro("Não foi possível carregar o mapa.");
      });
    return () => {
      ativo = false;
    };
  }, [expirar]);

  const visao = pontos ? agregar(pontos, filtro) : null;

  return (
    <section>
      <h1>Mapa e indicadores</h1>
      {dadosSimulados ? <AvisoSimulado /> : null}
      {erro ? <Estado tipo="erro" titulo={erro} /> : null}
      {pontos === null && !erro ? <Estado tipo="carregando" titulo="Carregando as capturas confirmadas." /> : null}

      {visao ? (
        <>
          <div className="filtros" role="group" aria-label="Filtrar categorias">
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

          <div className="indicadores">
            <article>
              <span>Buraco</span>
              <strong>{visao.indicadores.buraco}</strong>
            </article>
            <article>
              <span>Descarte irregular</span>
              <strong>{visao.indicadores.descarteIrregular}</strong>
            </article>
          </div>

          {visao.pontos.length === 0 ? (
            <Estado tipo="vazio" titulo="Nenhuma captura confirmada neste filtro." />
          ) : null}

          <MapContainer className="mapa" center={[-25.43, -49.27]} zoom={12} scrollWheelZoom={false}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <AjustarVista pontos={visao.pontos} />
            {visao.pontos.map((ponto) => (
              <Marker key={ponto.capturaId} position={[ponto.latitude, ponto.longitude]} icon={icone}>
                <Popup>
                  {ponto.capturaId}: {textoCategorias(ponto.categorias)}
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          <h2>Capturas neste filtro</h2>
          {visao.pontos.length === 0 ? (
            <p>Nenhum ponto para listar.</p>
          ) : (
            <ul className="lista">
              {visao.pontos.map((ponto) => (
                <li key={ponto.capturaId} className="cartao">
                  <strong>{ponto.capturaId}</strong>
                  <p className="meta">{textoCategorias(ponto.categorias)}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </section>
  );
}
