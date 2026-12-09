export type Perfil = "coletor" | "consulta";

export type Categoria = "buraco" | "descarte_irregular";

export type EstadoAnalise = "pendente" | "falha" | "concluida";

export type SituacaoAnalise =
  | "pendente"
  | "falha"
  | "sem_achados"
  | "inconclusivo"
  | "com_indicios";

export type Classificacao = "presente" | "ausente" | "inconclusivo";

export type Sessao = {
  id: string;
  perfil: Perfil;
};

export type UploadCaptura = {
  chaveEnvio?: string;
  imagem: Blob;
  latitude: number;
  longitude: number;
  precisaoMetros: number;
  /** ISO 8601 com fuso local, conforme a captura. */
  capturadoEm: string;
};

export type UploadCapturaResposta = {
  capturaId: string;
  estadoCaptura: string;
  simulado?: boolean;
};

export type CapturaDetalhe = {
  capturaId: string;
  latitude: number;
  longitude: number;
  precisaoMetros: number;
  capturadoEm: string;
  recebidoEm: string;
  estadoAnalise: EstadoAnalise;
  situacaoAnalise: SituacaoAnalise;
  buraco: Classificacao | null;
  descarteIrregular: Classificacao | null;
  origem: "modelo" | "simulada" | null;
  simulado?: boolean;
};

export type PontoMapa = {
  capturaId: string;
  latitude: number;
  longitude: number;
  capturadoEm: string;
  categorias: Categoria[];
  origem: "modelo" | "simulada";
};

export type Indicadores = {
  totalCapturasComIndicios: number;
  porCategoria: Record<Categoria, number>;
  capturasSimuladas: number;
};

export type EstadoProcessamento = "aguardando" | "em_analise" | "falha";

export type Processamento = Record<EstadoProcessamento, {
  total: number;
  recentes: Pick<CapturaDetalhe, "capturaId" | "capturadoEm">[];
}>;

export type FiltroCategoria = Categoria | "todas";

export type ErroApi =
  | { tipo: "sessao_expirada" }
  | { tipo: "acesso_negado" }
  | { tipo: "credenciais" }
  | { tipo: "falha_envio"; mensagem: string; confirmacaoIncerta?: boolean }
  | { tipo: "indisponivel"; mensagem: string };

export function ehErroApi(valor: unknown): valor is ErroApi {
  return typeof valor === "object" && valor !== null && "tipo" in valor;
}
