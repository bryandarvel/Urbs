import type { FiltroCategoria, PontoMapa } from "../../shared/contracts/urbs";

export function agregar(pontos: PontoMapa[], filtro: FiltroCategoria): PontoMapa[] {
  if (filtro === "todas") return pontos;
  return pontos.filter((ponto) => ponto.categorias.includes(filtro));
}
