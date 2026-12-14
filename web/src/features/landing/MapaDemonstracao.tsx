import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip, ZoomControl, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { categoriasDemo, type RegistroDemo } from "./demonstracaoDados";

function Enquadrar({ registros }: { registros: RegistroDemo[] }) {
  const mapa = useMap();
  useEffect(() => {
    if (registros.length) mapa.fitBounds(registros.map((r) => [r.latitude, r.longitude]), {
      padding: [36, 36], maxZoom: 15, animate: false,
    });
  }, [mapa, registros]);
  return null;
}

export default function MapaDemonstracao({ registros, selecionado, selecionar }: {
  registros: RegistroDemo[];
  selecionado: string | null;
  selecionar: (id: string) => void;
}) {
  const [falhaBase, setFalhaBase] = useState(false);
  return (
    <div className="pitch-demo__mapa" aria-label="Mapa de registros fictícios em Curitiba">
      <MapContainer center={[-25.429, -49.274]} zoom={13} scrollWheelZoom={false} zoomControl={false}>
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          eventHandlers={{ tileerror: () => setFalhaBase(true) }} />
        <ZoomControl zoomInTitle="Ampliar mapa" zoomOutTitle="Reduzir mapa" />
        <Enquadrar registros={registros} />
        {registros.map((registro) => (
          <CircleMarker key={registro.id} center={[registro.latitude, registro.longitude]}
            radius={selecionado === registro.id ? 12 : 8}
            pathOptions={{
              color: selecionado === registro.id ? "#ffffff" : "#0a0d12",
              weight: selecionado === registro.id ? 3 : 2,
              fillColor: registro.categorias.length === 2 ? "#c2a2ff" : registro.categorias[0] === "buraco" ? "#729cff" : "#67d9bc",
              fillOpacity: 1,
            }} eventHandlers={{ click: () => selecionar(registro.id) }}>
            <Tooltip>Registro simulado {registro.id} · {registro.categorias.map((c) => categoriasDemo[c]).join(" e ")}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
      {falhaBase && <p className="pitch-demo__aviso" role="status">Mapa base indisponível. Os pontos e a lista de registros continuam disponíveis.</p>}
    </div>
  );
}
