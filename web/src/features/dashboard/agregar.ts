import type { Categoria, PontoMapa } from "../../shared/contracts/urbs";
import { horarioComFuso } from "../../shared/horario";

export function diaLocal(iso: string) {
  return horarioComFuso(new Date(iso)).slice(0, 10);
}

export type AreaMapa = { sul: number; oeste: number; norte: number; leste: number };

export function agregar(pontos: PontoMapa[], categorias: Categoria[], inicio: string, fim: string, area: AreaMapa | null) {
  const recorte = new Map<string, PontoMapa>();
  for (const ponto of pontos) {
    const dia = diaLocal(ponto.capturadoEm);
    if (inicio && dia < inicio || fim && dia > fim) continue;
    if (categorias.length && !categorias.some((categoria) => ponto.categorias.includes(categoria))) continue;
    if (area) {
      const distancia = ((ponto.longitude - area.oeste) % 360 + 360) % 360;
      if (ponto.latitude < area.sul || ponto.latitude > area.norte || distancia > area.leste - area.oeste) continue;
    }
    recorte.set(ponto.capturaId, ponto);
  }
  return [...recorte.values()].sort((a, b) => Date.parse(b.capturadoEm) - Date.parse(a.capturadoEm));
}

export function contar(pontos: PontoMapa[]) {
  const porCategoria: Record<Categoria, number> = { buraco: 0, descarte_irregular: 0 };
  const porDia = new Map<string, number>();

  for (const ponto of pontos) {
    if (ponto.categorias.includes("buraco")) porCategoria.buraco++;
    if (ponto.categorias.includes("descarte_irregular")) porCategoria.descarte_irregular++;
    const dia = diaLocal(ponto.capturadoEm);
    porDia.set(dia, (porDia.get(dia) ?? 0) + 1);
  }

  return { porCategoria, porDia: [...porDia.entries()].reverse() };
}
