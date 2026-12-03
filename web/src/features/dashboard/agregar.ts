import type { FiltroCategoria, Indicadores, PontoMapa } from "../../shared/contracts/urbs";

export function agregar(pontos: PontoMapa[], filtro: FiltroCategoria) {
  const visiveis =
    filtro === "todas" ? pontos : pontos.filter((ponto) => ponto.categorias.includes(filtro));

  const indicadores: Indicadores = visiveis.reduce(
    (acc, ponto) => ({
      buraco: acc.buraco + (ponto.categorias.includes("buraco") ? 1 : 0),
      descarteIrregular:
        acc.descarteIrregular + (ponto.categorias.includes("descarte_irregular") ? 1 : 0),
    }),
    { buraco: 0, descarteIrregular: 0 },
  );

  return { pontos: visiveis, indicadores };
}
