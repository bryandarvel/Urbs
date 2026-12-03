import type {
  CapturaResumo,
  CapturaRevisao,
  DecisaoEnviada,
  DecisaoResposta,
  ErroApi,
  MapaResposta,
  Perfil,
  Sessao,
  UploadCaptura,
  UploadCapturaResposta,
} from "../contracts/urbs";
import { apiSimulada } from "./fixtures";

/**
 * As telas importam só este arquivo.
 * VITE_USE_FIXTURES=false passa a chamar a API. Os caminhos abaixo
 * são o rascunho para alinhar com A e B.
 */

const usarExemplos = import.meta.env.VITE_USE_FIXTURES !== "false";
const baseUrl = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export const dadosSimulados = usarExemplos;

const caminhos = {
  sessao: "/sessao",
  capturas: "/capturas",
  fila: "/revisao/fila",
  captura: (id: string) => `/revisao/capturas/${id}`,
  decisao: (id: string) => `/revisao/capturas/${id}/decisao`,
  reprocessar: (id: string) => `/revisao/capturas/${id}/reprocessar`,
  mapa: "/consultas/mapa",
};

async function http<T>(path: string, init: RequestInit | undefined, falhaEnvio: boolean): Promise<T> {
  if (!baseUrl) {
    throw {
      tipo: "indisponivel",
      mensagem: "Defina VITE_API_URL para falar com a API.",
    } satisfies ErroApi;
  }

  let resposta: Response;
  try {
    resposta = await fetch(`${baseUrl}${path}`, { ...init, credentials: "include" });
  } catch {
    throw falhaEnvio
      ? ({ tipo: "falha_envio", mensagem: "O envio falhou. Sua foto continua aqui." } satisfies ErroApi)
      : ({ tipo: "indisponivel", mensagem: "Não foi possível concluir agora." } satisfies ErroApi);
  }

  if (resposta.status === 401) throw { tipo: "sessao_expirada" } satisfies ErroApi;
  if (resposta.status === 403) throw { tipo: "acesso_negado" } satisfies ErroApi;
  if (resposta.status === 400 && path === caminhos.sessao) {
    throw { tipo: "credenciais" } satisfies ErroApi;
  }
  if (!resposta.ok) {
    throw falhaEnvio
      ? ({ tipo: "falha_envio", mensagem: "O envio falhou. Sua foto continua aqui." } satisfies ErroApi)
      : ({ tipo: "indisponivel", mensagem: "Não foi possível concluir agora." } satisfies ErroApi);
  }

  if (resposta.status === 204) return undefined as T;
  return resposta.json() as Promise<T>;
}

const apiHttp = {
  restaurar(perfil: Perfil | null) {
    void perfil;
  },

  entrar(email: string, senha: string) {
    return http<Sessao>(caminhos.sessao, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha }),
    }, false);
  },

  async sair() {
    await http<void>(caminhos.sessao, { method: "DELETE" }, false);
  },

  enviarCaptura(dados: UploadCaptura) {
    const body = new FormData();
    body.set("imagem", dados.imagem, "captura.jpg");
    body.set("latitude", String(dados.latitude));
    body.set("longitude", String(dados.longitude));
    body.set("precisaoMetros", String(dados.precisaoMetros));
    body.set("capturadoEm", dados.capturadoEm);
    return http<UploadCapturaResposta>(caminhos.capturas, { method: "POST", body }, true);
  },

  listarFila() {
    return http<CapturaResumo[]>(caminhos.fila, undefined, false);
  },

  obterCaptura(capturaId: string) {
    return http<CapturaRevisao>(caminhos.captura(capturaId), undefined, false);
  },

  enviarDecisao(decisao: DecisaoEnviada) {
    return http<DecisaoResposta>(caminhos.decisao(decisao.capturaId), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(decisao),
    }, false);
  },

  reprocessar(capturaId: string) {
    return http<CapturaRevisao>(caminhos.reprocessar(capturaId), { method: "POST" }, false);
  },

  obterMapa() {
    return http<MapaResposta>(caminhos.mapa, undefined, false);
  },
};

export const api = usarExemplos ? apiSimulada : apiHttp;
