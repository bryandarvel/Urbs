import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { AcaoDecisao, CapturaRevisao, Categoria, ItemDecisao } from "../../shared/contracts/urbs";
import { ehErroApi } from "../../shared/contracts/urbs";
import { api, dadosSimulados } from "../../shared/api/client";
import { useSessao } from "../../shared/auth/sessao";
import { formatarHorario } from "../../shared/horario";
import { outraCategoria, rotuloAcao, rotuloCategoria, rotuloEstado, textoCategorias } from "../../shared/rotulos";
import { AvisoSimulado, Estado } from "../../shared/ui/Estado";

type AcaoSugestao = Exclude<AcaoDecisao, "acrescentar"> | "";

export function RevisaoPage() {
  const { capturaId = "" } = useParams();
  const { expirar } = useSessao();
  const [captura, setCaptura] = useState<CapturaRevisao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [acoes, setAcoes] = useState<AcaoSugestao[]>([]);
  const [acrescentadas, setAcrescentadas] = useState<Categoria[]>([]);
  const [gravada, setGravada] = useState<ItemDecisao[] | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [imagemFalhou, setImagemFalhou] = useState(false);

  useEffect(() => {
    let ativo = true;
    setCaptura(null);
    setErro(null);
    setGravada(null);
    setImagemFalhou(false);
    api.obterCaptura(capturaId)
      .then((dados) => {
        if (!ativo) return;
        setCaptura(dados);
        setAcoes(dados.sugestoes.map(() => ""));
        setAcrescentadas([]);
        setGravada(dados.decisao);
      })
      .catch((falha: unknown) => {
        if (!ativo) return;
        if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
          expirar();
          return;
        }
        setErro(ehErroApi(falha) && "mensagem" in falha ? falha.mensagem : "Não foi possível abrir a captura.");
      });
    return () => {
      ativo = false;
    };
  }, [capturaId, expirar]);

  function categoriasJaPresentes(): Categoria[] {
    const lista = captura?.sugestoes.map((item) => item.categoria) ?? [];
    return [...lista, ...acrescentadas];
  }

  function podeAcrescentar(categoria: Categoria) {
    return !categoriasJaPresentes().includes(categoria);
  }

  async function reprocessar() {
    setEnviando(true);
    setErro(null);
    try {
      const dados = await api.reprocessar(capturaId);
      setCaptura(dados);
      setAcoes(dados.sugestoes.map(() => ""));
      setAcrescentadas([]);
      setGravada(null);
    } catch (falha) {
      if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
        expirar();
        return;
      }
      setErro(ehErroApi(falha) && "mensagem" in falha ? falha.mensagem : "Não foi possível tentar de novo.");
    } finally {
      setEnviando(false);
    }
  }

  async function gravarDecisao() {
    if (!captura) return;
    const itens: ItemDecisao[] = captura.sugestoes.map((sugestao, indice) => {
      const acao = acoes[indice];
      if (acao === "corrigir") {
        return { categoria: outraCategoria(sugestao.categoria), acao: "corrigir" };
      }
      return { categoria: sugestao.categoria, acao: acao as Exclude<AcaoSugestao, ""> };
    });
    for (const categoria of acrescentadas) {
      itens.push({ categoria, acao: "acrescentar" });
    }

    setEnviando(true);
    setErro(null);
    try {
      await api.enviarDecisao({ capturaId: captura.capturaId, itens });
      setGravada(itens);
    } catch (falha) {
      if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
        expirar();
        return;
      }
      setErro(ehErroApi(falha) && "mensagem" in falha ? falha.mensagem : "Não foi possível gravar a decisão.");
    } finally {
      setEnviando(false);
    }
  }

  const formularioPronto =
    captura !== null &&
    captura.estado !== "pendente" &&
    acoes.every((acao) => acao !== "");

  return (
    <section>
      <p><Link to="/revisao">Voltar à fila</Link></p>
      <h1>Revisão {capturaId}</h1>
      {dadosSimulados ? <AvisoSimulado /> : null}
      {erro ? <Estado tipo="erro" titulo={erro} /> : null}
      {!captura && !erro ? <Estado tipo="carregando" titulo="Carregando a captura." /> : null}

      {captura ? (
        <div className="revisao">
          <div className="painel">
            {imagemFalhou ? (
              <Estado tipo="erro" titulo="A imagem não pôde ser exibida. Confira se o acesso à foto foi liberado." />
            ) : (
              <img
                className="foto-revisao"
                src={captura.imagemUrl}
                alt={`Foto da captura ${captura.capturaId}`}
                onError={() => setImagemFalhou(true)}
              />
            )}
            <p>
              Latitude {captura.latitude.toFixed(5)}, longitude {captura.longitude.toFixed(5)}, precisão{" "}
              {Math.round(captura.precisaoMetros)} m.
            </p>
            <p>Horário: {formatarHorario(captura.capturadoEm)}</p>
          </div>

          <div className="painel">
            <Estado tipo={captura.estado === "falha" ? "erro" : "aviso"} titulo={rotuloEstado[captura.estado]} />

            <h2>Sugestões originais</h2>
            {captura.sugestoes.length === 0 ? (
              <p>O modelo não devolveu categorias.</p>
            ) : (
              <ul>
                {captura.sugestoes.map((sugestao, indice) => (
                  <li key={`${sugestao.categoria}-${indice}`}>
                    {rotuloCategoria[sugestao.categoria]}
                    {sugestao.confianca !== undefined ? ` (${Math.round(sugestao.confianca * 100)}%)` : ""}
                  </li>
                ))}
              </ul>
            )}

            {captura.podeReprocessar ? (
              <button className="botao-secundario" type="button" onClick={() => void reprocessar()} disabled={enviando}>
                Tentar análise de novo
              </button>
            ) : null}

            {gravada ? (
              <>
                <Estado tipo="sucesso" titulo="Decisão gravada." />
                <ul>
                  {gravada.length === 0 ? <li>Nenhuma categoria confirmada.</li> : null}
                  {gravada.map((item, indice) => (
                    <li key={`${item.acao}-${item.categoria}-${indice}`}>
                      {rotuloAcao[item.acao]}: {rotuloCategoria[item.categoria]}
                    </li>
                  ))}
                </ul>
                <p>No mapa: {textoCategorias(gravada.filter((item) => item.acao !== "rejeitar").map((item) => item.categoria))}.</p>
                <button className="botao-secundario" type="button" onClick={() => setGravada(null)}>
                  Alterar decisão
                </button>
              </>
            ) : null}

            {!gravada && captura.estado !== "pendente" ? (
              <form
                onSubmit={(evento) => {
                  evento.preventDefault();
                  void gravarDecisao();
                }}
              >
                {captura.sugestoes.map((sugestao, indice) => (
                  <fieldset key={`${sugestao.categoria}-${indice}`}>
                    <legend>Decisão para {rotuloCategoria[sugestao.categoria]}</legend>
                    <label>
                      <input
                        type="radio"
                        name={`sugestao-${indice}`}
                        checked={acoes[indice] === "confirmar"}
                        onChange={() => setAcoes((atual) => atual.map((item, i) => (i === indice ? "confirmar" : item)))}
                      />
                      Confirmar
                    </label>
                    <label>
                      <input
                        type="radio"
                        name={`sugestao-${indice}`}
                        checked={acoes[indice] === "corrigir"}
                        onChange={() => setAcoes((atual) => atual.map((item, i) => (i === indice ? "corrigir" : item)))}
                      />
                      Corrigir para {rotuloCategoria[outraCategoria(sugestao.categoria)]}
                    </label>
                    <label>
                      <input
                        type="radio"
                        name={`sugestao-${indice}`}
                        checked={acoes[indice] === "rejeitar"}
                        onChange={() => setAcoes((atual) => atual.map((item, i) => (i === indice ? "rejeitar" : item)))}
                      />
                      Rejeitar
                    </label>
                  </fieldset>
                ))}

                {acrescentadas.map((categoria) => (
                  <p key={categoria}>
                    Acrescentar: {rotuloCategoria[categoria]}{" "}
                    <button
                      className="botao-secundario"
                      type="button"
                      onClick={() => setAcrescentadas((atual) => atual.filter((item) => item !== categoria))}
                    >
                      Remover
                    </button>
                  </p>
                ))}

                <div className="acoes">
                  {(["buraco", "descarte_irregular"] as Categoria[]).filter(podeAcrescentar).map((categoria) => (
                    <button
                      key={categoria}
                      className="botao-secundario"
                      type="button"
                      onClick={() => setAcrescentadas((atual) => [...atual, categoria])}
                    >
                      Acrescentar {rotuloCategoria[categoria]}
                    </button>
                  ))}
                </div>

                <button className="botao" type="submit" disabled={!formularioPronto || enviando}>
                  {enviando ? "Gravando…" : "Gravar decisão"}
                </button>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
