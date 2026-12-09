import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api, dadosSimulados } from "../../shared/api/client";
import { useSessao } from "../../shared/auth/sessao";
import { ehErroApi, type CapturaDetalhe, type SituacaoAnalise } from "../../shared/contracts/urbs";
import { formatarHorario } from "../../shared/horario";
import { rotuloCategoria } from "../../shared/rotulos";
import { IconeColeta } from "./IconeColeta";

type CapturaRecente = { id: string; url: string; capturadoEm: string };
const LimiteDeCapturas = 5;
const Recentes = createContext<{
  recentes: CapturaRecente[];
  registrar: (id: string, blob: Blob, capturadoEm: string) => void;
} | null>(null);

export function ProvedorCapturasRecentes({ children }: { children: ReactNode }) {
  const atual = useRef<CapturaRecente[]>([]);
  const [recentes, setRecentes] = useState<CapturaRecente[]>([]);

  useEffect(() => () => {
    atual.current.forEach(({ url }) => URL.revokeObjectURL(url));
    atual.current = [];
  }, []);

  function registrar(id: string, blob: Blob, capturadoEm: string) {
    const anterior = atual.current.find((captura) => captura.id === id);
    if (anterior) return;
    const lista = [{ id, url: URL.createObjectURL(blob), capturadoEm }, ...atual.current];
    const antigas = lista.splice(LimiteDeCapturas);
    antigas.forEach(({ url }) => URL.revokeObjectURL(url));
    atual.current = lista;
    setRecentes(lista);
  }

  return <Recentes.Provider value={{ recentes, registrar }}>{children}</Recentes.Provider>;
}

export function useCapturasRecentes() {
  const valor = useContext(Recentes);
  if (!valor) throw new Error("A coleta requer uma sessão de coletor.");
  return valor;
}

const situacoes: Record<SituacaoAnalise, string> = {
  pendente: "Em análise",
  falha: "Falha na análise",
  sem_achados: "Sem indícios",
  inconclusivo: "Análise inconclusiva",
  com_indicios: "Com indícios",
};

export function ListaCapturasRecentes({ recentes }: { recentes: CapturaRecente[] }) {
  return (
    <section className="campo-historico" aria-labelledby="campo-historico-titulo">
      <h2 id="campo-historico-titulo">Minhas capturas</h2>
      <p>Nesta sessão</p>
      {recentes.length ? (
        <ul>
          {recentes.map((recente) => <LinhaCaptura key={recente.id} captura={recente} />)}
        </ul>
      ) : (
        <div className="campo-historico-vazio">
          <IconeColeta nome="foto" />
          <span>As fotos que você enviar aparecem aqui.</span>
        </div>
      )}
    </section>
  );
}

function LinhaCaptura({ captura }: { captura: CapturaRecente }) {
  const { accessToken, expirar } = useSessao();
  const [detalhe, setDetalhe] = useState<CapturaDetalhe>();
  const [falhou, setFalhou] = useState(false);
  const { id, url, capturadoEm } = captura;

  useEffect(() => {
    if (!accessToken) return;
    const token = accessToken;
    let ativa = true;
    let proximaConsulta: number | undefined;

    async function carregar() {
      try {
        const resultado = await api.obterCaptura(id, token);
        if (!ativa) return;
        setDetalhe(resultado);
        setFalhou(false);
        if (resultado.estadoAnalise !== "pendente") return;
      } catch (falha) {
        if (!ativa) return;
        if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
          expirar();
          return;
        }
        setFalhou(true);
        if (ehErroApi(falha) && falha.tipo === "acesso_negado") return;
      }
      proximaConsulta = window.setTimeout(() => void carregar(), 5000);
    }

    void carregar();
    return () => {
      ativa = false;
      window.clearTimeout(proximaConsulta);
    };
  }, [accessToken, expirar, id]);

  const situacao = detalhe?.situacaoAnalise ?? "pendente";
  const categorias = detalhe?.estadoAnalise === "concluida" ? [
    detalhe.buraco === "presente" ? rotuloCategoria.buraco : null,
    detalhe.descarteIrregular === "presente" ? rotuloCategoria.descarte_irregular : null,
  ].filter(Boolean).join(" e ") : "";

  return (
    <li>
      <Link className="campo-registro" to={`/capturas/${encodeURIComponent(id)}`}>
        <img src={url} alt="" />
        <div className="campo-registro__dados">
          <time dateTime={capturadoEm}>{formatarHorario(capturadoEm)}</time>
          {categorias && <strong>{categorias}</strong>}
          <span className="campo-situacao" data-situacao={falhou ? "indisponivel" : situacao}>
            {falhou ? "Estado indisponível" : situacoes[situacao]}
          </span>
          {!dadosSimulados && (detalhe?.origem === "simulada" || detalhe?.simulado) && (
            <small className="campo-origem">Análise simulada</small>
          )}
        </div>
        <IconeColeta nome="avancar" />
      </Link>
    </li>
  );
}
