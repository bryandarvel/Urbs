export const pitch = {
  marca: "Urbs",
  menu: "Explorar",
  acesso: "Entrar",
  pular: "Pular para o conteúdo",
  simulacao: "Dados simulados",
  lugar: "Localização registrada",
  etapas: [
    {
      id: "visao-geral",
      destino: "Visão geral",
      nome: "Na rua",
      titulo: "Como uma foto na rua chega ao mapa da prefeitura?",
      texto: "Acompanhe uma captura do celular da equipe de campo até o painel de consulta.",
    },
    {
      id: "coleta-em-campo",
      destino: "Coleta em campo",
      nome: "Da captura ao mapa",
      titulo: "O que a foto revelou",
      texto: "O Urbs registra onde e quando a foto foi tirada. A análise aponta um possível buraco.",
    },
    {
      id: "painel-de-consulta",
      destino: "Painel de consulta",
      nome: "Na prefeitura",
      titulo: "A mesma captura, agora no mapa",
      texto: "Selecione um ponto para consultar o registro.",
    },
  ],
  chamada: "Acompanhar captura",
  coleta: {
    titulo: "Coleta em campo",
    enviada: "Foto enviada",
    fotoAlt: "Buraco no asfalto fotografado em uma estrada",
    fotoIndisponivel: "Foto de exemplo indisponível",
    fonte: "Foto de exemplo por Uncl3dad, Wikimedia Commons",
  },
  painel: {
    titulo: "Levantamento urbano",
    filtrar: "Filtrar ocorrências",
    mapa: "Mapa das capturas simuladas",
    detalhe: "Detalhe da captura",
    horario: "Data e horário",
    analise: "Resultado automático",
    categorias: {
      todas: { filtro: "Todas" },
      buraco: { filtro: "Buracos", resultado: "Indício de buraco" },
      descarte: { filtro: "Descarte irregular", resultado: "Indício de descarte irregular" },
    },
  },
  encerramento: "Veja o levantamento no Urbs.",
  convite: "Registre uma captura ou consulte os indícios no mapa.",
} as const;

export type Filtro = keyof typeof pitch.painel.categorias;
export type Ocorrencia = {
  id: string;
  categoria: Exclude<Filtro, "todas">;
  local: string;
  horario: string;
  iso: string;
  x: number;
  y: number;
};

export const ocorrencias: readonly [Ocorrencia, ...Ocorrencia[]] = [
  { id: "cap-104", categoria: "buraco", local: "−25,44400, −49,28000", horario: "03/12/2026 às 14:00", iso: "2026-12-03T14:00:00-03:00", x: 61, y: 47 },
  { id: "cap-105", categoria: "buraco", local: "−25,42950, −49,27350", horario: "03/12/2026 às 14:26", iso: "2026-12-03T14:26:00-03:00", x: 32, y: 34 },
  { id: "cap-106", categoria: "descarte", local: "−25,43750, −49,26200", horario: "03/12/2026 às 14:39", iso: "2026-12-03T14:39:00-03:00", x: 76, y: 65 },
];

export const fotoDemonstracao = {
  url: "https://upload.wikimedia.org/wikipedia/commons/c/c7/Pothole_Big.jpg",
  fonte: "https://commons.wikimedia.org/wiki/File:Pothole_Big.jpg",
} as const;
