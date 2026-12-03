import type { AcaoDecisao, Categoria, EstadoAnalise } from "./contracts/urbs";

export const rotuloCategoria: Record<Categoria, string> = {
  buraco: "Buraco",
  descarte_irregular: "Descarte irregular",
};

export const rotuloEstadoCurto: Record<EstadoAnalise, string> = {
  pendente: "Pendente",
  falha: "Falha",
  inconclusiva: "Inconclusiva",
  sem_achados: "Sem achados",
  com_sugestoes: "Com sugestões",
};

export const rotuloEstado: Record<EstadoAnalise, string> = {
  pendente: "A análise ainda está em andamento. Atualize em instantes.",
  falha: "A análise falhou.",
  inconclusiva: "A análise não chegou a uma conclusão. Decida manualmente.",
  sem_achados: "Nenhuma categoria sugerida.",
  com_sugestoes: "Há sugestões do modelo para revisar. As originais permanecem abaixo.",
};

export const rotuloAcao: Record<AcaoDecisao, string> = {
  confirmar: "Confirmada",
  corrigir: "Corrigida",
  acrescentar: "Acrescentada",
  rejeitar: "Rejeitada",
};

export function outraCategoria(categoria: Categoria): Categoria {
  return categoria === "buraco" ? "descarte_irregular" : "buraco";
}

export function textoCategorias(categorias: Categoria[]): string {
  if (categorias.length === 0) return "Nenhuma categoria confirmada";
  return categorias.map((categoria) => rotuloCategoria[categoria]).join(" e ");
}
