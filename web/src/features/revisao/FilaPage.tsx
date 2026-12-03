import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { CapturaResumo } from "../../shared/contracts/urbs";
import { ehErroApi } from "../../shared/contracts/urbs";
import { api, dadosSimulados } from "../../shared/api/client";
import { useSessao } from "../../shared/auth/sessao";
import { formatarHorario } from "../../shared/horario";
import { rotuloEstadoCurto } from "../../shared/rotulos";
import { AvisoSimulado, Estado } from "../../shared/ui/Estado";

export function FilaPage() {
  const { expirar } = useSessao();
  const [itens, setItens] = useState<CapturaResumo[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    api.listarFila()
      .then((lista) => {
        if (ativo) setItens(lista);
      })
      .catch((falha: unknown) => {
        if (!ativo) return;
        if (ehErroApi(falha) && falha.tipo === "sessao_expirada") {
          expirar();
          return;
        }
        if (ehErroApi(falha) && falha.tipo === "acesso_negado") {
          setErro("Esta conta não pode abrir a fila de revisão.");
          return;
        }
        setErro("Não foi possível carregar a fila.");
      });
    return () => {
      ativo = false;
    };
  }, [expirar]);

  return (
    <section>
      <h1>Fila de revisão</h1>
      {dadosSimulados ? <AvisoSimulado /> : null}
      {erro ? <Estado tipo="erro" titulo={erro} /> : null}
      {itens === null && !erro ? <Estado tipo="carregando" titulo="Carregando a fila." /> : null}
      {itens && itens.length === 0 ? <Estado tipo="vazio" titulo="Nenhuma captura na fila." /> : null}
      {itens && itens.length > 0 ? (
        <ul className="lista">
          {itens.map((item) => (
            <li key={item.capturaId}>
              <Link to={`/revisao/${item.capturaId}`}>
                <strong>{item.capturaId}</strong>
                <p className="meta">
                  {rotuloEstadoCurto[item.estado]}
                  {item.decidida ? " · Decisão gravada" : ""}
                  {" · "}
                  {formatarHorario(item.capturadoEm)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
