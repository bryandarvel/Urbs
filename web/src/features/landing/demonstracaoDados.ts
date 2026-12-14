export type CategoriaDemo = "buraco" | "descarte";
export type RegistroDemo = {
  id: string;
  data: string;
  latitude: number;
  longitude: number;
  categorias: CategoriaDemo[];
};

export const categoriasDemo: Record<CategoriaDemo, string> = {
  buraco: "Buraco",
  descarte: "Descarte irregular",
};

// Posições e classificações fictícias; não representam ocorrências verificadas.
export const registrosDemo: RegistroDemo[] = [
  { id: "01", data: "2026-12-01", latitude: -25.429, longitude: -49.274, categorias: ["buraco"] },
  { id: "02", data: "2026-12-02", latitude: -25.425, longitude: -49.267, categorias: ["descarte"] },
  { id: "03", data: "2026-12-03", latitude: -25.433, longitude: -49.269, categorias: ["buraco", "descarte"] },
  { id: "04", data: "2026-12-05", latitude: -25.437, longitude: -49.28, categorias: ["buraco"] },
  { id: "05", data: "2026-12-06", latitude: -25.421, longitude: -49.278, categorias: ["descarte"] },
  { id: "06", data: "2026-12-08", latitude: -25.431, longitude: -49.286, categorias: ["buraco", "descarte"] },
  { id: "07", data: "2026-12-09", latitude: -25.419, longitude: -49.262, categorias: ["buraco"] },
  { id: "08", data: "2026-12-10", latitude: -25.44, longitude: -49.261, categorias: ["descarte"] },
];

export function recortarDemo(categoria: CategoriaDemo | "todas", inicio: string, fim: string) {
  const registros = inicio && fim && inicio > fim ? [] : registrosDemo.filter((registro) =>
    (categoria === "todas" || registro.categorias.includes(categoria)) &&
    (!inicio || registro.data >= inicio) && (!fim || registro.data <= fim),
  );
  return {
    registros,
    buracos: registros.filter(({ categorias }) => categorias.includes("buraco")).length,
    descartes: registros.filter(({ categorias }) => categorias.includes("descarte")).length,
  };
}

export function dataDemo(data: string) {
  return data.split("-").reverse().join("/");
}
