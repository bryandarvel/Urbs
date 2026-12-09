import type {
  CapturaDetalhe,
  ErroApi,
  FiltroCategoria,
  Indicadores,
  Perfil,
  PontoMapa,
  Processamento,
  Sessao,
  UploadCaptura,
  UploadCapturaResposta,
} from "../contracts/urbs";
import { apiSimulada } from "./fixtures";

const usarExemplos = import.meta.env.VITE_USE_FIXTURES !== "false";
const baseUrl = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export const dadosSimulados = usarExemplos;

type CapturaApi = {
  captura_id: string;
  latitude: number;
  longitude: number;
  precisao_metros: number;
  capturada_em: string;
  recebida_em: string;
  estado_analise: CapturaDetalhe["estadoAnalise"];
  situacao_analise: CapturaDetalhe["situacaoAnalise"];
  buraco: CapturaDetalhe["buraco"];
  descarte_irregular: CapturaDetalhe["descarteIrregular"];
  origem: CapturaDetalhe["origem"];
};

type PontoApi = {
  captura_id: string;
  latitude: number;
  longitude: number;
  capturada_em: string;
  categorias: PontoMapa["categorias"];
  origem: PontoMapa["origem"];
};

type IndicadoresApi = {
  total_capturas_com_indicios: number;
  por_categoria: Indicadores["porCategoria"];
  capturas_simuladas: number;
};

type GrupoProcessamentoApi = {
  total: number;
  recentes: { captura_id: string; capturada_em: string }[];
};

function grupoProcessamento(grupo: GrupoProcessamentoApi): Processamento["aguardando"] {
  return {
    total: grupo.total,
    recentes: grupo.recentes.map(({ captura_id, capturada_em }) => ({
      capturaId: captura_id,
      capturadoEm: capturada_em,
    })),
  };
}

function mensagemDaResposta(corpo: unknown, fallback: string): string {
  if (typeof corpo !== "object" || corpo === null || !("detail" in corpo)) return fallback;
  const detalhe = corpo.detail;
  if (typeof detalhe === "string") return detalhe;
  if (Array.isArray(detalhe)) {
    const mensagens = detalhe
      .map((item) => typeof item === "object" && item !== null && "msg" in item ? String(item.msg) : "")
      .filter(Boolean);
    if (mensagens.length) return mensagens.join(" ");
  }
  return fallback;
}

function erroHttp(status: number, corpo: unknown, falhaEnvio: boolean): ErroApi {
  if (status === 401) return { tipo: "sessao_expirada" };
  if (status === 403) return { tipo: "acesso_negado" };
  if (status === 413) {
    return { tipo: "falha_envio", mensagem: "A foto precisa ter até 8 MiB. Refaça a captura com uma imagem menor." };
  }
  if (falhaEnvio && status >= 500) {
    return {
      tipo: "falha_envio",
      confirmacaoIncerta: true,
      mensagem: "O servidor ainda não confirmou o envio. Tente novamente.",
    };
  }

  const fallback = status === 404
    ? "A captura não está disponível para esta conta."
    : status === 422
      ? "Confira os dados enviados e o formato da imagem."
      : "O serviço está indisponível agora. Tente novamente em instantes.";
  const mensagem = mensagemDaResposta(corpo, fallback);
  return falhaEnvio ? { tipo: "falha_envio", mensagem } : { tipo: "indisponivel", mensagem };
}

async function requisicao(
  path: string,
  accessToken: string | null,
  init: RequestInit = {},
  falhaEnvio = false,
): Promise<Response> {
  if (accessToken === "") throw { tipo: "sessao_expirada" } satisfies ErroApi;
  if (!baseUrl) {
    throw {
      tipo: falhaEnvio ? "falha_envio" : "indisponivel",
      mensagem: "Defina VITE_API_URL para falar com a API.",
    } satisfies ErroApi;
  }

  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  let resposta: Response;
  try {
    resposta = await fetch(`${baseUrl}${path}`, { ...init, headers });
  } catch {
    throw {
      tipo: falhaEnvio ? "falha_envio" : "indisponivel",
      mensagem: falhaEnvio
        ? "O envio ficou sem confirmação. Confira a conexão e tente novamente."
        : "Não foi possível concluir agora. Confira a conexão e tente novamente.",
      ...(falhaEnvio ? { confirmacaoIncerta: true } : {}),
    } satisfies ErroApi;
  }

  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => null);
    throw erroHttp(resposta.status, corpo, falhaEnvio);
  }
  return resposta;
}

async function json<T>(path: string, accessToken: string, init?: RequestInit, falhaEnvio = false): Promise<T> {
  const resposta = await requisicao(path, accessToken, init, falhaEnvio);
  if (resposta.status === 204) return undefined as T;
  return resposta.json() as Promise<T>;
}

const apiHttp = {
  async solicitarAcesso(nome: string, email: string): Promise<void> {
    await requisicao("/solicitacoes-acesso", null, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome, email }),
    });
  },

  async obterSessao(accessToken: string): Promise<Sessao> {
    return json<Sessao>("/sessao", accessToken);
  },

  async enviarCaptura(dados: UploadCaptura, accessToken: string): Promise<UploadCapturaResposta> {
    const corpo = new FormData();
    corpo.set("imagem", dados.imagem, "captura.jpg");
    corpo.set("latitude", String(dados.latitude));
    corpo.set("longitude", String(dados.longitude));
    corpo.set("precisao_metros", String(dados.precisaoMetros));
    corpo.set("capturada_em", dados.capturadoEm);
    if (dados.chaveEnvio) corpo.set("chave_envio", dados.chaveEnvio);
    const resposta = await json<{ captura_id: string; estado_captura: string }>(
      "/capturas",
      accessToken,
      { method: "POST", body: corpo, signal: AbortSignal.timeout(60_000) },
      true,
    );
    if (!resposta?.captura_id || resposta.estado_captura !== "salva") {
      throw { tipo: "falha_envio", mensagem: "O servidor ainda não confirmou o envio. Tente novamente." } satisfies ErroApi;
    }
    return { capturaId: resposta.captura_id, estadoCaptura: resposta.estado_captura };
  },

  async obterCaptura(capturaId: string, accessToken: string): Promise<CapturaDetalhe> {
    const resposta = await json<CapturaApi>(`/capturas/${encodeURIComponent(capturaId)}`, accessToken);
    return {
      capturaId: resposta.captura_id,
      latitude: resposta.latitude,
      longitude: resposta.longitude,
      precisaoMetros: resposta.precisao_metros,
      capturadoEm: resposta.capturada_em,
      recebidoEm: resposta.recebida_em,
      estadoAnalise: resposta.estado_analise,
      situacaoAnalise: resposta.situacao_analise,
      buraco: resposta.buraco,
      descarteIrregular: resposta.descarte_irregular,
      origem: resposta.origem,
    };
  },

  obterImagem(capturaId: string, accessToken: string): Promise<Response> {
    return requisicao(`/capturas/${encodeURIComponent(capturaId)}/imagem`, accessToken);
  },

  async obterMapa(filtro: FiltroCategoria, accessToken: string): Promise<PontoMapa[]> {
    const query = filtro === "todas" ? "" : `?categoria=${encodeURIComponent(filtro)}`;
    const pontos = await json<PontoApi[]>(`/dashboard/mapa${query}`, accessToken);
    return pontos.map((ponto) => ({
      capturaId: ponto.captura_id,
      latitude: ponto.latitude,
      longitude: ponto.longitude,
      capturadoEm: ponto.capturada_em,
      categorias: ponto.categorias,
      origem: ponto.origem,
    }));
  },

  async obterIndicadores(accessToken: string): Promise<Indicadores> {
    const indicadores = await json<IndicadoresApi>("/dashboard/indicadores", accessToken);
    return {
      totalCapturasComIndicios: indicadores.total_capturas_com_indicios,
      porCategoria: indicadores.por_categoria,
      capturasSimuladas: indicadores.capturas_simuladas,
    };
  },

  async obterProcessamento(accessToken: string, signal: AbortSignal): Promise<Processamento> {
    const grupos = await json<Record<keyof Processamento, GrupoProcessamentoApi>>(
      "/dashboard/processamento", accessToken, { signal },
    );
    return {
      aguardando: grupoProcessamento(grupos.aguardando),
      em_analise: grupoProcessamento(grupos.em_analise),
      falha: grupoProcessamento(grupos.falha),
    };
  },
};

export const api = {
  async solicitarAcesso(nome: string, email: string): Promise<void> {
    if (!usarExemplos) await apiHttp.solicitarAcesso(nome, email);
  },

  restaurar(perfil: Perfil | null) {
    if (usarExemplos) apiSimulada.restaurar(perfil);
  },

  entrar(email: string, senha: string): Promise<Sessao> {
    if (!usarExemplos) {
      return Promise.reject({ tipo: "indisponivel", mensagem: "Use o login do Supabase." } satisfies ErroApi);
    }
    return apiSimulada.entrar(email, senha);
  },

  sair(): Promise<void> {
    return usarExemplos ? apiSimulada.sair() : Promise.resolve();
  },

  obterSessao(accessToken: string): Promise<Sessao> {
    return usarExemplos
      ? Promise.reject({ tipo: "indisponivel", mensagem: "A sessão simulada não usa a API." } satisfies ErroApi)
      : apiHttp.obterSessao(accessToken);
  },

  enviarCaptura(dados: UploadCaptura, accessToken: string): Promise<UploadCapturaResposta> {
    return usarExemplos
      ? apiSimulada.enviarCaptura(dados)
      : apiHttp.enviarCaptura(dados, accessToken);
  },

  obterCaptura(capturaId: string, accessToken: string): Promise<CapturaDetalhe> {
    return usarExemplos
      ? apiSimulada.obterCaptura(capturaId)
      : apiHttp.obterCaptura(capturaId, accessToken);
  },

  obterImagem(capturaId: string, accessToken: string): Promise<Blob> {
    return usarExemplos
      ? apiSimulada.obterImagem(capturaId)
      : apiHttp.obterImagem(capturaId, accessToken).then((resposta) => resposta.blob());
  },

  obterMapa(filtro: FiltroCategoria, accessToken: string): Promise<PontoMapa[]> {
    return usarExemplos
      ? apiSimulada.obterMapa(filtro)
      : apiHttp.obterMapa(filtro, accessToken);
  },

  obterIndicadores(accessToken: string): Promise<Indicadores> {
    return usarExemplos
      ? apiSimulada.obterIndicadores()
      : apiHttp.obterIndicadores(accessToken);
  },

  obterProcessamento(accessToken: string, signal: AbortSignal): Promise<Processamento> {
    return usarExemplos
      ? apiSimulada.obterProcessamento()
      : apiHttp.obterProcessamento(accessToken, signal);
  },
};
