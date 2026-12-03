import type {
  CapturaResumo,
  CapturaRevisao,
  DecisaoEnviada,
  DecisaoResposta,
  ErroApi,
  EstadoAnalise,
  ItemDecisao,
  MapaResposta,
  Perfil,
  PontoMapa,
  Sessao,
  Sugestao,
  UploadCaptura,
  UploadCapturaResposta,
} from "../contracts/urbs";

/**
 * Exemplos marcados como simulados, inclusive os formatos de sugestão
 * que a Pessoa C combina com a Pessoa B. Some quando a API real entrar.
 */

type Registro = {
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
};

const contas: Record<string, { senha: string; perfil: Perfil }> = {
  "coletor@demo.urbs": { senha: "coleta123", perfil: "coletor" },
  "revisor@demo.urbs": { senha: "revisao123", perfil: "revisor" },
};

let perfilAtual: Perfil | null = null;
let sequencia = 200;

const registros: Registro[] = [
  registro("cap-100", "pendente", [], false, null, -25.428, -49.271),
  registro("cap-101", "falha", [], true, null, -25.432, -49.268),
  registro("cap-102", "inconclusiva", [{ categoria: "buraco", confianca: 0.38 }], false, null, -25.436, -49.275),
  registro("cap-103", "sem_achados", [], false, null, -25.44, -49.266),
  registro(
    "cap-104",
    "com_sugestoes",
    [
      { categoria: "buraco", confianca: 0.81 },
      { categoria: "descarte_irregular", confianca: 0.74 },
    ],
    false,
    null,
    -25.444,
    -49.28,
  ),
  registro(
    "cap-105",
    "com_sugestoes",
    [{ categoria: "buraco", confianca: 0.9 }],
    false,
    [{ categoria: "buraco", acao: "confirmar" }],
    -25.4295,
    -49.2735,
  ),
  registro(
    "cap-106",
    "com_sugestoes",
    [
      { categoria: "buraco", confianca: 0.66 },
      { categoria: "descarte_irregular", confianca: 0.7 },
    ],
    false,
    [
      { categoria: "buraco", acao: "confirmar" },
      { categoria: "descarte_irregular", acao: "confirmar" },
    ],
    -25.4375,
    -49.262,
  ),
];

function registro(
  capturaId: string,
  estado: EstadoAnalise,
  sugestoes: Sugestao[],
  podeReprocessar: boolean,
  decisao: ItemDecisao[] | null,
  latitude: number,
  longitude: number,
): Registro {
  return {
    capturaId,
    imagemUrl: imagemSimulada(capturaId, estado),
    latitude,
    longitude,
    precisaoMetros: 12,
    capturadoEm: "2026-12-03T14:00:00-03:00",
    estado,
    sugestoes,
    podeReprocessar,
    decisao,
  };
}

function imagemSimulada(capturaId: string, estado: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
    <rect width="100%" height="100%" fill="#d9d3c7"/>
    <text x="40" y="80" font-family="Segoe UI, sans-serif" font-size="36" fill="#1c1915">Urbs ${capturaId}</text>
    <text x="40" y="130" font-family="Segoe UI, sans-serif" font-size="24" fill="#3d3832">${estado}</text>
    <text x="40" y="180" font-family="Segoe UI, sans-serif" font-size="20" fill="#3d3832">Imagem simulada</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function exigir(perfil: Perfil) {
  if (!perfilAtual) throw { tipo: "sessao_expirada" } satisfies ErroApi;
  if (perfilAtual !== perfil) throw { tipo: "acesso_negado" } satisfies ErroApi;
}

function paraRevisao(registroAtual: Registro): CapturaRevisao {
  return { ...registroAtual, simulado: true };
}

export function categoriasConfirmadas(itens: ItemDecisao[]): PontoMapa["categorias"] {
  const positivas = new Set<PontoMapa["categorias"][number]>();
  for (const item of itens) {
    if (item.acao !== "rejeitar") positivas.add(item.categoria);
  }
  return [...positivas];
}

function pontosConfirmados(): PontoMapa[] {
  return registros.flatMap((registroAtual) => {
    if (!registroAtual.decisao) return [];
    const categorias = categoriasConfirmadas(registroAtual.decisao);
    if (categorias.length === 0) return [];
    return [
      {
        capturaId: registroAtual.capturaId,
        latitude: registroAtual.latitude,
        longitude: registroAtual.longitude,
        categorias,
      },
    ];
  });
}

export const apiSimulada = {
  restaurar(perfil: Perfil | null) {
    perfilAtual = perfil;
  },

  async entrar(email: string, senha: string): Promise<Sessao> {
    const conta = contas[email.trim().toLowerCase()];
    if (!conta || conta.senha !== senha) throw { tipo: "credenciais" } satisfies ErroApi;
    perfilAtual = conta.perfil;
    return {
      perfil: conta.perfil,
      expiraEm: "2026-12-04T18:00:00-03:00",
    };
  },

  async sair() {
    perfilAtual = null;
  },

  async enviarCaptura(dados: UploadCaptura): Promise<UploadCapturaResposta> {
    exigir("coletor");
    if (dados.imagem.size === 0) {
      throw { tipo: "falha_envio", mensagem: "A foto chegou vazia." } satisfies ErroApi;
    }
    const capturaId = `cap-${sequencia++}`;
    const imagemUrl = await blobParaDataUrl(dados.imagem);
    registros.unshift({
      capturaId,
      imagemUrl,
      latitude: dados.latitude,
      longitude: dados.longitude,
      precisaoMetros: dados.precisaoMetros,
      capturadoEm: dados.capturadoEm,
      estado: "com_sugestoes",
      sugestoes: [{ categoria: "buraco", confianca: 0.62 }],
      podeReprocessar: false,
      decisao: null,
    });
    return { capturaId, simulado: true };
  },

  async listarFila(): Promise<CapturaResumo[]> {
    exigir("revisor");
    return registros.map((registroAtual) => ({
      capturaId: registroAtual.capturaId,
      capturadoEm: registroAtual.capturadoEm,
      estado: registroAtual.estado,
      decidida: registroAtual.decisao !== null,
      simulado: true,
    }));
  },

  async obterCaptura(capturaId: string): Promise<CapturaRevisao> {
    exigir("revisor");
    const registroAtual = registros.find((item) => item.capturaId === capturaId);
    if (!registroAtual) {
      throw { tipo: "indisponivel", mensagem: "Captura não encontrada." } satisfies ErroApi;
    }
    return paraRevisao(registroAtual);
  },

  async enviarDecisao(decisao: DecisaoEnviada): Promise<DecisaoResposta> {
    exigir("revisor");
    const registroAtual = registros.find((item) => item.capturaId === decisao.capturaId);
    if (!registroAtual) {
      throw { tipo: "indisponivel", mensagem: "Captura não encontrada." } satisfies ErroApi;
    }
    if (registroAtual.estado === "pendente") {
      throw {
        tipo: "indisponivel",
        mensagem: "A análise ainda está em andamento.",
      } satisfies ErroApi;
    }
    registroAtual.decisao = decisao.itens;
    return { capturaId: decisao.capturaId, gravada: true, simulado: true };
  },

  async reprocessar(capturaId: string): Promise<CapturaRevisao> {
    exigir("revisor");
    const registroAtual = registros.find((item) => item.capturaId === capturaId);
    if (!registroAtual || !registroAtual.podeReprocessar) {
      throw { tipo: "indisponivel", mensagem: "O reprocessamento não está disponível." } satisfies ErroApi;
    }
    registroAtual.estado = "com_sugestoes";
    registroAtual.podeReprocessar = false;
    registroAtual.decisao = null;
    registroAtual.sugestoes = [{ categoria: "descarte_irregular", confianca: 0.58 }];
    return paraRevisao(registroAtual);
  },

  async obterMapa(): Promise<MapaResposta> {
    exigir("revisor");
    const pontos = pontosConfirmados();
    const indicadores = pontos.reduce(
      (acc, ponto) => ({
        buraco: acc.buraco + (ponto.categorias.includes("buraco") ? 1 : 0),
        descarteIrregular:
          acc.descarteIrregular + (ponto.categorias.includes("descarte_irregular") ? 1 : 0),
      }),
      { buraco: 0, descarteIrregular: 0 },
    );
    return { pontos, indicadores, simulado: true };
  },
};

function blobParaDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(blob);
  });
}
