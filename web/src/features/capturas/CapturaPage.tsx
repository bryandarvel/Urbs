import { useEffect, useId, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { CapturaDetalhe } from "../../shared/contracts/urbs";
import { ehErroApi } from "../../shared/contracts/urbs";
import { api, dadosSimulados } from "../../shared/api/client";
import { useSessao } from "../../shared/auth/sessao";
import { formatarHorario } from "../../shared/horario";
import { rotuloCaptura, rotuloCategoria, rotuloClassificacao, rotuloSituacao } from "../../shared/rotulos";
import { AvisoSimulado, Estado } from "../../shared/ui/Estado";

export function CapturaPage() {
  const { capturaId = "" } = useParams();
  return <CapturaRegistro key={capturaId} capturaId={capturaId} />;
}

export function CapturaRegistro({ capturaId, compacto = false }: { capturaId: string; compacto?: boolean }) {
  const { accessToken, expirar, perfil } = useSessao();
  const [captura, setCaptura] = useState<CapturaDetalhe | null>(null);
  const [imagemUrl, setImagemUrl] = useState<string | null>(null);
  const [imagemFalhou, setImagemFalhou] = useState(false);
  const [erroImagem, setErroImagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const resultadoId = useId();

  useEffect(() => {
    let ativo = true;
    let temporizador: number | undefined;
    setCaptura(null);
    setErro(null);

    async function carregar() {
      if (!accessToken) {
        setErro("Entre para abrir esta captura.");
        return;
      }
      try {
        const dados = await api.obterCaptura(capturaId, accessToken);
        if (!ativo) return;
        setCaptura(dados);
        setErro(null);
        if (dados.estadoAnalise === "pendente") {
          temporizador = window.setTimeout(() => void carregar(), 5000);
        }
      } catch (falha: unknown) {
        if (!ativo) return;
        if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
          expirar();
          return;
        }
        setErro(ehErroApi(falha) && falha.tipo === "acesso_negado"
          ? "Esta conta não tem permissão para consultar esta captura."
          : ehErroApi(falha) && "mensagem" in falha
            ? falha.mensagem
            : "Não foi possível abrir os dados desta captura.");
      }
    }

    void carregar();
    return () => {
      ativo = false;
      if (temporizador !== undefined) window.clearTimeout(temporizador);
    };
  }, [accessToken, capturaId, expirar]);

  useEffect(() => {
    let ativo = true;
    let urlTemporaria: string | null = null;
    setImagemUrl(null);
    setImagemFalhou(false);
    setErroImagem(null);
    if (!accessToken) return () => { ativo = false; };

    api.obterImagem(capturaId, accessToken).then((blob) => {
      urlTemporaria = URL.createObjectURL(blob);
      if (ativo) setImagemUrl(urlTemporaria);
      else URL.revokeObjectURL(urlTemporaria);
    }).catch((falha: unknown) => {
      if (!ativo) return;
      if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
        expirar();
        return;
      }
      setErroImagem(ehErroApi(falha) && falha.tipo === "acesso_negado"
        ? "Esta conta não tem permissão para abrir a imagem desta captura."
        : ehErroApi(falha) && "mensagem" in falha
          ? falha.mensagem
          : "A imagem não pôde ser carregada para esta conta.");
    });

    return () => {
      ativo = false;
      if (urlTemporaria) URL.revokeObjectURL(urlTemporaria);
    };
  }, [accessToken, capturaId, expirar]);

  const voltarPara = perfil === "consulta" ? "/dashboard" : "/coleta";
  const tipoEstado = captura?.situacaoAnalise === "falha"
    ? "erro"
    : captura?.estadoAnalise === "concluida"
      ? "sucesso"
      : "aviso";

  const foto = <>
    {erroImagem ? <Estado tipo="erro" titulo={erroImagem} /> : null}
    {imagemUrl && !imagemFalhou ? (
      <img
        className="foto-revisao"
        src={imagemUrl}
        alt={`Foto de campo · ${rotuloCaptura(capturaId)}`}
        aria-describedby={resultadoId}
        onError={() => setImagemFalhou(true)}
      />
    ) : null}
    {imagemFalhou ? <Estado tipo="erro" titulo="O navegador não conseguiu exibir a foto." /> : null}
    {!imagemUrl && !erroImagem && !imagemFalhou ? <Estado tipo="carregando" titulo="Carregando a foto autorizada." /> : null}
  </>;

  if (compacto) {
    const ambos = captura?.estadoAnalise === "concluida"
      && captura.buraco === "presente" && captura.descarteIrregular === "presente";
    return (
      <div className="captura-page--compacta">
        {erro && <Estado tipo="erro" titulo={erro} />}
        {!captura && !erro && <Estado tipo="carregando" titulo="Carregando a captura." />}
        {captura && <>
          {foto}
          <dl className="levantamento-dados">
            <div><dt>Captura</dt><dd>{captura.capturaId}</dd></div>
            <div><dt>Data e horário</dt><dd><time dateTime={captura.capturadoEm}>{formatarHorario(captura.capturadoEm)}</time></dd></div>
            <div><dt>Localização</dt><dd>{captura.latitude.toFixed(5)}, {captura.longitude.toFixed(5)}</dd></div>
            <div><dt>Precisão estimada</dt><dd>{Math.round(captura.precisaoMetros)} m</dd></div>
          </dl>
          <div className="levantamento-resultado" id={resultadoId}>
            <h3>Resultado automático</h3>
            {captura.origem === "simulada" && <span>Análise simulada</span>}
            <p>{ambos ? "A mesma captura apresenta indícios de buraco e de descarte irregular." : rotuloSituacao[captura.situacaoAnalise]}</p>
            {captura.estadoAnalise === "concluida" && <ul>
              <li><strong>{rotuloCategoria.buraco}:</strong> {captura.buraco ? rotuloClassificacao[captura.buraco] : "Sem classificação"}</li>
              <li><strong>{rotuloCategoria.descarte_irregular}:</strong> {captura.descarteIrregular ? rotuloClassificacao[captura.descarteIrregular] : "Sem classificação"}</li>
            </ul>}
          </div>
        </>}
      </div>
    );
  }

  return (
    <section className="captura-page">
      <p><Link to={voltarPara}>Voltar</Link></p>
      <header className="tela-cabecalho">
        <p className="tela-eyebrow">Detalhe do registro</p>
        <h1>Captura {capturaId}</h1>
        <p>Imagem, localização e resultado vigente da análise.</p>
      </header>
      {dadosSimulados || captura?.simulado || captura?.origem === "simulada" ? <AvisoSimulado /> : null}
      {erro ? <Estado tipo="erro" titulo={erro} /> : null}
      {!captura && !erro ? <Estado tipo="carregando" titulo="Carregando a captura." /> : null}

      {captura ? (
        <div className="revisao captura-detalhe">
          <div className="painel">
            {foto}
            <dl className="dados-captura">
              <div><dt>Localização</dt><dd>{captura.latitude.toFixed(5)}, {captura.longitude.toFixed(5)}</dd></div>
              <div><dt>Precisão estimada</dt><dd>{Math.round(captura.precisaoMetros)} m</dd></div>
              <div><dt>Capturada em</dt><dd>{formatarHorario(captura.capturadoEm)}</dd></div>
              <div><dt>Recebida em</dt><dd>{formatarHorario(captura.recebidoEm)}</dd></div>
            </dl>
          </div>

          <div className="painel" id={resultadoId}>
            <Estado
              tipo={tipoEstado}
              titulo={rotuloSituacao[captura.situacaoAnalise]}
              detalhe={captura.estadoAnalise === "pendente" ? "Esta tela atualiza automaticamente enquanto a análise está pendente." : undefined}
            />
            <p><strong>Estado da análise:</strong> {captura.estadoAnalise}</p>
            <p><strong>Origem:</strong> {captura.origem === "modelo" ? "Modelo" : captura.origem === "simulada" ? "Simulada" : "Ainda sem resultado"}</p>
            <h2>Classificação por categoria</h2>
            <ul className="classificacoes">
              <li><strong>{rotuloCategoria.buraco}:</strong> {captura.buraco ? rotuloClassificacao[captura.buraco] : "Sem classificação"}</li>
              <li><strong>{rotuloCategoria.descarte_irregular}:</strong> {captura.descarteIrregular ? rotuloClassificacao[captura.descarteIrregular] : "Sem classificação"}</li>
            </ul>
          </div>
        </div>
      ) : null}
    </section>
  );
}
