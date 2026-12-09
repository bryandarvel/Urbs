import type {
  CapturaDetalhe,
  Categoria,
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

type Registro = CapturaDetalhe & {
  imagemUrl: string;
  coletorId: string;
  emAnalise?: boolean;
};

const contas: Record<string, { senha: string; id: string; perfil: Perfil }> = {
  "coletor@demo.urbs": { senha: "coleta123", id: "demo-coletor", perfil: "coletor" },
  "consulta@demo.urbs": { senha: "consulta123", id: "demo-consulta", perfil: "consulta" },
};

let perfilAtual: Perfil | null = null;
let usuarioAtual: string | null = null;
let sequencia = 200;

const registros: Registro[] = [
  registro("cap-100", "pendente", null, null, -25.428, -49.271),
  registro("cap-101", "falha", null, null, -25.432, -49.268),
  registro("cap-102", "inconclusivo", "inconclusivo", "ausente", -25.436, -49.275),
  registro("cap-103", "sem_achados", "ausente", "ausente", -25.44, -49.266),
  registro("cap-104", "com_indicios", "presente", "presente", -25.444, -49.28),
  registro("cap-105", "com_indicios", "presente", "ausente", -25.4295, -49.2735),
  registro("cap-106", "com_indicios", "presente", "presente", -25.4375, -49.262),
  { ...registro("cap-107", "pendente", null, null, -25.431, -49.264), emAnalise: true },
];

function registro(
  capturaId: string,
  situacaoAnalise: CapturaDetalhe["situacaoAnalise"],
  buraco: CapturaDetalhe["buraco"],
  descarteIrregular: CapturaDetalhe["descarteIrregular"],
  latitude: number,
  longitude: number,
  imagemUrl = imagemSimulada(capturaId, situacaoAnalise),
): Registro {
  const agora = "2026-12-03T14:00:00-03:00";
  return {
    capturaId,
    latitude,
    longitude,
    precisaoMetros: 12,
    capturadoEm: agora,
    recebidoEm: agora,
    estadoAnalise: situacaoAnalise === "pendente" || situacaoAnalise === "falha" ? situacaoAnalise : "concluida",
    situacaoAnalise,
    buraco,
    descarteIrregular,
    origem: situacaoAnalise === "pendente" ? null : "simulada",
    simulado: true,
    imagemUrl,
    coletorId: "demo-coletor",
  };
}

function imagemSimulada(capturaId: string, situacao: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
    <rect width="100%" height="100%" fill="#d9d3c7"/>
    <text x="40" y="80" font-family="Segoe UI, sans-serif" font-size="36" fill="#1c1915">Urbs ${capturaId}</text>
    <text x="40" y="130" font-family="Segoe UI, sans-serif" font-size="24" fill="#3d3832">${situacao}</text>
    <text x="40" y="180" font-family="Segoe UI, sans-serif" font-size="20" fill="#3d3832">Imagem simulada</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function exigirAutenticado() {
  if (!perfilAtual || !usuarioAtual) throw { tipo: "sessao_expirada" } satisfies ErroApi;
}

function exigir(perfil: Perfil) {
  exigirAutenticado();
  if (perfilAtual !== perfil) throw { tipo: "acesso_negado" } satisfies ErroApi;
}

function obterRegistro(capturaId: string): Registro {
  exigirAutenticado();
  const atual = registros.find((item) => item.capturaId === capturaId);
  if (!atual || (perfilAtual === "coletor" && atual.coletorId !== usuarioAtual)) {
    throw { tipo: "indisponivel", mensagem: "Captura não encontrada." } satisfies ErroApi;
  }
  return atual;
}

function detalhe(atual: Registro): CapturaDetalhe {
  const { imagemUrl: _imagemUrl, coletorId: _coletorId, emAnalise: _emAnalise, ...dados } = atual;
  return { ...dados, simulado: true };
}

function categoriasPresentes(atual: Registro): Categoria[] {
  const categorias: Categoria[] = [];
  if (atual.buraco === "presente") categorias.push("buraco");
  if (atual.descarteIrregular === "presente") categorias.push("descarte_irregular");
  return categorias;
}

function pontosConfirmados(filtro: FiltroCategoria): PontoMapa[] {
  return registros.flatMap((atual) => {
    if (atual.estadoAnalise !== "concluida") return [];
    const categorias = categoriasPresentes(atual);
    if (!categorias.length || (filtro !== "todas" && !categorias.includes(filtro))) return [];
    return [{
      capturaId: atual.capturaId,
      latitude: atual.latitude,
      longitude: atual.longitude,
      capturadoEm: atual.capturadoEm,
      categorias,
      origem: atual.origem ?? "simulada",
    }];
  });
}

export const apiSimulada = {
  restaurar(perfil: Perfil | null) {
    perfilAtual = perfil;
    usuarioAtual = perfil === "coletor" ? "demo-coletor" : perfil === "consulta" ? "demo-consulta" : null;
  },

  async entrar(email: string, senha: string): Promise<Sessao> {
    const conta = contas[email.trim().toLowerCase()];
    if (!conta || conta.senha !== senha) throw { tipo: "credenciais" } satisfies ErroApi;
    perfilAtual = conta.perfil;
    usuarioAtual = conta.id;
    return { id: conta.id, perfil: conta.perfil };
  },

  async sair() {
    perfilAtual = null;
    usuarioAtual = null;
  },

  async enviarCaptura(dados: UploadCaptura): Promise<UploadCapturaResposta> {
    exigir("coletor");
    if (!dados.imagem.size) {
      throw { tipo: "falha_envio", mensagem: "A foto chegou vazia." } satisfies ErroApi;
    }
    const coletorId = usuarioAtual ?? "demo-coletor";
    const capturaId = dados.chaveEnvio ? `${coletorId}-${dados.chaveEnvio}` : `cap-${sequencia++}`;
    const imagemUrl = await blobParaDataUrl(dados.imagem);
    if (registros.some((item) => item.capturaId === capturaId)) {
      return { capturaId, estadoCaptura: "salva", simulado: true };
    }
    const recebidoEm = new Date().toISOString();
    registros.unshift({
      ...registro(capturaId, "pendente", null, null, dados.latitude, dados.longitude, imagemUrl),
      precisaoMetros: dados.precisaoMetros,
      capturadoEm: dados.capturadoEm,
      recebidoEm,
      coletorId,
    });
    return { capturaId, estadoCaptura: "salva", simulado: true };
  },

  async obterCaptura(capturaId: string): Promise<CapturaDetalhe> {
    return detalhe(obterRegistro(capturaId));
  },

  async obterImagem(capturaId: string): Promise<Blob> {
    const atual = obterRegistro(capturaId);
    const resposta = await fetch(atual.imagemUrl);
    return resposta.blob();
  },

  async obterMapa(filtro: FiltroCategoria): Promise<PontoMapa[]> {
    exigir("consulta");
    return pontosConfirmados(filtro);
  },

  async obterIndicadores(): Promise<Indicadores> {
    exigir("consulta");
    const pontos = pontosConfirmados("todas");
    return {
      totalCapturasComIndicios: pontos.length,
      porCategoria: {
        buraco: pontos.filter((ponto) => ponto.categorias.includes("buraco")).length,
        descarte_irregular: pontos.filter((ponto) => ponto.categorias.includes("descarte_irregular")).length,
      },
      capturasSimuladas: pontos.filter((ponto) => ponto.origem === "simulada").length,
    };
  },

  async obterProcessamento(): Promise<Processamento> {
    exigir("consulta");
    const grupo = (filtro: (registro: Registro) => boolean) => {
      const itens = registros.filter(filtro).sort((a, b) =>
        Date.parse(b.capturadoEm) - Date.parse(a.capturadoEm) || a.capturaId.localeCompare(b.capturaId));
      return {
        total: itens.length,
        recentes: itens.slice(0, 5).map(({ capturaId, capturadoEm }) => ({ capturaId, capturadoEm })),
      };
    };
    return {
      aguardando: grupo((item) => item.estadoAnalise === "pendente" && !item.emAnalise),
      em_analise: grupo((item) => item.emAnalise === true),
      falha: grupo((item) => item.estadoAnalise === "falha"),
    };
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
