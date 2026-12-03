/** Rascunho de contrato. Os nomes fecham com A (login, upload, mapa) e B (fila, decisão). */

export type Perfil = "coletor" | "revisor";

export type Categoria = "buraco" | "descarte_irregular";

export type EstadoAnalise =
  | "pendente"
  | "falha"
  | "inconclusiva"
  | "sem_achados"
  | "com_sugestoes";

export type Sessao = {
  perfil: Perfil;
  expiraEm: string;
};

export type UploadCaptura = {
  imagem: Blob;
  latitude: number;
  longitude: number;
  precisaoMetros: number;
  /** ISO 8601 com fuso, por exemplo 2026-12-03T15:04:00-03:00 */
  capturadoEm: string;
};

export type UploadCapturaResposta = {
  capturaId: string;
  simulado?: boolean;
};

export type Sugestao = {
  categoria: Categoria;
  confianca?: number;
};

export type CapturaResumo = {
  capturaId: string;
  capturadoEm: string;
  estado: EstadoAnalise;
  decidida: boolean;
  simulado?: boolean;
};

export type CapturaRevisao = {
  capturaId: string;
  imagemUrl: string;
  latitude: number;
  longitude: number;
  precisaoMetros: number;
  capturadoEm: string;
  estado: EstadoAnalise;
  sugestoes: Sugestao[];
  podeReprocessar: boolean;
  decisao: ItemDecisao[] | null;
  simulado?: boolean;
};

export type AcaoDecisao = "confirmar" | "corrigir" | "acrescentar" | "rejeitar";

export type ItemDecisao = {
  categoria: Categoria;
  acao: AcaoDecisao;
};

export type DecisaoEnviada = {
  capturaId: string;
  itens: ItemDecisao[];
};

export type DecisaoResposta = {
  capturaId: string;
  gravada: true;
  simulado?: boolean;
};

export type PontoMapa = {
  capturaId: string;
  latitude: number;
  longitude: number;
  categorias: Categoria[];
};

export type Indicadores = {
  buraco: number;
  descarteIrregular: number;
};

export type MapaResposta = {
  pontos: PontoMapa[];
  indicadores: Indicadores;
  simulado?: boolean;
};

export type ErroApi =
  | { tipo: "sessao_expirada" }
  | { tipo: "acesso_negado" }
  | { tipo: "credenciais" }
  | { tipo: "falha_envio"; mensagem: string }
  | { tipo: "indisponivel"; mensagem: string };

export function ehErroApi(valor: unknown): valor is ErroApi {
  return typeof valor === "object" && valor !== null && "tipo" in valor;
}

export type FiltroCategoria = Categoria | "todas";
