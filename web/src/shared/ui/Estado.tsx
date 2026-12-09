import type { ReactNode } from "react";

type Tipo = "carregando" | "vazio" | "erro" | "sucesso" | "aviso";

const prefixo: Record<Tipo, string> = {
  carregando: "Carregando",
  vazio: "Vazio",
  erro: "Erro",
  sucesso: "Pronto",
  aviso: "Atenção",
};

export function Estado({
  tipo,
  titulo,
  detalhe,
}: {
  tipo: Tipo;
  titulo: string;
  detalhe?: string;
}) {
  return (
    <div className={`estado estado-${tipo}`} role={tipo === "erro" ? "alert" : "status"}>
      <p className="estado-prefixo">{tipo === "carregando" && <span className="estado-spinner" aria-hidden="true" />}{prefixo[tipo]}</p>
      <p className="estado-titulo">{titulo}</p>
      {detalhe ? <p>{detalhe}</p> : null}
    </div>
  );
}

export function AvisoSimulado({ children }: { children?: ReactNode }) {
  return (
    <p className="aviso-simulado" role="status">
      Dados simulados. {children ?? "A API real ainda não está ligada. O envio fica só neste navegador."}
    </p>
  );
}
