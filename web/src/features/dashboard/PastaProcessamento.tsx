import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../../shared/api/client";
import { useSessao } from "../../shared/auth/sessao";
import { ehErroApi, type EstadoProcessamento, type Processamento } from "../../shared/contracts/urbs";
import { formatarHorario } from "../../shared/horario";
import { PastaArquivos } from "../../shared/ui/PastaArquivos";

const grupos = [
  { estado: "aguardando", titulo: "Aguardando análise" },
  { estado: "em_analise", titulo: "Em análise" },
  { estado: "falha", titulo: "Falhas" },
] as const satisfies { estado: EstadoProcessamento; titulo: string }[];

export function PastaProcessamento() {
  const { accessToken, expirar } = useSessao();
  const { hash, key } = useLocation();
  const [aberta, setAberta] = useState(hash === "#processamento");
  const [dados, setDados] = useState<Processamento | null>(null);
  const [erro, setErro] = useState(false);
  const [revisao, setRevisao] = useState(0);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    if (hash === "#processamento") setAberta(true);
  }, [hash, key]);

  useEffect(() => {
    if (!accessToken) return;
    const controlador = new AbortController();
    let rodada: number | undefined;
    const carregar = async () => {
      if (!document.hidden) {
        setCarregando(true);
        try {
          const resposta = await api.obterProcessamento(accessToken, controlador.signal);
          if (controlador.signal.aborted) return;
          setDados(resposta);
          setErro(false);
        } catch (falha: unknown) {
          if (controlador.signal.aborted) return;
          if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
            expirar();
            return;
          }
          if (ehErroApi(falha) && falha.tipo === "acesso_negado") setDados(null);
          setErro(true);
        } finally {
          if (!controlador.signal.aborted) setCarregando(false);
        }
      }
      if (!controlador.signal.aborted) rodada = window.setTimeout(() => void carregar(), 30_000);
    };
    void carregar();
    return () => {
      controlador.abort();
      window.clearTimeout(rodada);
    };
  }, [accessToken, expirar, revisao]);

  const emFila = dados ? dados.aguardando.total + dados.em_analise.total : null;
  const falhas = dados?.falha.total ?? 0;
  const aviso = erro && dados ? "Contagem desatualizada"
    : falhas === 1 ? "1 falha"
    : falhas > 1 ? `${falhas} falhas` : undefined;
  const arquivos = dados ? grupos.flatMap(({ estado }) => dados[estado].recentes)
    .slice(0, 3).map(({ capturaId }) => ({ id: capturaId })) : [];

  return (
    <section id="processamento" tabIndex={-1} className="levantamento-processamento" aria-labelledby="processamento-titulo">
      <h2 id="processamento-titulo">Processamento</h2>
      <PastaArquivos titulo="Fila de capturas"
        resumo={emFila === null
          ? (erro ? "Contagem indisponível" : "Carregando contagem…")
          : (emFila === 1 ? "1 captura aguardando ou em análise" : `${emFila} capturas aguardando ou em análise`)}
        aviso={aviso}
        arquivos={arquivos} aberta={aberta} alternar={() => setAberta((valor) => !valor)}>
        <div className="levantamento-processamento__barra">
          <p>Capturas recebidas pelo Urbs, independentemente dos filtros do mapa.</p>
          <button type="button" className="botao-secundario" disabled={carregando}
            onClick={() => setRevisao((valor) => valor + 1)}>Atualizar fila</button>
        </div>
        {erro && <p role="status">{dados
          ? "Não foi possível atualizar a fila. Exibindo a última consulta."
          : "Não foi possível consultar a fila. Use Atualizar fila para tentar novamente."}</p>}
        {dados && <div className="levantamento-processamento__grupos">
          {grupos.map(({ estado, titulo }) => {
            const { total, recentes } = dados[estado];
            return (
              <section key={estado} data-estado={estado} aria-labelledby={`fila-${estado}`}>
                <h3 id={`fila-${estado}`}>{titulo} <span>{total}</span></h3>
                {total === 0 && <p>Nenhuma captura.</p>}
                {total > recentes.length && <p>Mostrando as {recentes.length} mais recentes.</p>}
                {recentes.length > 0 && <ul>
                  {recentes.map(({ capturaId, capturadoEm }) => (
                    <li key={capturaId}>
                      <Link to={`/capturas/${encodeURIComponent(capturaId)}`} aria-label={`Abrir captura ${capturaId}`}>
                        <span title={capturaId}>{capturaId}</span>
                        <time dateTime={capturadoEm}>{formatarHorario(capturadoEm)}</time>
                      </Link>
                    </li>
                  ))}
                </ul>}
              </section>
            );
          })}
        </div>}
      </PastaArquivos>
    </section>
  );
}
