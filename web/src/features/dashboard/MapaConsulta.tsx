import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, Rectangle, ScaleControl, TileLayer, Tooltip, ZoomControl, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Categoria, PontoMapa } from "../../shared/contracts/urbs";
import { formatarHorario } from "../../shared/horario";
import { rotuloCaptura, textoCategorias } from "../../shared/rotulos";
import type { AreaMapa } from "./agregar";

const centro: [number, number] = [-25.43, -49.27];
const controles = { animate: false, padding: L.point(44, 44) };

type FormaMapa = "buraco" | "descarte" | "ambos" | "total";

export function formaCategoria(categorias: Categoria[]): FormaMapa {
  return categorias.includes("buraco") && categorias.includes("descarte_irregular")
    ? "ambos" : categorias.includes("buraco") ? "buraco" : "descarte";
}

function classeSimbolo(forma: FormaMapa) {
  return `levantamento-simbolo levantamento-simbolo--${forma}`;
}

export function SimboloMapa({ forma }: { forma: FormaMapa }) {
  return <span className={classeSimbolo(forma)} aria-hidden="true" />;
}

function enquadrar(mapa: L.Map, pontos: PontoMapa[]) {
  if (pontos.length) {
    mapa.fitBounds(L.latLngBounds(pontos.map(({ latitude, longitude }) => [latitude, longitude])), {
      ...controles, maxZoom: 16,
    });
  }
}

function VistaMapa({ universo }: { universo: PontoMapa[] | null }) {
  const mapa = useMap();
  const vistaInicial = useRef(false);

  useEffect(() => {
    const observador = new ResizeObserver(() => mapa.invalidateSize({ pan: false, debounceMoveend: true }));
    observador.observe(mapa.getContainer());
    return () => observador.disconnect();
  }, [mapa]);

  useEffect(() => {
    if (vistaInicial.current || !universo?.length) return;
    vistaInicial.current = true;
    enquadrar(mapa, universo);
  }, [mapa, universo]);

  return null;
}

function Pino({ ponto, ativo, abrir }: {
  ponto: PontoMapa;
  ativo: boolean;
  abrir: (id: string, origem: HTMLElement | null) => void;
}) {
  const ref = useRef<L.Marker>(null);
  const forma = formaCategoria(ponto.categorias);
  const titulo = `${rotuloCaptura(ponto.capturaId)}: ${textoCategorias(ponto.categorias)}`;
  const icone = useMemo(() => {
    const largura = forma === "ambos" ? 62 : 44;
    return L.divIcon({
      className: "levantamento-pino",
      html: `<span class="${classeSimbolo(forma)}" aria-hidden="true"></span><span class="levantamento-pino-marca" aria-hidden="true">✓</span>`,
      iconSize: [largura, 44],
      iconAnchor: [largura / 2, 22],
    });
  }, [forma]);

  useEffect(() => {
    const elemento = ref.current?.getElement();
    if (!elemento) return;
    elemento.setAttribute("role", "button");
    elemento.setAttribute("aria-label", titulo);
    elemento.setAttribute("aria-pressed", String(ativo));
    const acionar = (evento: KeyboardEvent) => {
      if (evento.key === " " || evento.key === "Enter") {
        evento.preventDefault();
        evento.stopPropagation();
        if (!evento.repeat) abrir(ponto.capturaId, elemento);
      }
    };
    elemento.addEventListener("keydown", acionar);
    return () => elemento.removeEventListener("keydown", acionar);
  }, [abrir, ativo, icone, ponto.capturaId, titulo]);

  return (
    <Marker
      ref={ref}
      position={[ponto.latitude, ponto.longitude]}
      icon={icone}
      autoPanOnFocus={false}
      zIndexOffset={ativo ? 1000 : 0}
      eventHandlers={{ click: () => abrir(ponto.capturaId, ref.current?.getElement() ?? null) }}
    >
      <Tooltip>{titulo}<br />{formatarHorario(ponto.capturadoEm)}</Tooltip>
    </Marker>
  );
}

export function MapaConsulta({ pontos, universo, selecionado, area, aplicarArea, abrir }: {
  pontos: PontoMapa[];
  universo: PontoMapa[] | null;
  selecionado?: PontoMapa;
  area: AreaMapa | null;
  aplicarArea: (area: AreaMapa | null) => void;
  abrir: (id: string, origem: HTMLElement | null) => void;
}) {
  const mapa = useRef<L.Map>(null);
  const falhouNoCiclo = useRef(false);
  const [falhaBase, setFalhaBase] = useState(false);

  function pesquisarAqui() {
    const limites = mapa.current?.getBounds();
    if (!limites) return;
    aplicarArea({
      sul: limites.getSouth(), oeste: limites.getWest(),
      norte: limites.getNorth(), leste: limites.getEast(),
    });
  }

  function mostrarNoMapa() {
    if (!mapa.current) return;
    if (selecionado) {
      mapa.current.panInside([selecionado.latitude, selecionado.longitude], controles);
    } else {
      enquadrar(mapa.current, pontos);
    }
  }

  return (
    <section className="levantamento-mapa" id="mapa" tabIndex={-1} aria-label="Mapa das capturas">
      <header className="levantamento-mapa-barra">
        <div>
          <h2>Mapa das capturas</h2>
          <p aria-live="polite">{area ? "Área do mapa aplicada" : "Toda a área do levantamento"}</p>
        </div>
        <div className="levantamento-mapa-acoes">
          {area && <button className="botao-secundario" type="button" onClick={() => aplicarArea(null)}>Remover recorte de área</button>}
          <button className="botao-secundario" type="button" disabled={!pontos.length} onClick={mostrarNoMapa}>
            {selecionado ? "Mostrar no mapa" : "Enquadrar capturas"}
          </button>
          <button className="botao-secundario" type="button" onClick={pesquisarAqui}>Pesquisar nesta área</button>
        </div>
      </header>
      <div className="levantamento-mapa-corpo">
        <MapContainer ref={mapa} center={centro} zoom={12} scrollWheelZoom={false} zoomControl={false}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{
              loading: () => { falhouNoCiclo.current = false; },
              tileerror: () => { falhouNoCiclo.current = true; setFalhaBase(true); },
              load: () => { if (!falhouNoCiclo.current) setFalhaBase(false); },
            }}
          />
          <ScaleControl position="bottomleft" imperial={false} />
          <ZoomControl position="topleft" zoomInTitle="Ampliar mapa (+)" zoomOutTitle="Reduzir mapa (−)" />
          <VistaMapa universo={universo} />
          {area && <Rectangle
            bounds={[[area.sul, area.oeste], [area.norte, area.leste]]}
            pathOptions={{ color: "#abb7ff", fill: false, dashArray: "6 5", interactive: false, weight: 2 }}
          />}
          {pontos.map((ponto) => (
            <Pino key={ponto.capturaId} ponto={ponto} ativo={selecionado?.capturaId === ponto.capturaId} abrir={abrir} />
          ))}
        </MapContainer>
        <div className="levantamento-legenda">
          <span><SimboloMapa forma="buraco" />Buraco</span>
          <span><SimboloMapa forma="descarte" />Descarte irregular</span>
          <span><SimboloMapa forma="ambos" />Ambos os indícios</span>
        </div>
      </div>
      {falhaBase && <p className="levantamento-mapa-aviso" role="status">Mapa base indisponível. Os pontos e a lista continuam disponíveis.</p>}
    </section>
  );
}
