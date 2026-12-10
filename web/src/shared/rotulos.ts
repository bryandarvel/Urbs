import type { Categoria, Classificacao, SituacaoAnalise } from "./contracts/urbs";

export const rotuloCategoria: Record<Categoria, string> = {
  buraco: "Buraco",
  descarte_irregular: "Descarte irregular",
};

export const rotuloSituacao: Record<SituacaoAnalise, string> = {
  pendente: "A análise ainda está em andamento.",
  falha: "A análise falhou e precisa de atenção.",
  sem_achados: "A análise não detectou indícios.",
  inconclusivo: "A análise não chegou a uma conclusão.",
  com_indicios: "A análise detectou indícios.",
};

export const rotuloClassificacao: Record<Classificacao, string> = {
  presente: "Indício detectado",
  ausente: "Nenhum indício detectado",
  inconclusivo: "Inconclusivo",
};

export function textoCategorias(categorias: Categoria[]): string {
  if (categorias.length === 0) return "Nenhum indício detectado";
  return categorias.map((categoria) => rotuloCategoria[categoria]).join(" e ");
}

export function rotuloCaptura(id: string): string {
  // A demonstração também usa UUIDs com prefixo e registros como cap-104.
  const uuid = id.match(/(?:^|-)([0-9a-f]{8})-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i);
  return `Captura ${(uuid?.[1] ?? id.slice(-8)).toUpperCase()}`;
}
